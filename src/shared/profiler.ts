import * as ss from 'simple-statistics';
import type {
  AnalyticalOpportunity,
  ColumnDataType,
  ColumnProfile,
  DataQualityIssue,
  DataRow,
  DatasetProfile,
} from './types';

export function isNullishOrEmpty(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'string' && val.trim() === '') return true;
  if (typeof val === 'number' && Number.isNaN(val)) return true;
  return false;
}

export function parseNumericValue(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  // Handle currency symbols, commas, and percentages cleanly
  const cleaned = trimmed.replace(/^[$€£¥₹د.إ]\s*|%$/g, '').replace(/,/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parseDateTimestamp(val: unknown): number | null {
  if (val instanceof Date) {
    const t = val.getTime();
    return Number.isFinite(t) ? t : null;
  }
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (trimmed.length < 6 || trimmed.length > 40) return null;
  // Avoid treating plain numbers like "2024" or "12345" as dates
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  if (!/[-\/T:\s]/.test(trimmed)) return null;
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function inferColumnType(columnName: string, values: unknown[], uniqueCount: number, nonNullCount: number): ColumnDataType {
  if (nonNullCount === 0) return 'text';

  let numericCount = 0;
  let currencyCount = 0;
  let percentCount = 0;
  let dateCount = 0;
  let boolCount = 0;

  for (const val of values) {
    if (isNullishOrEmpty(val)) continue;
    if (typeof val === 'boolean') {
      boolCount++;
      continue;
    }
    const str = String(val).trim();
    const lower = str.toLowerCase();
    if (lower === 'true' || lower === 'false' || lower === 'yes' || lower === 'no') {
      boolCount++;
      continue;
    }
    if (/^[$€£¥₹]\s*-?\d[\d,]*(\.\d+)?$/.test(str)) {
      currencyCount++;
      numericCount++;
      continue;
    }
    if (/^-?\d[\d,]*(\.\d+)?\s*%$/.test(str)) {
      percentCount++;
      numericCount++;
      continue;
    }
    if (parseNumericValue(val) !== null) {
      numericCount++;
      continue;
    }
    if (parseDateTimestamp(val) !== null) {
      dateCount++;
      continue;
    }
  }

  const ratio = (n: number) => n / nonNullCount;

  if (ratio(boolCount) >= 0.85) return 'boolean';
  if (ratio(dateCount) >= 0.75) return 'date';
  if (ratio(currencyCount) >= 0.6) return 'currency';
  if (ratio(percentCount) >= 0.6) return 'percentage';
  if (ratio(numericCount) >= 0.8) {
    const lowerName = columnName.toLowerCase();
    if (
      uniqueCount === nonNullCount &&
      nonNullCount >= 5 &&
      /(^id$|_id$|code$|sku$|uuid$|account_no)/i.test(lowerName)
    ) {
      return 'identifier';
    }
    return 'number';
  }

  if (
    uniqueCount === nonNullCount &&
    nonNullCount >= 5 &&
    /(^id$|_id$|code$|sku$|uuid$|reference|email)/i.test(columnName)
  ) {
    return 'identifier';
  }

  if (uniqueCount <= Math.max(25, Math.floor(nonNullCount * 0.35))) {
    return 'categorical';
  }
  return 'text';
}

export function profileDataset(columns: string[], rows: DataRow[], warnings: string[] = []): DatasetProfile {
  const rowCount = rows.length;
  const columnCount = columns.length;
  const columnProfiles: ColumnProfile[] = [];
  const candidateKeys: string[] = [];
  const issues: DataQualityIssue[] = [];

  let missingCellCount = 0;

  for (const col of columns) {
    const colValues = rows.map((r) => r[col]);
    const nonNullValues = colValues.filter((v) => !isNullishOrEmpty(v));
    const nullCount = rowCount - nonNullValues.length;
    missingCellCount += nullCount;

    const distinctSet = new Set(nonNullValues.map((v) => String(v).trim()));
    const uniqueCount = distinctSet.size;
    const inferredType = inferColumnType(col, colValues, uniqueCount, nonNullValues.length);
    const isCandidateKey = rowCount >= 3 && nullCount === 0 && uniqueCount === rowCount;
    if (isCandidateKey) {
      candidateKeys.push(col);
    }

    columnProfiles.push({
      name: col,
      inferredType,
      nonNullCount: nonNullValues.length,
      nullCount,
      uniqueCount,
      isCandidateKey,
      sampleValues: nonNullValues.slice(0, 5) as Array<string | number | boolean | null>,
    });

    // Missing value quality issue
    if (nullCount > 0) {
      const examples = rows
        .map((r, idx) => ({ rowIndex: idx + 1, value: r[col] }))
        .filter((item) => isNullishOrEmpty(item.value))
        .slice(0, 5);
      issues.push({
        id: `missing_${col}`,
        issueType: 'missing_values',
        severity: nullCount / Math.max(1, rowCount) > 0.2 ? 'high' : 'medium',
        affectedColumn: col,
        affectedCount: nullCount,
        exampleRecords: examples,
        suggestedCorrection:
          inferredType === 'number' || inferredType === 'currency'
            ? `Impute missing values in "${col}" using column median or review source records.`
            : `Fill missing entries in "${col}" with mode or explicit "Unknown" label.`,
        confidence: 0.95,
      });
    }

    // Type mismatch / inconsistent format checks for numeric columns
    if (inferredType === 'number' || inferredType === 'currency' || inferredType === 'percentage') {
      const mismatched = rows
        .map((r, idx) => ({ rowIndex: idx + 1, value: r[col] }))
        .filter((item) => !isNullishOrEmpty(item.value) && parseNumericValue(item.value) === null);

      if (mismatched.length > 0) {
        issues.push({
          id: `mismatch_${col}`,
          issueType: 'type_mismatch',
          severity: 'high',
          affectedColumn: col,
          affectedCount: mismatched.length,
          exampleRecords: mismatched.slice(0, 5),
          suggestedCorrection: `Normalize non-numeric entries in "${col}" so calculations include all records.`,
          confidence: 0.92,
        });
      }

      // Outlier detection (IQR)
      const numericPairs = rows
        .map((r, idx) => ({ rowIndex: idx + 1, num: parseNumericValue(r[col]), raw: r[col] }))
        .filter((x): x is { rowIndex: number; num: number; raw: string | number } => x.num !== null);

      if (numericPairs.length >= 6) {
        const sorted = numericPairs.map((x) => x.num).sort((a, b) => a - b);
        const q1 = ss.quantileSorted(sorted, 0.25);
        const q3 = ss.quantileSorted(sorted, 0.75);
        const iqr = q3 - q1;
        if (iqr > 0) {
          const lowFence = q1 - 1.5 * iqr;
          const highFence = q3 + 1.5 * iqr;
          const outliers = numericPairs.filter((x) => x.num < lowFence || x.num > highFence);
          if (outliers.length > 0) {
            issues.push({
              id: `outliers_${col}`,
              issueType: 'outliers',
              severity: 'medium',
              affectedColumn: col,
              affectedCount: outliers.length,
              exampleRecords: outliers.slice(0, 5).map((o) => ({ rowIndex: o.rowIndex, value: o.raw })),
              suggestedCorrection: `Verify ${outliers.length} statistical outlier(s) outside [${lowFence.toFixed(2)}, ${highFence.toFixed(2)}] in "${col}".`,
              confidence: 0.86,
            });
          }
        }
      }
    }

    // Inconsistent format checks for date columns
    if (inferredType === 'date') {
      const invalidDates = rows
        .map((r, idx) => ({ rowIndex: idx + 1, value: r[col] }))
        .filter((item) => !isNullishOrEmpty(item.value) && parseDateTimestamp(item.value) === null);
      if (invalidDates.length > 0) {
        issues.push({
          id: `date_format_${col}`,
          issueType: 'inconsistent_format',
          severity: 'high',
          affectedColumn: col,
          affectedCount: invalidDates.length,
          exampleRecords: invalidDates.slice(0, 5),
          suggestedCorrection: `Standardize date strings in "${col}" to ISO YYYY-MM-DD format.`,
          confidence: 0.9,
        });
      }
    }

    // Inconsistent casing / leading-trailing whitespace in categorical columns
    if (inferredType === 'categorical') {
      const canonicalMap = new Map<string, Set<string>>();
      const inconsistentRows: Array<{ rowIndex: number; value: unknown }> = [];
      rows.forEach((r, idx) => {
        const v = r[col];
        if (isNullishOrEmpty(v)) return;
        const raw = String(v);
        const norm = raw.trim().toLowerCase();
        if (!canonicalMap.has(norm)) canonicalMap.set(norm, new Set());
        canonicalMap.get(norm)!.add(raw);
      });
      const conflictingNorms = new Set(
        Array.from(canonicalMap.entries())
          .filter(([, variants]) => variants.size > 1)
          .map(([norm]) => norm)
      );
      if (conflictingNorms.size > 0) {
        rows.forEach((r, idx) => {
          const v = r[col];
          if (isNullishOrEmpty(v)) return;
          if (conflictingNorms.has(String(v).trim().toLowerCase())) {
            inconsistentRows.push({ rowIndex: idx + 1, value: v });
          }
        });
        issues.push({
          id: `casing_${col}`,
          issueType: 'inconsistent_casing',
          severity: 'low',
          affectedColumn: col,
          affectedCount: inconsistentRows.length,
          exampleRecords: inconsistentRows.slice(0, 5),
          suggestedCorrection: `Trim whitespace and standardize capitalization in "${col}" (${conflictingNorms.size} group(s) affected).`,
          confidence: 0.94,
        });
      }
    }
  }

  // Duplicate record detection
  const seenRows = new Map<string, number>();
  const duplicateExamples: Array<{ rowIndex: number; value: unknown }> = [];
  let duplicateRowCount = 0;

  rows.forEach((r, idx) => {
    const signature = columns.map((c) => String(r[c] ?? '')).join('\u0001');
    if (seenRows.has(signature)) {
      duplicateRowCount++;
      if (duplicateExamples.length < 5) {
        duplicateExamples.push({ rowIndex: idx + 1, value: `Matches row ${seenRows.get(signature)}` });
      }
    } else {
      seenRows.set(signature, idx + 1);
    }
  });

  if (duplicateRowCount > 0) {
    issues.push({
      id: 'duplicate_records',
      issueType: 'duplicate_records',
      severity: 'medium',
      affectedColumn: 'All Columns',
      affectedCount: duplicateRowCount,
      exampleRecords: duplicateExamples,
      suggestedCorrection: `Review and remove ${duplicateRowCount} exact duplicate record(s).`,
      confidence: 0.99,
    });
  }

  const totalCells = Math.max(1, rowCount * columnCount);
  const completenessScore = Number((((totalCells - missingCellCount) / totalCells) * 100).toFixed(1));

  // Analytical opportunities derived strictly from inferred schema
  const opportunities: AnalyticalOpportunity[] = [];
  const numericCols = columnProfiles.filter((c) =>
    ['number', 'currency', 'percentage'].includes(c.inferredType)
  );
  const dateCols = columnProfiles.filter((c) => c.inferredType === 'date');
  const catCols = columnProfiles.filter((c) => c.inferredType === 'categorical');

  if (numericCols.length > 0) {
    opportunities.push({
      category: 'kpi',
      title: `Descriptive KPIs & Distribution for ${numericCols[0].name}`,
      description: `Compute sum, mean, median, dispersion, percentiles, and anomaly detection across ${numericCols.length} numeric metric column(s).`,
      columns: numericCols.slice(0, 4).map((c) => c.name),
    });
  }
  if (dateCols.length > 0 && numericCols.length > 0) {
    opportunities.push({
      category: 'trend',
      title: `Time-Series Trend & Period Comparison (${dateCols[0].name})`,
      description: `Evaluate period-over-period growth rates and inspect forecasting eligibility across "${dateCols[0].name}".`,
      columns: [dateCols[0].name, numericCols[0].name],
    });
  }
  if (numericCols.length >= 2) {
    opportunities.push({
      category: 'relationship',
      title: 'Pearson Correlation Matrix',
      description: `Measure linear relationships between ${numericCols.slice(0, 5).map((c) => c.name).join(', ')}.`,
      columns: numericCols.slice(0, 5).map((c) => c.name),
    });
  }
  if (catCols.length > 0 && numericCols.length > 0) {
    opportunities.push({
      category: 'comparison',
      title: `Segment Breakdown by ${catCols[0].name}`,
      description: `Compare totals, averages, and contribution shares across "${catCols[0].name}" categories.`,
      columns: [catCols[0].name, numericCols[0].name],
    });
  }
  if (catCols.length > 0) {
    opportunities.push({
      category: 'visualization',
      title: 'Recommended Charts',
      description:
        dateCols.length > 0 && numericCols.length > 0
          ? `Line/Area trend on "${dateCols[0].name}" and Bar breakdown by "${catCols[0].name}".`
          : `Bar & Donut breakdown by "${catCols[0].name}"${numericCols.length >= 2 ? ` plus Scatter plot of "${numericCols[0].name}" vs "${numericCols[1].name}"` : ''}.`,
      columns: [catCols[0].name, ...numericCols.slice(0, 2).map((c) => c.name)],
    });
  }
  opportunities.push({
    category: 'question',
    title: 'Suggested Analytical Questions',
    description:
      numericCols.length > 0 && catCols.length > 0
        ? `Which "${catCols[0].name}" drives the highest "${numericCols[0].name}"? Are there statistically significant anomalies?`
        : 'What are the primary distributions, completeness gaps, and dominant patterns in this dataset?',
    columns: [catCols[0]?.name, numericCols[0]?.name].filter(Boolean) as string[],
  });

  return {
    rowCount,
    columnCount,
    columns: columnProfiles,
    candidateKeys,
    duplicateRowCount,
    missingCellCount,
    completenessScore,
    issues,
    opportunities,
    warnings,
  };
}
