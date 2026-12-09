import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { requireFirebaseAuth, type AuthenticatedRequest } from './server/middleware/auth';
import {
  parseCsvBuffer,
  parseDocxBuffer,
  parseExcelBuffer,
  parseJsonBuffer,
  parsePastedText,
  parsePdfBuffer,
  parseTextBuffer,
} from './server/services/fileParser';
import { runDeterministicAnalysis } from './src/shared/analyticalEngine';
import { profileDataset } from './src/shared/profiler';
import {
  askDatasetChat,
  extractImageDataWithAi,
  extractPdfTableWithOcr,
  formatApiError,
  generateAlternativeRecommendations,
  generateAudienceReport,
  generateCleaningSuggestions,
  interpretDeterministicAnalysis,
  structureRawTextWithAi,
  translateAnalysisInterpretation,
} from './server/services/geminiService';
import { buildExcelWorkbookBuffer } from './server/services/excelExport';
import type {
  AiInterpretationResult,
  CustomReportSectionRequest,
  DataRow,
  DatasetProfile,
  DeterministicAnalysisResult,
  LanguageCode,
  RecommendationRecord,
  ReportDetailLevel,
  ReportRecord,
} from './src/shared/types';

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

// Trust proxy on Cloud Run / AI Studio reverse proxy
app.set('trust proxy', 1);

// Allow API requests cleanly from deployed origins (e.g. GitHub Pages with VITE_API_BASE_URL) and handle preflight
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json({ limit: '60mb' }));
app.use(express.urlencoded({ extended: true, limit: '60mb' }));

// Rate limiters
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait a moment and try again.' },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI request rate limit reached. Please pause briefly before retrying.' },
});

app.use('/api', apiLimiter);

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB limit

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
  },
});

interface ChunkUploadSession {
  ownerUid: string;
  fileName: string;
  totalChunks: number;
  totalBytes: number;
  chunks: Array<Buffer | undefined>;
  expiresAt: number;
}

const chunkUploadSessions = new Map<string, ChunkUploadSession>();

function purgeExpiredChunkSessions() {
  const now = Date.now();
  for (const [key, session] of chunkUploadSessions.entries()) {
    if (session.expiresAt <= now) {
      chunkUploadSessions.delete(key);
    }
  }
}

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
};

const ALLOWED_EXTENSIONS = new Set([
  '.xlsx',
  '.xls',
  '.csv',
  '.tsv',
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.bmp',
  '.txt',
  '.md',
  '.json',
  '.jsonl',
  '.ndjson',
  '.log',
  '.xml',
  '.docx',
]);

async function parseBufferByExtension(
  buffer: Buffer,
  fileName: string,
  ext: string,
  selectedSheet?: string,
  language: LanguageCode = 'en',
  structureHint?: string
) {
  if (IMAGE_MIME_BY_EXT[ext]) {
    const extracted = await extractImageDataWithAi({
      imageBuffer: buffer,
      mimeType: IMAGE_MIME_BY_EXT[ext],
      fileName,
      userHint: structureHint,
      language,
    });
    const profile = profileDataset(extracted.columns, extracted.rows, extracted.limitations);
    return {
      fileName,
      sourceType: 'image' as const,
      fileSizeBytes: buffer.length,
      sheetNames: [],
      columns: extracted.columns,
      rows: extracted.rows,
      profile,
      extractionNotes: [
        `AI Vision Extracted (${extracted.columns.length} columns × ${extracted.rows.length} rows): ${extracted.structureSummary}`,
        ...extracted.limitations,
      ],
      needsAiStructuring: false,
      wasAutoStructured: true,
    };
  }
  if (ext === '.xlsx' || ext === '.xls') {
    return parseExcelBuffer(buffer, fileName, ext === '.xlsx' ? 'xlsx' : 'xls', selectedSheet);
  }
  if (ext === '.csv' || ext === '.tsv') {
    return parseCsvBuffer(buffer, fileName);
  }
  if (ext === '.pdf') {
    return await parsePdfBuffer(buffer, fileName);
  }
  if (ext === '.docx') {
    return await parseDocxBuffer(buffer, fileName);
  }
  if (ext === '.json' || ext === '.jsonl' || ext === '.ndjson') {
    return parseJsonBuffer(buffer, fileName);
  }
  if (ext === '.txt' || ext === '.md' || ext === '.log' || ext === '.xml') {
    return parseTextBuffer(buffer, fileName);
  }
  throw new Error(`Unsupported file type "${ext}".`);
}

