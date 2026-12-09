import { FunctionDeclaration, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { executeEngineQuery } from '../../src/shared/analyticalEngine';
import type {
  AiInterpretationResult,
  AiRecommendationDraft,
  CleaningSuggestion,
  CustomReportSectionRequest,
  DataRow,
  DatasetProfile,
  DeterministicAnalysisResult,
  LanguageCode,
  RecommendationRecord,
  ReportDetailLevel,
  ReportSection,
  SuggestedChartSpec,
  VerifiedCalculationNote,
} from '../../src/shared/types';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientError(err: unknown): boolean {
  const status = typeof (err as { status?: unknown })?.status === 'number'
    ? (err as { status: number }).status
    : undefined;
  if (status && [429, 500, 502, 503, 504].includes(status)) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /429|500|502|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|high demand|overloaded|try again later|ECONNRESET|ETIMEDOUT|fetch failed/i.test(
    msg
  );
}

export function formatApiError(
  err: unknown,
  fallbackMessage: string
): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  let parsedCode: number | undefined =
    typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : undefined;
  let parsedMessage = raw;
  let parsedStatusText = '';

  const jsonStart = raw.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const obj = JSON.parse(raw.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
        code?: number;
        message?: string;
        status?: string;
      };
      const inner = obj.error ?? obj;
      if (typeof inner.code === 'number') parsedCode = inner.code;
      if (typeof inner.message === 'string' && inner.message.trim()) {
        parsedMessage = inner.message.trim();
      }
      if (typeof inner.status === 'string') {
        parsedStatusText = inner.status;
      }
    } catch {
      // Keep raw string if not valid JSON
    }
  }

  const combined = `${parsedStatusText} ${parsedMessage} ${raw}`;
  if (parsedCode === 503 || /UNAVAILABLE|high demand|overloaded/i.test(combined)) {
    return {
      status: 503,
      message:
        'AI models are currently experiencing high demand. We automatically retried with our fallback model, please try again in a few seconds.',
    };
  }
  if (parsedCode === 429 || /RESOURCE_EXHAUSTED|rate limit|quota/i.test(combined)) {
    return {
      status: 429,
      message: 'AI request quota or rate limit was reached. Please wait a brief moment and retry.',
    };
  }

  const safeStatus =
    parsedCode && parsedCode >= 400 && parsedCode < 600 ? parsedCode : 500;
  return {
    status: safeStatus,
    message: parsedMessage.trim() || fallbackMessage,
  };
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithFallback<T>(
  invoke: (model: string, allowGemini4Thinking: boolean) => Promise<T>
): Promise<T> {
  const primaryRetries = 2; // 3 attempts total on primary model
  let lastError: unknown;

  for (let attempt = 0; attempt <= primaryRetries; attempt++) {
    try {
      return await invoke(PRIMARY_MODEL, true);
    } catch (err) {
      lastError = err;
      if (!isTransientError(err)) {
        throw err;
      }
      if (attempt < primaryRetries) {
        const jitter = Math.floor(Math.random() * 250);
        await sleep(900 * (attempt + 1) + jitter);
      }
    }
  }

  // Fallback to secondary non-paid model when primary experiences high demand / 503 / 429
  for (let attempt = 0; attempt <= 1; attempt++) {
    try {
      return await invoke(FALLBACK_MODEL, false);
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || attempt === 1) {
        throw err;
      }
      await sleep(1000);
    }
  }

  throw lastError;
}

const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  en: 'English',
  ar: 'Arabic (العربية — use formal modern standard Arabic)',
  hi: 'Hindi (हिन्दी — use standard Devanagari script)',
  ur: 'Urdu (اردو — use standard Nastaliq/Arabic-script Urdu)',
};

const AUDIENCE_GUIDANCE: Record<string, string> = {
  top_management:
    'Top Management (C-suite / Executive Board): Focus on strategic direction, enterprise-level outcomes, high-impact risks, cross-functional priorities, and concise decision choices. Avoid granular operational clutter.',
  middle_management:
    'Middle Management (Department Heads): Focus on departmental KPIs, operational bottlenecks, resource allocation trade-offs, cross-team comparisons, and 30-90 day execution levers.',
  first_line_management:
    'First-Line Management (Team Leads / Supervisors): Focus on immediate operational metrics, day-to-day anomalies, quality errors, workflow exceptions, and actionable checklist steps.',
  finance_managers:
    'Finance Managers: Focus on numerical precision, revenue/cost structure, margin drivers, budget variances, outliers/audit risks, and sensitivity assumptions.',
  marketing_managers:
    'Marketing Managers: Focus on segment performance, conversion/growth rates, category distribution, audience/channel momentum, and campaign optimization opportunities.',
  hr_managers:
    'HR Managers: Focus on people/capacity metrics, headcount/retention/workload indicators, fairness/distribution patterns, and organizational capability risks.',
  engineers:
    'Engineers / Technical Teams: Focus on data quality integrity, statistical methods, correlations, R-squared/variance metrics, outlier root causes, and instrumentation or pipeline fixes.',
  investors:
    'Investors / Stakeholders: Focus on growth trajectory, scalability signals, unit/margin durability, forecast confidence intervals, downside risks, and capital efficiency.',
  researchers:
    'Researchers / Analysts: Focus on methodology, sample sizes, descriptive distributions, correlation strength, statistical limitations, and testable hypotheses.',
  general_audience:
    'General Audience: Use clear, jargon-free plain language explaining key patterns, everyday takeaways, and practical next steps.',
};