async function maybeAutoStructurePayload(
  payload: Awaited<ReturnType<typeof parseBufferByExtension>>,
  autoStructure: boolean,
  structureHint?: string,
  language: LanguageCode = 'en'
) {
  if (!autoStructure || !payload.needsAiStructuring || !payload.rawExtractedText) {
    return payload;
  }

  try {
    const structured = await structureRawTextWithAi({
      rawText: payload.rawExtractedText,
      fileName: payload.fileName,
      userHint: structureHint,
      language,
    });
    const profile = profileDataset(structured.columns, structured.rows, structured.limitations);
    return {
      ...payload,
      columns: structured.columns,
      rows: structured.rows,
      profile,
      extractionNotes: [
        `AI Auto-Structured (${structured.columns.length} columns × ${structured.rows.length} rows): ${structured.structureSummary}`,
        ...payload.extractionNotes,
      ],
      needsAiStructuring: false,
      wasAutoStructured: true,
      aiStructuringError: undefined,
    };
  } catch (err) {
    const { message } = formatApiError(err, 'Automatic AI structuring could not complete.');
    return {
      ...payload,
      aiStructuringError: message,
      profile: {
        ...payload.profile,
        warnings: [...payload.profile.warnings, `Auto-structuring notice: ${message}`],
      },
    };
  }
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'insight-bridge',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  });
});

// 1. Parse uploaded structured or unstructured file
app.post(
  '/api/ingest/parse-file',
  requireFirebaseAuth,
  upload.single('file'),
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No file provided.' });
        return;
      }

      const originalName = req.file.originalname || 'dataset';
      const ext = path.extname(originalName).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        res.status(400).json({
          error: `Unsupported file format "${ext}". Supported formats: Excel, CSV/TSV, PDF, Images (PNG/JPG/WEBP), Word (.docx), TXT/MD/LOG, JSON/JSONL, XML.`,
        });
        return;
      }

      const selectedSheet =
        typeof req.body?.sheetName === 'string' ? req.body.sheetName : undefined;
      const autoStructure = req.body?.autoStructure !== 'false' && req.body?.autoStructure !== false;
      const structureHint =
        typeof req.body?.structureHint === 'string' ? req.body.structureHint : undefined;
      const language: LanguageCode =
        typeof req.body?.language === 'string' && ['en', 'ar', 'hi', 'ur'].includes(req.body.language)
          ? (req.body.language as LanguageCode)
          : 'en';

      const parsed = await parseBufferByExtension(
        req.file.buffer,
        originalName,
        ext,
        selectedSheet,
        language,
        structureHint
      );
      const finalPayload = await maybeAutoStructurePayload(
        parsed,
        autoStructure,
        structureHint,
        language
      );
      res.json(finalPayload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse uploaded file.';
      res.status(422).json({ error: message });
    }
  }
);