export async function extractPdfTableWithOcr(
  pdfBuffer: Buffer,
  fileName: string
): Promise<{ columns: string[]; rows: DataRow[]; limitations: string[] }> {
  const ai = getAiClient();
  const base64Pdf = pdfBuffer.toString('base64');

  const response = await generateWithFallback((model) =>
    ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: base64Pdf,
            },
          },
          {
            text: `Extract any structured tables or key-value records from this PDF ("${fileName}"). Return ONLY verified text/numbers visible in the document. If pages are unreadable or ambiguous, note that in limitations. Return JSON with columns (array of header strings), rows (array of arrays of cell strings matching columns length), and limitations (array of strings).`,
          },
        ],
      },
      config: {
        systemInstruction:
          'You are a precision OCR and document table extractor. Never fabricate values not visibly present in the PDF.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            columns: { type: Type.ARRAY, items: { type: Type.STRING } },
            rows: {
              type: Type.ARRAY,
              items: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['columns', 'rows', 'limitations'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    columns?: string[];
    rows?: string[][];
    limitations?: string[];
  };

  const columns = (parsed.columns ?? []).filter((c) => c && c.trim() !== '');
  if (columns.length === 0 || !parsed.rows || parsed.rows.length === 0) {
    throw new Error('AI OCR could not detect structured tabular records in this PDF.');
  }

  const rows: DataRow[] = parsed.rows.map((arr) => {
    const obj: DataRow = {};
    columns.forEach((col, i) => {
      const raw = arr[i] ?? null;
      if (raw === null || raw === '') {
        obj[col] = null;
      } else if (/^-?\d+(\.\d+)?$/.test(String(raw).trim())) {
        obj[col] = Number(raw);
      } else {
        obj[col] = String(raw).trim();
      }
    });
    return obj;
  });

  return {
    columns,
    rows,
    limitations: parsed.limitations ?? ['Extracted via AI OCR from scanned PDF; verify critical figures manually.'],
  };
}

export async function extractImageDataWithAi(params: {
  imageBuffer: Buffer;
  mimeType: string;
  fileName: string;
  userHint?: string;
  language?: LanguageCode;
}): Promise<{
  columns: string[];
  rows: DataRow[];
  structureSummary: string;
  limitations: string[];
}> {
  const ai = getAiClient();
  const { imageBuffer, mimeType, fileName, userHint, language = 'en' } = params;
  const base64Img = imageBuffer.toString('base64');

  const response = await generateWithFallback((model, allowGemini4Thinking) =>
    ai.models.generateContent({
      model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Img,
            },
          },
          {
            text: `Inspect this uploaded image ("${fileName}") and extract ALL visible data into a clean, structured analytical table (columns and rows) — whether it shows a spreadsheet screenshot, receipt, invoice, financial document, chart/dashboard values, form, schedule, list, or handwritten/printed notes.
${userHint?.trim() ? `User Structuring Instruction: ${userHint.trim()}\n` : ''}Target Summary Language: ${LANGUAGE_LABELS[language]}

Return JSON with:
- "columns": descriptive header names
- "rows": 2D array of string cell values (each row strictly matching columns.length)
- "structureSummary": concise summary in ${LANGUAGE_LABELS[language]} of what data was extracted from the image
- "limitations": any readability/cropping/ambiguity notes in ${LANGUAGE_LABELS[language]}`,
          },
        ],
      },
      config: {
        ...(allowGemini4Thinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } } : {}),
        systemInstruction: `You are INSIGHT BRIDGE's precision visual document & data extractor.
RULES:
1. Read text, numbers, tables, key-value fields, charts, receipts, or lists directly from the image. NEVER invent, guess, or fabricate values that are not visibly present in the image.
2. Organize any visible records (even key-value forms, receipts, cards, or prose notes) into clean analytical columns and rows so statistical analysis and charts work immediately.
3. Format pure numeric values as clean numeric strings (e.g., "1450.25", "18") without currency symbols inside numeric cells; put currency/unit in its own column or column header. Use "" for missing cells.
4. Every row in "rows" MUST have exact length equal to "columns.length".`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            columns: { type: Type.ARRAY, items: { type: Type.STRING } },
            rows: {
              type: Type.ARRAY,
              items: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            structureSummary: { type: Type.STRING },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['columns', 'rows', 'structureSummary', 'limitations'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    columns?: string[];
    rows?: string[][];
    structureSummary?: string;
    limitations?: string[];
  };

  const seen = new Map<string, number>();
  const columns = (parsed.columns ?? [])
    .map((c) => String(c || '').trim())
    .filter(Boolean)
    .map((base) => {
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      return count === 0 ? base : `${base}_${count + 1}`;
    });

  if (columns.length === 0 || !Array.isArray(parsed.rows) || parsed.rows.length === 0) {
    throw new Error('Could not detect readable tables or structured data in this image.');
  }

  const rows: DataRow[] = parsed.rows.map((arr) => {
    const obj: DataRow = {};
    columns.forEach((col, i) => {
      const raw = arr?.[i] ?? null;
      if (raw === null || String(raw).trim() === '') {
        obj[col] = null;
      } else {
        const trimmed = String(raw).trim();
        if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed) && Number.isFinite(Number(trimmed))) {
          obj[col] = Number(trimmed);
        } else if (trimmed.toLowerCase() === 'true') {
          obj[col] = true;
        } else if (trimmed.toLowerCase() === 'false') {
          obj[col] = false;
        } else {
          obj[col] = trimmed;
        }
      }
    });
    return obj;
  });

  return {
    columns,
    rows,
    structureSummary:
      parsed.structureSummary ||
      `Extracted ${columns.length} columns and ${rows.length} rows from image.`,
    limitations:
      parsed.limitations && parsed.limitations.length > 0
        ? parsed.limitations
        : ['Extracted via AI Vision from uploaded image; verify critical values against the original image.'],
  };
}