// 1a. Chunked file upload for large files (up to 50 MB) to stay well below proxy request caps
app.post(
  '/api/ingest/upload-chunk',
  requireFirebaseAuth,
  upload.single('chunk'),
  (req: AuthenticatedRequest, res) => {
    try {
      purgeExpiredChunkSessions();
      const uid = req.user?.uid;
      if (!uid || !req.file) {
        res.status(400).json({ error: 'Missing authenticated user or file chunk.' });
        return;
      }

      const uploadId = typeof req.body?.uploadId === 'string' ? req.body.uploadId.trim() : '';
      const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName.trim() : 'dataset';
      const chunkIndex = Number(req.body?.chunkIndex);
      const totalChunks = Number(req.body?.totalChunks);

      if (
        !uploadId ||
        !/^[a-zA-Z0-9_-]{4,80}$/.test(uploadId) ||
        !Number.isInteger(chunkIndex) ||
        !Number.isInteger(totalChunks) ||
        totalChunks < 1 ||
        totalChunks > 100 ||
        chunkIndex < 0 ||
        chunkIndex >= totalChunks
      ) {
        res.status(400).json({ error: 'Invalid chunk upload metadata.' });
        return;
      }

      const ext = path.extname(fileName).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        res.status(400).json({
          error: `Unsupported file format "${ext}". Supported formats: Excel, CSV/TSV, PDF, Images (PNG/JPG/WEBP), Word (.docx), TXT/MD/LOG, JSON/JSONL, XML.`,
        });
        return;
      }

      const sessionKey = `${uid}:${uploadId}`;
      let session = chunkUploadSessions.get(sessionKey);
      if (!session) {
        session = {
          ownerUid: uid,
          fileName,
          totalChunks,
          totalBytes: 0,
          chunks: new Array<Buffer | undefined>(totalChunks),
          expiresAt: Date.now() + 10 * 60 * 1000,
        };
        chunkUploadSessions.set(sessionKey, session);
      }

      if (session.totalChunks !== totalChunks || session.ownerUid !== uid) {
        res.status(400).json({ error: 'Mismatched upload session.' });
        return;
      }

      const prevSize = session.chunks[chunkIndex]?.length ?? 0;
      const nextTotalBytes = session.totalBytes - prevSize + req.file.buffer.length;
      if (nextTotalBytes > MAX_UPLOAD_BYTES) {
        chunkUploadSessions.delete(sessionKey);
        res.status(413).json({ error: 'Uploaded file exceeds the 50 MB limit.' });
        return;
      }

      session.chunks[chunkIndex] = req.file.buffer;
      session.totalBytes = nextTotalBytes;
      session.expiresAt = Date.now() + 10 * 60 * 1000;

      res.json({ received: chunkIndex, totalBytes: session.totalBytes });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Chunk upload failed.';
      res.status(500).json({ error: message });
    }
  }
);

app.post(
  '/api/ingest/parse-chunked',
  requireFirebaseAuth,
  async (req: AuthenticatedRequest, res) => {
    const uid = req.user?.uid;
    const { uploadId, sheetName, autoStructure = true, structureHint, language = 'en' } =
      req.body as {
        uploadId?: string;
        sheetName?: string;
        autoStructure?: boolean;
        structureHint?: string;
        language?: LanguageCode;
      };
    const sessionKey = uid && uploadId ? `${uid}:${uploadId}` : '';
    try {
      purgeExpiredChunkSessions();
      const session = sessionKey ? chunkUploadSessions.get(sessionKey) : undefined;
      if (!session) {
        res.status(404).json({ error: 'Upload session expired or not found. Please re-select the file.' });
        return;
      }

      if (session.chunks.some((c) => !c)) {
        res.status(400).json({ error: 'Upload incomplete: missing file chunks.' });
        return;
      }

      const fullBuffer = Buffer.concat(session.chunks as Buffer[]);
      chunkUploadSessions.delete(sessionKey);

      const ext = path.extname(session.fileName).toLowerCase();
      const lang: LanguageCode =
        language && ['en', 'ar', 'hi', 'ur'].includes(language) ? language : 'en';
      const parsed = await parseBufferByExtension(
        fullBuffer,
        session.fileName,
        ext,
        typeof sheetName === 'string' ? sheetName : undefined,
        lang,
        structureHint
      );
      const finalPayload = await maybeAutoStructurePayload(
        parsed,
        autoStructure !== false,
        structureHint,
        lang
      );
      res.json(finalPayload);
    } catch (err) {
      if (sessionKey) chunkUploadSessions.delete(sessionKey);
      const message = err instanceof Error ? err.message : 'Failed to parse chunked file.';
      res.status(422).json({ error: message });
    }
  }
);

// 1b. Optional AI OCR Extraction for Scanned PDFs
app.post(
  '/api/ingest/parse-pdf-ocr',
  requireFirebaseAuth,
  aiLimiter,
  upload.single('file'),
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No PDF file provided for OCR extraction.' });
        return;
      }
      const ext = path.extname(req.file.originalname || '').toLowerCase();
      if (ext !== '.pdf') {
        res.status(400).json({ error: 'OCR extraction only supports .pdf files.' });
        return;
      }
      const { columns, rows, limitations } = await extractPdfTableWithOcr(
        req.file.buffer,
        req.file.originalname
      );
      const profile = profileDataset(columns, rows, limitations);
      res.json({
        fileName: req.file.originalname,
        sourceType: 'pdf',
        fileSizeBytes: req.file.size,
        sheetNames: [],
        columns,
        rows,
        profile,
        extractionNotes: ['Extracted via Gemini Vision OCR from PDF pages.', ...limitations],
        isScannedPdf: true,
        wasAutoStructured: true,
      });
    } catch (err) {
      const { status, message } = formatApiError(err, 'PDF OCR extraction failed.');
      res.status(status).json({ error: message });
    }
  }
);

// 1c. On-demand / Custom-guided AI Auto-Structuring for ordinary or irregular data
app.post(
  '/api/ingest/ai-structure',
  requireFirebaseAuth,
  aiLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { rawText, fileName, sourceType, structureHint, language } = req.body as {
        rawText?: string;
        fileName?: string;
        sourceType?: string;
        structureHint?: string;
        language?: LanguageCode;
      };
      if (typeof rawText !== 'string' || !rawText.trim()) {
        res.status(400).json({ error: 'Raw text content is required for AI structuring.' });
        return;
      }
      const lang: LanguageCode =
        language && ['en', 'ar', 'hi', 'ur'].includes(language) ? language : 'en';
      const structured = await structureRawTextWithAi({
        rawText,
        fileName: fileName || 'Document',
        userHint: structureHint,
        language: lang,
      });
      const profile = profileDataset(structured.columns, structured.rows, structured.limitations);
      res.json({
        fileName: fileName || 'Structured Dataset',
        sourceType:
          sourceType && ['xlsx', 'xls', 'csv', 'pdf', 'image', 'paste', 'text', 'json', 'docx'].includes(sourceType)
            ? sourceType
            : 'text',
        fileSizeBytes: Buffer.byteLength(rawText, 'utf8'),
        sheetNames: [],
        columns: structured.columns,
        rows: structured.rows,
        profile,
        extractionNotes: [
          `AI Auto-Structured (${structured.columns.length} columns × ${structured.rows.length} rows): ${structured.structureSummary}`,
        ],
        wasAutoStructured: true,
        needsAiStructuring: false,
        rawExtractedText: rawText.slice(0, 80000),
      });
    } catch (err) {
      const { status, message } = formatApiError(err, 'AI auto-structuring failed.');
      res.status(status).json({ error: message });
    }
  }
);

// 2. Parse copy-and-pasted tabular or ordinary unstructured text
app.post(
  '/api/ingest/parse-paste',
  requireFirebaseAuth,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { rawText, datasetName, autoStructure = true, structureHint, language = 'en' } =
        req.body as {
          rawText?: string;
          datasetName?: string;
          autoStructure?: boolean;
          structureHint?: string;
          language?: LanguageCode;
        };
      if (typeof rawText !== 'string' || !rawText.trim()) {
        res.status(400).json({ error: 'Pasted text is required.' });
        return;
      }
      const parsed = parsePastedText(rawText, datasetName || 'Pasted Dataset');
      const lang: LanguageCode =
        language && ['en', 'ar', 'hi', 'ur'].includes(language) ? language : 'en';
      const finalPayload = await maybeAutoStructurePayload(
        parsed,
        autoStructure !== false,
        structureHint,
        lang
      );
      res.json(finalPayload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not parse pasted content.';
      res.status(422).json({ error: message });
    }
  }
);

// 3. Re-profile edited dataset deterministically
app.post('/api/ingest/profile', requireFirebaseAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { columns, rows } = req.body as { columns?: string[]; rows?: DataRow[] };
    if (!Array.isArray(columns) || !Array.isArray(rows)) {
      res.status(400).json({ error: 'columns and rows arrays are required.' });
      return;
    }
    const profile = profileDataset(columns, rows);
    res.json({ profile });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Profiling failed.';
    res.status(500).json({ error: message });
  }
});