export async function structureRawTextWithAi(params: {
  rawText: string;
  fileName: string;
  userHint?: string;
  language?: LanguageCode;
}): Promise<{
  columns: string[];
  rows: DataRow[];
  structureSummary: string;
  limitations: string[];
}> {
  const ai = getAiClient();
  const { rawText, fileName, userHint, language = 'en' } = params;
  const MAX_PROMPT_CHARS = 45000;
  const wasTruncated = rawText.length > MAX_PROMPT_CHARS;
  const textSlice = rawText.slice(0, MAX_PROMPT_CHARS);

  const response = await generateWithFallback((model, allowGemini4Thinking) =>
    ai.models.generateContent({
      model,
      contents: `Convert the following unstructured or semi-structured document ("${fileName}") into a clean, well-organized analytical table (columns and rows) so the user can compute statistics, build charts, and generate reports from it.
${userHint?.trim() ? `User Structuring Instruction: ${userHint.trim()}\n` : ''}Target Summary Language: ${LANGUAGE_LABELS[language]}

Raw Content:
"""
${textSlice}
"""`,
      config: {
        ...(allowGemini4Thinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } } : {}),
        systemInstruction: `You are INSIGHT BRIDGE's universal data structuring architect.
RULES:
1. Analyze the raw text (prose, notes, reports, invoices, emails, logs, lists, mixed blocks, or irregular sheets) and design clean, descriptive column headers appropriate to the actual content.
2. Preserve original entities, dates, categories, and numbers faithfully in the document's language—NEVER invent, extrapolate, or fabricate values that do not appear in the raw text.
3. Convert numeric quantities cleanly into plain numeric strings (e.g., "1250.5", "42", without extra currency words in numeric columns—place currency/unit in its own column or column header if needed) so deterministic statistical tools can analyze them. Use "" for missing cells.
4. Every row in "rows" MUST have the exact same length as "columns".
5. Write "structureSummary" and "limitations" in ${LANGUAGE_LABELS[language]} explaining concisely how the raw document was organized into rows and columns.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            columns: { type: Type.ARRAY, items: { type: Type.STRING } },
            rows: {
              type: Type.ARRAY,
              items: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            structureSummary: { type: Type.STRING },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['columns', 'rows', 'structureSummary', 'limitations'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    columns?: string[];
    rows?: string[][];
    structureSummary?: string;
    limitations?: string[];
  };

  const columns = (parsed.columns ?? []).map((c) => String(c || '').trim()).filter(Boolean);
  if (columns.length === 0 || !Array.isArray(parsed.rows) || parsed.rows.length === 0) {
    throw new Error('Could not extract structured records from this content.');
  }

  const rows: DataRow[] = parsed.rows.map((arr) => {
    const obj: DataRow = {};
    columns.forEach((col, i) => {
      const raw = arr?.[i] ?? null;
      if (raw === null || String(raw).trim() === '') {
        obj[col] = null;
      } else {
        const trimmed = String(raw).trim();
        if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed) && Number.isFinite(Number(trimmed))) {
          obj[col] = Number(trimmed);
        } else if (trimmed.toLowerCase() === 'true') {
          obj[col] = true;
        } else if (trimmed.toLowerCase() === 'false') {
          obj[col] = false;
        } else {
          obj[col] = trimmed;
        }
      }
    });
    return obj;
  });

  const limitations = [...(parsed.limitations ?? [])];
  if (wasTruncated) {
    limitations.push(
      `Source text exceeded ${MAX_PROMPT_CHARS.toLocaleString()} characters; AI structured the first ${MAX_PROMPT_CHARS.toLocaleString()} characters.`
    );
  }

  return {
    columns,
    rows,
    structureSummary:
      parsed.structureSummary ||
      `Automatically structured into ${columns.length} columns and ${rows.length} rows.`,
    limitations,
  };
}

export async function interpretDeterministicAnalysis(
  datasetName: string,
  profile: DatasetProfile,
  analysis: DeterministicAnalysisResult,
  sampleRows: DataRow[],
  language: LanguageCode = 'en'
): Promise<AiInterpretationResult> {
  const ai = getAiClient();

  const contextPayload = {
    datasetName,
    dimensions: { rows: profile.rowCount, columns: profile.columnCount },
    completenessScore: profile.completenessScore,
    columns: profile.columns.map((c) => ({
      name: c.name,
      type: c.inferredType,
      uniqueCount: c.uniqueCount,
      nullCount: c.nullCount,
    })),
    qualityIssuesSummary: profile.issues.slice(0, 12).map((i) => ({
      type: i.issueType,
      column: i.affectedColumn,
      count: i.affectedCount,
    })),
    numericStats: analysis.numericStats.map((s) => ({
      column: s.column,
      count: s.count,
      sum: s.sum,
      mean: s.mean,
      median: s.median,
      min: s.min,
      max: s.max,
      stdDev: s.standardDeviation,
      q25: s.q25,
      q75: s.q75,
    })),
    categoricalSummaries: analysis.categoricalSummaries.slice(0, 5),
    correlations: analysis.correlations.slice(0, 10),
    anomalies: analysis.anomalies.slice(0, 12),
    groupAggregations: analysis.groupAggregations,
    periodComparisons: analysis.periodComparisons,
    financialIndicators: analysis.financialIndicators,
    forecast: analysis.forecast,
    sampleRows: sampleRows.slice(0, 10),
  };

  const response = await generateWithFallback((model, allowGemini4Thinking) =>
    ai.models.generateContent({
      model,
      contents: `Analyze this verified dataset profile and deterministic statistical summary in ${LANGUAGE_LABELS[language]}. Ground EVERY finding in exact column names, row counts, and numbers from the JSON below:\n\n${JSON.stringify(contextPayload)}`,
      config: {
        ...(allowGemini4Thinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } } : {}),
        systemInstruction: `You are INSIGHT BRIDGE's analytical interpretation engine.
RULES:
1. Write ALL human-readable prose (executiveSummary, finding titles/statements/evidenceRef, risks, opportunities, investigationAreas, all recommendation text fields, and limitations) strictly in ${LANGUAGE_LABELS[language]}. Keep JSON enum fields ("category", "confidence", "priority") strictly as their exact English enum identifiers.
2. NEVER invent numbers, columns, or statistics. Cite ONLY numbers present in the deterministic input.
3. Clearly categorize each finding as:
   - "verified_observation": direct factual property of the dataset (counts, completeness, schema, observed records).
   - "calculated_finding": exact mathematical result from the analytical engine (means, medians, correlations, growth %, outliers).
   - "ai_interpretation": analytical explanation of what the verified numbers likely mean.
   - "hypothesis": plausible cause or explanation requiring human investigation.
4. Do NOT assume the dataset is financial unless financialIndicators.detected is true or column names clearly indicate finance.
5. Every recommendation must cite a supportingFinding, concrete evidence, potentialBenefit, potentialRisk, assumptions, priority, and nextSteps.
6. If evidence is limited or missing, state that in limitations.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            findings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  statement: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: [
                      'verified_observation',
                      'calculated_finding',
                      'ai_interpretation',
                      'hypothesis',
                    ],
                  },
                  evidenceRef: { type: Type.STRING },
                  confidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                },
                required: ['title', 'statement', 'category', 'evidenceRef'],
              },
            },
            risks: { type: Type.ARRAY, items: { type: Type.STRING } },
            opportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
            investigationAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  supportingFinding: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                  potentialBenefit: { type: Type.STRING },
                  potentialRisk: { type: Type.STRING },
                  assumptions: { type: Type.STRING },
                  priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                  nextSteps: { type: Type.STRING },
                },
                required: [
                  'title',
                  'supportingFinding',
                  'evidence',
                  'potentialBenefit',
                  'potentialRisk',
                  'assumptions',
                  'priority',
                  'nextSteps',
                ],
              },
            },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'executiveSummary',
            'findings',
            'risks',
            'opportunities',
            'investigationAreas',
            'recommendations',
            'limitations',
          ],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as AiInterpretationResult;
  return parsed;
}

export async function generateCleaningSuggestions(
  profile: DatasetProfile,
  rows: DataRow[]
): Promise<CleaningSuggestion[]> {
  const ai = getAiClient();

  // Gather exact candidate problematic cells from profile issues + sample values
  const issueContext = profile.issues.slice(0, 15).map((issue) => ({
    issueType: issue.issueType,
    column: issue.affectedColumn,
    affectedCount: issue.affectedCount,
    examples: issue.exampleRecords.slice(0, 5),
  }));

  if (issueContext.length === 0) {
    return [];
  }

  // Also collect up to 25 specific non-empty problematic rows so suggestions reference real 1-based rowIndex
  const rowIndexes = new Set<number>();
  for (const iss of profile.issues) {
    for (const ex of iss.exampleRecords) {
      if (ex.rowIndex >= 1 && ex.rowIndex <= rows.length) {
        rowIndexes.add(ex.rowIndex);
      }
    }
  }
  const sampledRows = Array.from(rowIndexes)
    .slice(0, 25)
    .map((idx) => ({ rowIndex: idx, data: rows[idx - 1] }));

  const response = await generateWithFallback((model) =>
    ai.models.generateContent({
      model,
      contents: `Review these detected data quality issues and exact sample rows (1-based rowIndex). Propose specific, safe cell-level cleaning suggestions that the user can review and individually accept or reject:\n\nColumns: ${JSON.stringify(
        profile.columns.map((c) => ({
          name: c.name,
          type: c.inferredType,
          samples: c.sampleValues,
        }))
      )}\n\nIssues: ${JSON.stringify(issueContext)}\n\nSampled Rows: ${JSON.stringify(sampledRows)}`,
      config: {
        systemInstruction:
          'You suggest conservative, evidence-based data cleaning fixes. Only target actual rowIndex values and column names present in the input. Never invent row indices.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              rowIndex: { type: Type.INTEGER },
              column: { type: Type.STRING },
              originalValue: { type: Type.STRING },
              suggestedValue: { type: Type.STRING },
              explanation: { type: Type.STRING },
              reason: { type: Type.STRING },
              confidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
            },
            required: [
              'rowIndex',
              'column',
              'originalValue',
              'suggestedValue',
              'explanation',
              'reason',
              'confidence',
            ],
          },
        },
      },
    })
  );

  const rawList = JSON.parse((response.text ?? '[]').trim()) as Array<{
    rowIndex: number;
    column: string;
    originalValue: string;
    suggestedValue: string;
    explanation: string;
    reason: string;
    confidence: 'high' | 'medium' | 'low';
  }>;

  const validColumns = new Set(profile.columns.map((c) => c.name));
  return rawList
    .filter(
      (item) =>
        validColumns.has(item.column) &&
        item.rowIndex >= 1 &&
        item.rowIndex <= rows.length
    )
    .slice(0, 25)
    .map((item, idx) => ({
      id: `sug_${Date.now()}_${idx}`,
      rowIndex: item.rowIndex,
      column: item.column,
      originalValue: rows[item.rowIndex - 1]?.[item.column] ?? item.originalValue,
      suggestedValue: item.suggestedValue,
      explanation: item.explanation,
      reason: item.reason,
      confidence: item.confidence,
      status: 'pending' as const,
    }));
}