// 4. Deterministic Analytical Calculation + Gemini Interpretation
app.post(
  '/api/analyze/run',
  requireFirebaseAuth,
  aiLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const {
        datasetName,
        columns,
        rows,
        sampleRows,
        profile: precomputedProfile,
        deterministic: precomputedDeterministic,
        includeAi = true,
        language,
      } = req.body as {
        datasetName?: string;
        columns?: string[];
        rows?: DataRow[];
        sampleRows?: DataRow[];
        profile?: DatasetProfile;
        deterministic?: DeterministicAnalysisResult;
        includeAi?: boolean;
        language?: LanguageCode;
      };

      const hasPrecomputed = Boolean(precomputedProfile && precomputedDeterministic);
      const hasRawRows = Array.isArray(columns) && Array.isArray(rows) && columns.length > 0 && rows.length > 0;
      if (!hasPrecomputed && !hasRawRows) {
        res.status(400).json({ error: 'A non-empty dataset with columns and rows is required.' });
        return;
      }

      const lang: LanguageCode =
        language && ['en', 'ar', 'hi', 'ur'].includes(language) ? language : 'en';

      const profile = precomputedProfile ?? profileDataset(columns!, rows!);
      const deterministic = precomputedDeterministic ?? runDeterministicAnalysis(profile.columns, rows!);
      const rowsForSample = Array.isArray(sampleRows) && sampleRows.length > 0
        ? sampleRows.slice(0, 12)
        : (rows ?? []).slice(0, 12);

      let aiInterpretation: AiInterpretationResult | undefined;
      let aiError: string | undefined;

      if (includeAi) {
        try {
          aiInterpretation = await interpretDeterministicAnalysis(
            datasetName || 'Dataset',
            profile,
            deterministic,
            rowsForSample,
            lang
          );
        } catch (err) {
          aiError = formatApiError(err, 'AI interpretation failed.').message;
        }
      }

      res.json({
        profile,
        deterministic,
        aiInterpretation,
        aiError,
        language: lang,
      });
    } catch (err) {
      const { status, message } = formatApiError(err, 'Analysis execution failed.');
      res.status(status).json({ error: message });
    }
  }
);

// 4a. Translate existing AI analysis interpretation when UI language changes
app.post(
  '/api/analyze/translate',
  requireFirebaseAuth,
  aiLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { aiInterpretation, targetLanguage } = req.body as {
        aiInterpretation?: AiInterpretationResult;
        targetLanguage?: LanguageCode;
      };

      if (!aiInterpretation || typeof aiInterpretation !== 'object') {
        res.status(400).json({ error: 'aiInterpretation object is required.' });
        return;
      }

      const lang: LanguageCode =
        targetLanguage && ['en', 'ar', 'hi', 'ur'].includes(targetLanguage)
          ? targetLanguage
          : 'en';

      const translated = await translateAnalysisInterpretation(aiInterpretation, lang);
      res.json({ aiInterpretation: translated, language: lang });
    } catch (err) {
      const { status, message } = formatApiError(err, 'Failed to translate analysis.');
      res.status(status).json({ error: message });
    }
  }
);

// 5. AI-assisted data cleaning suggestions (never auto-applied)
app.post(
  '/api/clean/suggest',
  requireFirebaseAuth,
  aiLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { columns, rows } = req.body as { columns?: string[]; rows?: DataRow[] };
      if (!Array.isArray(columns) || !Array.isArray(rows)) {
        res.status(400).json({ error: 'columns and rows are required.' });
        return;
      }
      const profile = profileDataset(columns, rows);
      const suggestions = await generateCleaningSuggestions(profile, rows);
      res.json({ suggestions, profile });
    } catch (err) {
      const { status, message } = formatApiError(err, 'Failed to generate cleaning suggestions.');
      res.status(status).json({ error: message });
    }
  }
);