const analyticalTools: FunctionDeclaration[] = [
  {
    name: 'compute_column_stats',
    description:
      'Compute deterministic descriptive statistics (count, sum, mean, median, min, max, standard deviation, quartiles) for a numeric column.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        column: { type: Type.STRING, description: 'Exact column name' },
      },
      required: ['column'],
    },
  },
  {
    name: 'compute_group_aggregation',
    description:
      'Group records by a categorical column and compute count, sum, mean, min, max, and percentage share of a numeric metric column.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        groupColumn: { type: Type.STRING, description: 'Categorical column to group by' },
        metricColumn: { type: Type.STRING, description: 'Numeric column to aggregate' },
      },
      required: ['groupColumn', 'metricColumn'],
    },
  },
  {
    name: 'compute_filter_summary',
    description:
      'Filter dataset rows where filterColumn equals filterValue, and compute count and optional metric stats.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        filterColumn: { type: Type.STRING },
        filterValue: { type: Type.STRING },
        metricColumn: { type: Type.STRING },
      },
      required: ['filterColumn', 'filterValue'],
    },
  },
  {
    name: 'compute_correlation',
    description: 'Compute Pearson correlation coefficient between two numeric columns.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        columnA: { type: Type.STRING },
        columnB: { type: Type.STRING },
      },
      required: ['columnA', 'columnB'],
    },
  },
  {
    name: 'compute_period_comparison',
    description:
      'Compare a numeric metric across time periods using a date column and compute period-over-period growth.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        dateColumn: { type: Type.STRING },
        metricColumn: { type: Type.STRING },
      },
      required: ['dateColumn', 'metricColumn'],
    },
  },
];