// 6. AI Data Chat (Function Calling backed by Deterministic Analytical Engine)
app.post(
  '/api/chat/ask',
  requireFirebaseAuth,
  aiLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { question, history, datasetName, columns, rows } = req.body as {
        question?: string;
        history?: Array<{ role: 'user' | 'assistant'; content: string }>;
        datasetName?: string;
        columns?: string[];
        rows?: DataRow[];
      };

      if (typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Question is required.' });
        return;
      }
      if (!Array.isArray(columns) || !Array.isArray(rows)) {
        res.status(400).json({ error: 'Active dataset columns and rows are required.' });
        return;
      }

      const profile = profileDataset(columns, rows);
      const analysis = runDeterministicAnalysis(profile.columns, rows);
      const result = await askDatasetChat({
        question: question.trim(),
        history: Array.isArray(history) ? history : [],
        datasetName: datasetName || 'Active Dataset',
        profile,
        analysis,
        rows,
      });

      res.json(result);
    } catch (err) {
      const { status, message } = formatApiError(err, 'AI Data Chat request failed.');
      res.status(status).json({ error: message });
    }
  }
);

// 7. Decision Intelligence: Generate Alternative Recommendations
app.post(
  '/api/decisions/alternatives',
  requireFirebaseAuth,
  aiLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { recommendation, columns, rows, analysis, language } = req.body as {
        recommendation?: Pick<RecommendationRecord, 'title' | 'supportingFinding' | 'evidence'>;
        columns?: string[];
        rows?: DataRow[];
        analysis?: DeterministicAnalysisResult;
        language?: LanguageCode;
      };

      if (!recommendation || !Array.isArray(columns) || !Array.isArray(rows)) {
        res.status(400).json({ error: 'Recommendation and dataset context are required.' });
        return;
      }

      const lang: LanguageCode =
        language && ['en', 'ar', 'hi', 'ur'].includes(language) ? language : 'en';

      const profile = profileDataset(columns, rows);
      const deterministic = analysis ?? runDeterministicAnalysis(profile.columns, rows);
      const alternatives = await generateAlternativeRecommendations(
        recommendation,
        profile,
        deterministic,
        lang
      );
      res.json({ alternatives });
    } catch (err) {
      const { status, message } = formatApiError(err, 'Failed to generate alternatives.');
      res.status(status).json({ error: message });
    }
  }
);

// 8. Audience-Based Report Generation (supports multiple simultaneous audiences)
app.post(
  '/api/reports/generate',
  requireFirebaseAuth,
  aiLimiter,
  async (req: AuthenticatedRequest, res) => {
    try {
      const {
        datasetName,
        audiences,
        customAudienceDesc,
        language,
        reportTitle,
        reportingPeriod,
        detailLevel,
        requestedSections,
        customSections,
        customInstructions,
        columns,
        rows,
        profile: precomputedProfile,
        analysis,
        aiInterpretation,
        approvedRecommendations,
      } = req.body as {
        datasetName?: string;
        audiences?: string[];
        customAudienceDesc?: string;
        language?: LanguageCode;
        reportTitle?: string;
        reportingPeriod?: string;
        detailLevel?: ReportDetailLevel;
        requestedSections?: string[];
        customSections?: CustomReportSectionRequest[];
        customInstructions?: string;
        columns?: string[];
        rows?: DataRow[];
        profile?: DatasetProfile;
        analysis?: DeterministicAnalysisResult;
        aiInterpretation?: AiInterpretationResult;
        approvedRecommendations?: RecommendationRecord[];
      };

      if (!Array.isArray(audiences) || audiences.length === 0) {
        res.status(400).json({ error: 'Select at least one target audience.' });
        return;
      }
      const hasPrecomputedReportContext = Boolean(precomputedProfile && analysis);
      const hasRawReportRows = Array.isArray(columns) && Array.isArray(rows);
      if (!hasPrecomputedReportContext && !hasRawReportRows) {
        res.status(400).json({ error: 'Dataset columns and rows are required.' });
        return;
      }

      const profile: DatasetProfile = precomputedProfile ?? profileDataset(columns!, rows!);
      const deterministic = analysis ?? runDeterministicAnalysis(profile.columns, rows!);
      const lang: LanguageCode =
        language && ['en', 'ar', 'hi', 'ur'].includes(language) ? language : 'en';
      const level: ReportDetailLevel =
        detailLevel && ['executive', 'standard', 'comprehensive'].includes(detailLevel)
          ? detailLevel
          : 'standard';

      const targetAudiences = audiences.slice(0, 6);
      const generatedReports: Array<{
        audienceType: string;
        title: string;
        sections: Awaited<ReturnType<typeof generateAudienceReport>>['sections'];
      }> = [];

      // Process up to 2 audiences per batch to prevent bursting model rate/demand limits
      for (let i = 0; i < targetAudiences.length; i += 2) {
        const batch = targetAudiences.slice(i, i + 2);
        const batchResults = await Promise.all(
          batch.map(async (audienceType) => {
            const baseTitle = reportTitle?.trim()
              ? `${reportTitle.trim()} — ${audienceType.replace(/_/g, ' ')}`
              : `${datasetName || 'Dataset'} Report (${audienceType.replace(/_/g, ' ')})`;

            const output = await generateAudienceReport({
              datasetName: datasetName || 'Dataset',
              audienceType,
              customAudienceDesc,
              language: lang,
              reportTitle: baseTitle,
              reportingPeriod,
              detailLevel: level,
              requestedSections:
                Array.isArray(requestedSections) && requestedSections.length > 0
                  ? requestedSections
                  : ['executive_summary', 'kpis', 'key_findings', 'risks', 'recommendations', 'conclusion'],
              customSections: Array.isArray(customSections) ? customSections : [],
              customInstructions,
              profile,
              analysis: deterministic,
              aiInterpretation,
              approvedRecommendations: Array.isArray(approvedRecommendations)
                ? approvedRecommendations
                : [],
            });

            return {
              audienceType,
              title: output.title,
              sections: output.sections,
            };
          })
        );
        generatedReports.push(...batchResults);
      }

      res.json({ reports: generatedReports });
    } catch (err) {
      const { status, message } = formatApiError(err, 'Report generation failed.');
      res.status(status).json({ error: message });
    }
  }
);