const TOOL_NAME_TO_OP: Record<string, string> = {
  compute_column_stats: 'column_stats',
  compute_group_aggregation: 'group_aggregation',
  compute_filter_summary: 'filter_summary',
  compute_correlation: 'correlation',
  compute_period_comparison: 'period_comparison',
};

export async function askDatasetChat(params: {
  question: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  datasetName: string;
  profile: DatasetProfile;
  analysis: DeterministicAnalysisResult;
  rows: DataRow[];
}): Promise<{
  answer: string;
  verifiedCalculations: VerifiedCalculationNote[];
  suggestedChart?: SuggestedChartSpec;
}> {
  const ai = getAiClient();
  const { question, history, datasetName, profile, analysis, rows } = params;

  const systemInstruction = `You are INSIGHT BRIDGE AI Data Chat assistant analyzing dataset "${datasetName}".
Schema (${profile.rowCount} rows x ${profile.columnCount} columns):
${JSON.stringify(profile.columns.map((c) => ({ name: c.name, type: c.inferredType, nulls: c.nullCount, unique: c.uniqueCount })))}

Precomputed Analysis Summary:
${JSON.stringify({
  numericStats: analysis.numericStats.map((s) => ({
    column: s.column,
    count: s.count,
    sum: s.sum,
    mean: s.mean,
    median: s.median,
    min: s.min,
    max: s.max,
    stdDev: s.standardDeviation,
  })),
  correlations: analysis.correlations.slice(0, 8),
  anomaliesCount: analysis.anomalies.length,
  anomaliesTop: analysis.anomalies.slice(0, 6),
  groupAggregations: analysis.groupAggregations,
  periodComparisons: analysis.periodComparisons,
  forecast: analysis.forecast,
})}

CRITICAL ACCURACY RULES:
1. For ANY specific numerical calculation, aggregation, filtering, correlation, or period comparison not already exact in the summary above, you MUST call the provided calculation tools rather than estimating or doing mental math.
2. Never fabricate numbers, rows, or columns. If the dataset lacks the columns or evidence needed to answer, state that explicitly.
3. If the user asks to visualize or create a chart, or if a chart clearly illustrates the answer, include a JSON block at the very end wrapped in <chart_spec>{...}</chart_spec> matching: {"title":"...","chartType":"bar|line|pie|donut|area|scatter|histogram","xColumn":"exact_col","yColumn":"exact_col_or_empty","aggregation":"sum|avg|count|min|max|none"}.`;

  const contents: any[] = [
    ...history.slice(-8).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: question }] },
  ];

  const verifiedCalculations: VerifiedCalculationNote[] = [];
  let finalText = '';

  for (let step = 0; step < 3; step++) {
    const response = await generateWithFallback((model) =>
      ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: analyticalTools }],
        },
      })
    );

    const calls = response.functionCalls;
    const modelContent = response.candidates?.[0]?.content;
    if (calls && calls.length > 0 && modelContent) {
      contents.push(modelContent);
      const functionResponseParts = calls.map((call) => {
        const op = TOOL_NAME_TO_OP[call.name ?? ''] ?? '';
        const args = (call.args ?? {}) as Record<string, unknown>;
        const result = executeEngineQuery(op, args, rows);
        verifiedCalculations.push({
          operation: call.name ?? op,
          parameters: args,
          resultSummary: JSON.stringify(result).slice(0, 380),
        });
        return {
          functionResponse: {
            id: call.id,
            name: call.name,
            response: { output: result },
          },
        };
      });
      contents.push({ role: 'user', parts: functionResponseParts });
    } else {
      finalText = response.text ?? '';
      break;
    }
  }

  let suggestedChart: SuggestedChartSpec | undefined;
  const chartMatch = finalText.match(/<chart_spec>([\s\S]*?)<\/chart_spec>/);
  if (chartMatch) {
    try {
      const candidate = JSON.parse(chartMatch[1].trim()) as SuggestedChartSpec;
      const validCols = new Set(profile.columns.map((c) => c.name));
      if (candidate.xColumn && validCols.has(candidate.xColumn)) {
        suggestedChart = candidate;
      }
    } catch {
      // Ignore malformed chart spec tag
    }
    finalText = finalText.replace(/<chart_spec>[\s\S]*?<\/chart_spec>/g, '').trim();
  }

  return {
    answer:
      finalText ||
      'Unable to produce a grounded answer for this query based on the available dataset.',
    verifiedCalculations,
    suggestedChart,
  };
}

export async function translateAnalysisInterpretation(
  aiInterpretation: AiInterpretationResult,
  targetLanguage: LanguageCode
): Promise<AiInterpretationResult> {
  const ai = getAiClient();
  const response = await generateWithFallback((model) =>
    ai.models.generateContent({
      model,
      contents: `Translate ALL descriptive text fields of this analytical interpretation JSON into ${LANGUAGE_LABELS[targetLanguage]}.
CRITICAL:
- Preserve EVERY exact number, percentage, statistic, and column identifier accurately.
- Keep enum codes ("category", "confidence", "priority") strictly unchanged in English enum format.
- Do NOT drop or summarize findings, risks, opportunities, investigationAreas, recommendations, or limitations.

Input JSON:
${JSON.stringify(aiInterpretation)}`,
      config: {
        systemInstruction: `You are a precision technical & business translator for INSIGHT BRIDGE. Translate strictly into ${LANGUAGE_LABELS[targetLanguage]} while preserving every quantitative value and JSON enum identifier verbatim.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            findings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  statement: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    enum: [
                      'verified_observation',
                      'calculated_finding',
                      'ai_interpretation',
                      'hypothesis',
                    ],
                  },
                  evidenceRef: { type: Type.STRING },
                  confidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                },
                required: ['title', 'statement', 'category', 'evidenceRef'],
              },
            },
            risks: { type: Type.ARRAY, items: { type: Type.STRING } },
            opportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
            investigationAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  supportingFinding: { type: Type.STRING },
                  evidence: { type: Type.STRING },
                  potentialBenefit: { type: Type.STRING },
                  potentialRisk: { type: Type.STRING },
                  assumptions: { type: Type.STRING },
                  priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                  nextSteps: { type: Type.STRING },
                },
                required: [
                  'title',
                  'supportingFinding',
                  'evidence',
                  'potentialBenefit',
                  'potentialRisk',
                  'assumptions',
                  'priority',
                  'nextSteps',
                ],
              },
            },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'executiveSummary',
            'findings',
            'risks',
            'opportunities',
            'investigationAreas',
            'recommendations',
            'limitations',
          ],
        },
      },
    })
  );

  return JSON.parse((response.text ?? '{}').trim()) as AiInterpretationResult;
}

export async function generateAlternativeRecommendations(
  existingRec: Pick<RecommendationRecord, 'title' | 'supportingFinding' | 'evidence'>,
  profile: DatasetProfile,
  analysis: DeterministicAnalysisResult,
  language: LanguageCode = 'en'
): Promise<AiRecommendationDraft[]> {
  const ai = getAiClient();
  const response = await generateWithFallback((model) =>
    ai.models.generateContent({
      model,
      contents: `Given this finding and evidence:
Title: ${existingRec.title}
Finding: ${existingRec.supportingFinding}
Evidence: ${existingRec.evidence}

Dataset context: ${JSON.stringify({
        columns: profile.columns.map((c) => c.name),
        numericStats: analysis.numericStats.map((s) => ({
          col: s.column,
          mean: s.mean,
          sum: s.sum,
          min: s.min,
          max: s.max,
        })),
        anomaliesCount: analysis.anomalies.length,
      })}

Propose 2 distinct alternative action recommendations in ${LANGUAGE_LABELS[language]} with concrete trade-offs, risks, and assumptions.`,
      config: {
        systemInstruction:
          `Generate realistic, non-redundant alternative decision options grounded strictly in the provided analytical evidence. Write all text fields in ${LANGUAGE_LABELS[language]} while keeping priority enum in English ("high" | "medium" | "low").`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              supportingFinding: { type: Type.STRING },
              evidence: { type: Type.STRING },
              potentialBenefit: { type: Type.STRING },
              potentialRisk: { type: Type.STRING },
              assumptions: { type: Type.STRING },
              priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
              nextSteps: { type: Type.STRING },
            },
            required: [
              'title',
              'supportingFinding',
              'evidence',
              'potentialBenefit',
              'potentialRisk',
              'assumptions',
              'priority',
              'nextSteps',
            ],
          },
        },
      },
    })
  );

  return JSON.parse((response.text ?? '[]').trim()) as AiRecommendationDraft[];
}

export async function generateAudienceReport(params: {
  datasetName: string;
  audienceType: string;
  customAudienceDesc?: string;
  language: LanguageCode;
  reportTitle: string;
  reportingPeriod?: string;
  detailLevel: ReportDetailLevel;
  requestedSections: string[];
  customSections?: CustomReportSectionRequest[];
  customInstructions?: string;
  profile: DatasetProfile;
  analysis: DeterministicAnalysisResult;
  aiInterpretation?: AiInterpretationResult;
  approvedRecommendations: RecommendationRecord[];
}): Promise<{ title: string; sections: ReportSection[] }> {
  const ai = getAiClient();
  const {
    datasetName,
    audienceType,
    customAudienceDesc,
    language,
    reportTitle,
    reportingPeriod,
    detailLevel,
    requestedSections,
    customSections,
    customInstructions,
    profile,
    analysis,
    aiInterpretation,
    approvedRecommendations,
  } = params;

  const audienceNote =
    AUDIENCE_GUIDANCE[audienceType] ||
    `Custom Audience (${audienceType}): ${customAudienceDesc || 'Tailor tone, KPIs, and depth to this audience.'}`;

  const depthGuidance =
    detailLevel === 'executive'
      ? 'Concise executive briefing (focused paragraphs, top 3-5 metrics, high-signal decisions).'
      : detailLevel === 'comprehensive'
      ? 'Comprehensive analytical dossier (thorough evidence, statistical nuances, segmented tables, risks, and operational roadmap).'
      : 'Standard professional report (balanced clarity, supporting tables, KPIs, and prioritized recommendations).';

  const cleanCustomSections = Array.isArray(customSections)
    ? customSections
        .map((c) => ({
          heading: String(c.heading || '').trim(),
          instructions: String(c.instructions || '').trim(),
        }))
        .filter((c) => c.heading.length > 0)
    : [];

  const customSectionsBlock =
    cleanCustomSections.length > 0
      ? `\nUser-Requested Custom Sections (MUST each appear as a dedicated section with type "custom" in the generated report):\n${cleanCustomSections
          .map(
            (c, i) =>
              `${i + 1}. Heading: "${c.heading}"${c.instructions ? ` — Focus/Instructions: ${c.instructions}` : ''}`
          )
          .join('\n')}`
      : '';

  const context = {
    datasetName,
    dimensions: { rows: profile.rowCount, columns: profile.columnCount },
    completenessScore: profile.completenessScore,
    numericStats: analysis.numericStats.map((s) => ({
      column: s.column,
      count: s.count,
      sum: s.sum,
      mean: s.mean,
      median: s.median,
      min: s.min,
      max: s.max,
      stdDev: s.standardDeviation,
    })),
    categoricalSummaries: analysis.categoricalSummaries.slice(0, 4),
    correlations: analysis.correlations.slice(0, 6),
    anomalies: analysis.anomalies.slice(0, 8),
    groupAggregations: analysis.groupAggregations,
    periodComparisons: analysis.periodComparisons,
    financialIndicators: analysis.financialIndicators,
    forecast: analysis.forecast,
    aiFindings: aiInterpretation?.findings ?? [],
    aiRisks: aiInterpretation?.risks ?? [],
    aiOpportunities: aiInterpretation?.opportunities ?? [],
    approvedRecommendations: approvedRecommendations.map((r) => ({
      title: r.title,
      status: r.status,
      evidence: r.evidence,
      nextSteps: r.nextSteps,
      notes: r.userNotes,
    })),
  };

  const response = await generateWithFallback((model, allowGemini4Thinking) =>
    ai.models.generateContent({
      model,
      contents: `Generate a genuinely tailored report for the target audience below.
Target Audience: ${audienceNote}
${customAudienceDesc ? `Additional Audience Context: ${customAudienceDesc}` : ''}
Output Language: ${LANGUAGE_LABELS[language]}
Report Title Suggestion: ${reportTitle}
Reporting Period: ${reportingPeriod || 'Current Dataset Snapshot'}
Detail Level: ${depthGuidance}
Requested Standard Sections: ${requestedSections.join(', ')}${customSectionsBlock}
${customInstructions ? `Custom Instructions: ${customInstructions}` : ''}

Verified Analytical Evidence:
${JSON.stringify(context)}`,
      config: {
        ...(allowGemini4Thinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } } : {}),
        systemInstruction: `You are INSIGHT BRIDGE's multi-audience reporting architect.
CRITICAL RULES:
1. Write ALL headings, prose, table headers, and takeaways strictly in ${LANGUAGE_LABELS[language]}.
2. Genuinely adapt the structure, KPIs highlighted, vocabulary, depth, and action recommendations to the specific audience (${audienceType}). Do NOT produce generic boilerplate.
3. Every single number, percentage, and comparison MUST match the verified JSON data provided. Never invent metrics.
4. For sections where structured tables add clarity (e.g., KPIs, Comparisons, Top Segments), populate tableHeaders (array of strings) and tableRows (array of string/number arrays with matching column count).
5. If User-Requested Custom Sections are provided, you MUST include a dedicated section for EVERY one of them using type "custom" and its requested topic/heading, grounded in the dataset's verified numbers (and explicitly stating if any requested dimension is absent in the dataset).`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: {
                    type: Type.STRING,
                    enum: [
                      'executive_summary',
                      'key_findings',
                      'kpis',
                      'table',
                      'comparisons',
                      'risks',
                      'opportunities',
                      'recommendations',
                      'conclusion',
                      'custom',
                    ],
                  },
                  heading: { type: Type.STRING },
                  body: { type: Type.STRING },
                  tableHeaders: { type: Type.ARRAY, items: { type: Type.STRING } },
                  tableRows: {
                    type: Type.ARRAY,
                    items: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
                required: ['type', 'heading', 'body'],
              },
            },
          },
          required: ['title', 'sections'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    title?: string;
    sections?: Array<Omit<ReportSection, 'id'>>;
  };

  return {
    title: parsed.title || reportTitle,
    sections: (parsed.sections ?? []).map((sec, idx) => ({
      ...sec,
      id: `sec_${Date.now()}_${idx}`,
    })),
  };
}