// 9. Real Multi-Sheet Excel Export (.xlsx)
app.post('/api/export/excel', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      report,
      originalColumns,
      originalRows,
      cleanedColumns,
      cleanedRows,
      analysis,
    } = req.body as {
      report?: ReportRecord;
      originalColumns?: string[];
      originalRows?: DataRow[];
      cleanedColumns?: string[];
      cleanedRows?: DataRow[];
      analysis?: DeterministicAnalysisResult;
    };

    const buffer = await buildExcelWorkbookBuffer({
      report,
      originalColumns: Array.isArray(originalColumns) ? originalColumns : [],
      originalRows: Array.isArray(originalRows) ? originalRows : [],
      cleanedColumns: Array.isArray(cleanedColumns) ? cleanedColumns : [],
      cleanedRows: Array.isArray(cleanedRows) ? cleanedRows : [],
      analysis,
    });

    const safeName = (report?.title || 'insight-bridge-export')
      .replace(/[^a-zA-Z0-9_\-\s]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'insight_bridge_export';

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.xlsx"`);
    res.send(buffer);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Excel export failed.';
    res.status(500).json({ error: message });
  }
});

// Ensure unknown /api/* routes always return JSON instead of falling through to SPA HTML
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Handle multer, JSON body-parser, and unexpected API errors as JSON (never HTML)
app.use(
  (
    err: unknown,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Uploaded file exceeds the 50 MB limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }

    const bodyErr = err as { type?: string; status?: number; message?: string };
    if (bodyErr?.type === 'entity.too.large' || bodyErr?.status === 413) {
      res.status(413).json({ error: 'Request payload exceeds the server size limit.' });
      return;
    }

    if (req.path.startsWith('/api')) {
      const status = typeof bodyErr?.status === 'number' ? bodyErr.status : 500;
      res.status(status).json({
        error: bodyErr?.message || 'Unexpected server error while processing API request.',
      });
      return;
    }

    next(err);
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      if (req.originalUrl.startsWith('/api')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      vite.middlewares(req, res, next);
    });
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.originalUrl.startsWith('/api')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`INSIGHT BRIDGE server running on http://0.0.0.0:${PORT}`);
  });
  httpServer.keepAliveTimeout = 65000;
  httpServer.headersTimeout = 66000;
}

startServer();
