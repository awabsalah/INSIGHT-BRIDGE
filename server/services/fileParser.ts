import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import mammoth from 'mammoth';
import { profileDataset } from '../../src/shared/profiler';
import type { DataRow, ParsedDatasetPayload, SourceType } from '../../src/shared/types';

const MAX_ROWS_PROCESSED = 25000;
const MAX_COLUMNS_PROCESSED = 150;
const MAX_RAW_TEXT_CHARS = 80000;

function sanitizeColumnHeaders(rawHeaders: unknown[]): string[] {
  const seen = new Map<string, number>();
  return rawHeaders.slice(0, MAX_COLUMNS_PROCESSED).map((h, idx) => {
    const base = String(h ?? '').trim() || `Column_${idx + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

function normalizeCellValue(val: unknown): string | number | boolean | null {
  if (val === null || val === undefined) return null;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return null;
    return val.toISOString().split('T')[0];
  }
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'boolean') return val;
  const str = String(val).trim();
  return str === '' ? null : str;
}

function coercePrimitive(val: unknown): string | number | boolean | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'boolean') return val;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val.toISOString().split('T')[0];
  const str = String(val).trim();
  if (str === '') return null;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(str) && Number.isFinite(Number(str))) {
    return Number(str);
  }
  return str;
}

function detectTextEncodingAndDecode(buffer: Buffer): { text: string; notes: string[] } {
  const notes: string[] = [];
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    notes.push('Detected and stripped UTF-8 BOM.');
    return { text: buffer.subarray(3).toString('utf8'), notes };
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    notes.push('Detected UTF-16LE encoding.');
    return { text: buffer.subarray(2).toString('utf16le'), notes };
  }

  const utf8Text = buffer.toString('utf8');
  if (utf8Text.includes('\uFFFD')) {
    notes.push('Detected non-UTF8 characters; decoded using Latin-1 fallback.');
    return { text: buffer.toString('latin1'), notes };
  }
  return { text: utf8Text, notes };
}

function rowsFromMatrix(matrix: unknown[][], warnings: string[]): { columns: string[]; rows: DataRow[] } {
  const headerIdx = matrix.findIndex(
    (r) => Array.isArray(r) && r.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '')
  );
  if (headerIdx === -1) {
    return { columns: [], rows: [] };
  }

  const rawHeaderRow = matrix[headerIdx];
  const maxWidth = Math.min(
    MAX_COLUMNS_PROCESSED,
    Math.max(
      rawHeaderRow.length,
      ...matrix.slice(headerIdx + 1, headerIdx + 100).map((r) => (Array.isArray(r) ? r.length : 0))
    )
  );
  const paddedHeaders = Array.from({ length: maxWidth }, (_, i) => rawHeaderRow[i]);
  const columns = sanitizeColumnHeaders(paddedHeaders);

  const dataSlice = matrix.slice(headerIdx + 1);
  if (dataSlice.length > MAX_ROWS_PROCESSED) {
    warnings.push(
      `Dataset exceeds ${MAX_ROWS_PROCESSED.toLocaleString()} row processing cap; imported first ${MAX_ROWS_PROCESSED.toLocaleString()} rows.`
    );
  }

  const rows: DataRow[] = [];
  for (let i = 0; i < Math.min(dataSlice.length, MAX_ROWS_PROCESSED); i++) {
    const rawRow = dataSlice[i];
    if (!Array.isArray(rawRow)) continue;
    const isAllEmpty = rawRow.every((c) => c === null || c === undefined || String(c).trim() === '');
    if (isAllEmpty) continue;

    const record: DataRow = {};
    for (let c = 0; c < columns.length; c++) {
      record[columns[c]] = normalizeCellValue(rawRow[c]);
    }
    rows.push(record);
  }

  return { columns, rows };
}

function looksLikeSingleColumnProse(columns: string[], rows: DataRow[]): boolean {
  if (columns.length !== 1 || rows.length === 0) return false;
  const col = columns[0];
  const samples = rows
    .slice(0, 30)
    .map((r) => String(r[col] ?? '').trim())
    .filter(Boolean);
  if (samples.length === 0) return false;
  const avgLen = samples.reduce((acc, s) => acc + s.length, 0) / samples.length;
  const hasProseMarkers = samples.some((s) => /[:.;،\-]\s+\S/.test(s) || s.split(/\s+/).length >= 5);
  return avgLen > 24 || hasProseMarkers;
}

function flattenObject(
  input: Record<string, unknown>,
  prefix = '',
  depth = 0
): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, val] of Object.entries(input)) {
    const fullKey = prefix ? `${prefix}_${key}` : key;
    if (val === null || val === undefined) {
      out[fullKey] = null;
    } else if (Array.isArray(val)) {
      if (val.every((item) => item === null || typeof item !== 'object')) {
        out[fullKey] = val.map((v) => String(v ?? '')).join(', ') || null;
      } else {
        out[fullKey] = JSON.stringify(val).slice(0, 500);
      }
    } else if (typeof val === 'object') {
      if (depth < 2) {
        Object.assign(out, flattenObject(val as Record<string, unknown>, fullKey, depth + 1));
      } else {
        out[fullKey] = JSON.stringify(val).slice(0, 500);
      }
    } else {
      out[fullKey] = coercePrimitive(val);
    }
  }
  return out;
}

function normalizeObjectRecords(objects: Array<Record<string, unknown>>): {
  columns: string[];
  rows: DataRow[];
} {
  const flatRows = objects.slice(0, MAX_ROWS_PROCESSED).map((o) => flattenObject(o));
  const rawCols: string[] = [];
  const seen = new Set<string>();
  for (const r of flatRows) {
    for (const k of Object.keys(r)) {
      if (!seen.has(k) && rawCols.length < MAX_COLUMNS_PROCESSED) {
        seen.add(k);
        rawCols.push(k);
      }
    }
  }
  const columns = sanitizeColumnHeaders(rawCols);
  const rows: DataRow[] = flatRows.map((fr) => {
    const row: DataRow = {};
    rawCols.forEach((origKey, idx) => {
      row[columns[idx]] = fr[origKey] ?? null;
    });
    return row;
  });
  return { columns, rows };
}

export function parseJsonText(
  rawText: string,
  fileName: string,
  sourceType: SourceType = 'json',
  fileSizeBytes?: number
): ParsedDatasetPayload | null {
  const trimmed = rawText.trim();
  const warnings: string[] = [];
  const extractionNotes: string[] = [];

  let records: Array<Record<string, unknown>> | null = null;

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        if (parsed.length > 0 && typeof parsed[0] === 'object' && parsed[0] !== null) {
          records = parsed.filter(
            (item): item is Record<string, unknown> => typeof item === 'object' && item !== null && !Array.isArray(item)
          );
          extractionNotes.push(`Parsed JSON array with ${records.length} record(s).`);
        } else if (parsed.length > 0) {
          records = parsed.map((val, idx) => ({ Index: idx + 1, Value: val }));
          extractionNotes.push(`Converted JSON primitive array (${records.length} items) to rows.`);
        }
      } else if (typeof parsed === 'object' && parsed !== null) {
        const obj = parsed as Record<string, unknown>;
        const arrayEntry = Object.entries(obj).find(
          ([, v]) => Array.isArray(v) && v.length > 0 && typeof v[0] === 'object' && v[0] !== null
        );
        if (arrayEntry) {
          records = (arrayEntry[1] as unknown[]).filter(
            (item): item is Record<string, unknown> => typeof item === 'object' && item !== null && !Array.isArray(item)
          );
          extractionNotes.push(
            `Extracted JSON array from "${arrayEntry[0]}" (${records.length} record(s)).`
          );
        } else {
          const flat = flattenObject(obj);
          const keys = Object.keys(flat);
          if (keys.length >= 2) {
            records = keys.map((k) => ({ Field: k, Value: flat[k] }));
            extractionNotes.push(`Converted JSON object (${keys.length} fields) to Key/Value table.`);
          } else {
            records = [flat];
          }
        }
      }
    } catch {
      // Try NDJSON / JSONL below
    }
  }

  // Try NDJSON / JSONL (one JSON object per line)
  if (!records) {
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length >= 2 && lines.every((l) => l.startsWith('{') && l.endsWith('}'))) {
      try {
        records = lines.map((l) => JSON.parse(l) as Record<string, unknown>);
        extractionNotes.push(`Parsed JSONL/NDJSON stream (${records.length} record(s)).`);
      } catch {
        records = null;
      }
    }
  }

  if (!records || records.length === 0) {
    return null;
  }

  const { columns, rows } = normalizeObjectRecords(records);
  if (columns.length === 0 || rows.length === 0) return null;

  const profile = profileDataset(columns, rows, warnings);
  return {
    fileName,
    sourceType,
    fileSizeBytes: fileSizeBytes ?? Buffer.byteLength(rawText, 'utf8'),
    sheetNames: [],
    columns,
    rows,
    profile,
    extractionNotes,
    needsAiStructuring: false,
    rawExtractedText: trimmed.slice(0, MAX_RAW_TEXT_CHARS),
  };
}

function tryParseKeyValueBlocks(text: string): { columns: string[]; rows: DataRow[] } | null {
  const blocks = text
    .split(/\r?\n\s*(?:---+|\*\*\*+|===+)?\s*\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length < 2) return null;

  const parsedBlocks: Array<Record<string, unknown>> = [];
  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const kvPairs: Record<string, unknown> = {};
    let kvLineCount = 0;
    for (const line of lines) {
      const m = line.match(/^([^:=\n]{1,50}):\s*(.+)$/);
      if (m) {
        kvLineCount++;
        kvPairs[m[1].trim()] = coercePrimitive(m[2]);
      }
    }
    if (kvLineCount >= 2 && kvLineCount >= Math.ceil(lines.length * 0.6)) {
      parsedBlocks.push(kvPairs);
    }
  }

  if (parsedBlocks.length < 2) return null;
  const { columns, rows } = normalizeObjectRecords(parsedBlocks);
  return columns.length >= 2 && rows.length >= 2 ? { columns, rows } : null;
}

function tryParseConsistentDelimitedTable(text: string): {
  columns: string[];
  rows: DataRow[];
  delimiter: string;
} | null {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length < 2) return null;

  const parsed = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: 'greedy',
    delimitersToGuess: ['\t', ',', ';', '|'],
  });

  const data = parsed.data;
  if (!data || data.length < 2) return null;

  const headerRow = data[0] ?? [];
  const headerCols = headerRow.length;
  if (headerCols < 2) return null;

  // Reject prose sentences that merely happen to contain commas
  const trimmedHeaders = headerRow.map((cell) => String(cell ?? '').trim());
  const avgHeaderLen =
    trimmedHeaders.reduce((acc, cell) => acc + cell.length, 0) / headerCols;
  const maxHeaderLen = Math.max(...trimmedHeaders.map((c) => c.length));
  const maxHeaderWords = Math.max(
    ...trimmedHeaders.map((c) => (c ? c.split(/\s+/).length : 0))
  );
  const hasSentencePunctuation = trimmedHeaders.some((c) => /[.!?؟]$/.test(c));

  if (avgHeaderLen > 32 || maxHeaderLen > 45 || maxHeaderWords > 5 || hasSentencePunctuation) {
    return null;
  }

  const sampleRows = data.slice(1, Math.min(data.length, 40));
  const matchingWidthCount = sampleRows.filter(
    (r) => Array.isArray(r) && r.length === headerCols
  ).length;

  const requiredRatio = sampleRows.length <= 3 ? 1 : 0.8;
  if (matchingWidthCount < Math.ceil(sampleRows.length * requiredRatio)) {
    return null;
  }

  const warnings: string[] = [];
  const { columns, rows } = rowsFromMatrix(data, warnings);
  if (columns.length < 2 || rows.length === 0) return null;

  return {
    columns,
    rows,
    delimiter: parsed.meta.delimiter || ',',
  };
}

export function parsePlainTextContent(
  rawText: string,
  fileName: string,
  sourceType: SourceType,
  fileSizeBytes?: number,
  initialNotes: string[] = []
): ParsedDatasetPayload {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('The uploaded document contains no readable text.');
  }

  const warnings: string[] = [];
  const extractionNotes: string[] = [...initialNotes];
  const sizeBytes = fileSizeBytes ?? Buffer.byteLength(trimmed, 'utf8');

  // 1. Try JSON / JSONL
  const jsonResult = parseJsonText(trimmed, fileName, sourceType, sizeBytes);
  if (jsonResult) {
    jsonResult.extractionNotes = [...extractionNotes, ...jsonResult.extractionNotes];
    return jsonResult;
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim() !== '');

  // 2. Try Markdown table
  const isMarkdownTable =
    lines.length >= 2 && lines[0].includes('|') && /^\|?[\s:-]+\|/.test(lines[1].trim());
  if (isMarkdownTable) {
    const matrix = lines
      .filter((_, idx) => idx !== 1)
      .map((line) =>
        line
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim())
      );
    const { columns, rows } = rowsFromMatrix(matrix, warnings);
    if (columns.length >= 2 && rows.length > 0) {
      extractionNotes.push('Detected Markdown tabular format.');
      return {
        fileName,
        sourceType,
        fileSizeBytes: sizeBytes,
        sheetNames: [],
        columns,
        rows,
        profile: profileDataset(columns, rows, warnings),
        extractionNotes,
        needsAiStructuring: false,
        rawExtractedText: trimmed.slice(0, MAX_RAW_TEXT_CHARS),
      };
    }
  }

  // 3. Try consistent CSV/TSV/semicolon/pipe table
  const delimited = tryParseConsistentDelimitedTable(trimmed);
  if (delimited) {
    const delimLabel = delimited.delimiter === '\t' ? 'TAB' : `"${delimited.delimiter}"`;
    extractionNotes.push(`Detected delimited tabular structure (${delimLabel}).`);
    return {
      fileName,
      sourceType,
      fileSizeBytes: sizeBytes,
      sheetNames: [],
      columns: delimited.columns,
      rows: delimited.rows,
      profile: profileDataset(delimited.columns, delimited.rows, warnings),
      extractionNotes,
      needsAiStructuring: false,
      rawExtractedText: trimmed.slice(0, MAX_RAW_TEXT_CHARS),
    };
  }

  // 4. Try multi-space aligned columns (when nearly all lines have 2+ space splits of uniform length)
  if (lines.length >= 2) {
    const splitLines = lines.map((l) => l.trim().split(/\s{2,}/));
    const firstLen = splitLines[0].length;
    if (
      firstLen >= 2 &&
      splitLines.filter((sl) => sl.length === firstLen).length >= Math.ceil(lines.length * 0.7)
    ) {
      const { columns, rows } = rowsFromMatrix(splitLines, warnings);
      if (columns.length >= 2 && rows.length > 0) {
        extractionNotes.push('Detected multi-space aligned tabular text.');
        return {
          fileName,
          sourceType,
          fileSizeBytes: sizeBytes,
          sheetNames: [],
          columns,
          rows,
          profile: profileDataset(columns, rows, warnings),
          extractionNotes,
          needsAiStructuring: false,
          rawExtractedText: trimmed.slice(0, MAX_RAW_TEXT_CHARS),
        };
      }
    }
  }

  // 5. Try repeated Key: Value blocks
  const kvBlocks = tryParseKeyValueBlocks(trimmed);
  if (kvBlocks) {
    extractionNotes.push('Detected repeated Key:Value records and structured them into columns.');
    return {
      fileName,
      sourceType,
      fileSizeBytes: sizeBytes,
      sheetNames: [],
      columns: kvBlocks.columns,
      rows: kvBlocks.rows,
      profile: profileDataset(kvBlocks.columns, kvBlocks.rows, warnings),
      extractionNotes,
      needsAiStructuring: false,
      rawExtractedText: trimmed.slice(0, MAX_RAW_TEXT_CHARS),
    };
  }

  // 6. Unstructured / ordinary text (prose, notes, logs, invoices, reports, XML, mixed content)
  extractionNotes.push(
    'Detected non-tabular / unstructured text content; flagged for automatic AI structuring into analyzable columns & rows.'
  );
  const segments = trimmed
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, MAX_ROWS_PROCESSED);
  const columns = ['Section_Number', 'Content'];
  const rows: DataRow[] = segments.map((line, idx) => ({
    Section_Number: idx + 1,
    Content: line,
  }));

  return {
    fileName,
    sourceType,
    fileSizeBytes: sizeBytes,
    sheetNames: [],
    columns,
    rows,
    profile: profileDataset(columns, rows, warnings),
    extractionNotes,
    needsAiStructuring: true,
    rawExtractedText: trimmed.slice(0, MAX_RAW_TEXT_CHARS),
  };
}

export function parseExcelBuffer(
  buffer: Buffer,
  fileName: string,
  sourceType: 'xlsx' | 'xls',
  requestedSheet?: string
): ParsedDatasetPayload {
  const warnings: string[] = [];
  const extractionNotes: string[] = [];

  const workbook = XLSX.read(buffer, {
    type: 'buffer',
    cellDates: true,
    cellNF: false,
    cellText: false,
  });

  const sheetNames = workbook.SheetNames;
  if (sheetNames.length === 0) {
    throw new Error('The Excel workbook contains no worksheets.');
  }

  const selectedSheet =
    requestedSheet && sheetNames.includes(requestedSheet) ? requestedSheet : sheetNames[0];

  extractionNotes.push(
    `Detected ${sheetNames.length} worksheet(s): ${sheetNames.join(', ')}. Active sheet: "${selectedSheet}".`
  );

  const sheet = workbook.Sheets[selectedSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: null,
  });

  const { columns, rows } = rowsFromMatrix(matrix, warnings);
  if (columns.length === 0) {
    throw new Error(`Worksheet "${selectedSheet}" appears to be empty.`);
  }

  const isSingleColProse = looksLikeSingleColumnProse(columns, rows);
  const rawExtractedText = isSingleColProse
    ? [columns[0], ...rows.map((r) => String(r[columns[0]] ?? ''))]
        .filter(Boolean)
        .join('\n')
        .slice(0, MAX_RAW_TEXT_CHARS)
    : undefined;

  const profile = profileDataset(columns, rows, warnings);
  return {
    fileName,
    sourceType,
    fileSizeBytes: buffer.length,
    sheetNames,
    selectedSheet,
    columns,
    rows,
    profile,
    extractionNotes,
    needsAiStructuring: isSingleColProse,
    rawExtractedText,
  };
}

export function parseCsvBuffer(buffer: Buffer, fileName: string): ParsedDatasetPayload {
  const warnings: string[] = [];
  const { text, notes } = detectTextEncodingAndDecode(buffer);

  const parsed = Papa.parse<string[]>(text, {
    header: false,
    skipEmptyLines: 'greedy',
    delimitersToGuess: [',', ';', '\t', '|'],
  });

  if (parsed.meta?.delimiter) {
    const delimLabel =
      parsed.meta.delimiter === '\t' ? 'TAB' : `"${parsed.meta.delimiter}"`;
    notes.push(`Auto-detected delimiter: ${delimLabel}.`);
  }

  if (parsed.errors && parsed.errors.length > 0) {
    warnings.push(
      `CSV parser flagged ${parsed.errors.length} formatting warning(s) (first at row ${parsed.errors[0].row ?? 'unknown'}: ${parsed.errors[0].message}).`
    );
  }

  const { columns, rows } = rowsFromMatrix(parsed.data as unknown[][], warnings);
  if (columns.length === 0) {
    throw new Error('CSV file contains no readable headers or records.');
  }

  const isSingleColProse = looksLikeSingleColumnProse(columns, rows);
  const profile = profileDataset(columns, rows, warnings);
  return {
    fileName,
    sourceType: 'csv',
    fileSizeBytes: buffer.length,
    sheetNames: [],
    columns,
    rows,
    profile,
    extractionNotes: notes,
    needsAiStructuring: isSingleColProse,
    rawExtractedText: text.trim().slice(0, MAX_RAW_TEXT_CHARS),
  };
}

export function parseJsonBuffer(buffer: Buffer, fileName: string): ParsedDatasetPayload {
  const { text, notes } = detectTextEncodingAndDecode(buffer);
  const parsed = parseJsonText(text, fileName, 'json', buffer.length);
  if (parsed) {
    parsed.extractionNotes = [...notes, ...parsed.extractionNotes];
    return parsed;
  }
  return parsePlainTextContent(text, fileName, 'json', buffer.length, notes);
}

export function parseTextBuffer(buffer: Buffer, fileName: string): ParsedDatasetPayload {
  const { text, notes } = detectTextEncodingAndDecode(buffer);
  return parsePlainTextContent(text, fileName, 'text', buffer.length, notes);
}

export async function parseDocxBuffer(buffer: Buffer, fileName: string): Promise<ParsedDatasetPayload> {
  const result = await mammoth.extractRawText({ buffer });
  const text = (result.value || '').trim();
  if (!text) {
    throw new Error('The Word (.docx) document contains no readable text.');
  }
  const notes = ['Extracted text from Word (.docx) document.'];
  return parsePlainTextContent(text, fileName, 'docx', buffer.length, notes);
}

interface PdfTextItem {
  str: string;
  x: number;
  y: number;
}

export async function parsePdfBuffer(
  buffer: Buffer,
  fileName: string
): Promise<ParsedDatasetPayload> {
  const warnings: string[] = [];
  const extractionNotes: string[] = [];

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableFontFace: true,
  });

  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;
  extractionNotes.push(`PDF loaded (${numPages} page${numPages === 1 ? '' : 's'}).`);

  const allLines: PdfTextItem[][] = [];
  let totalChars = 0;

  for (let p = 1; p <= numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();
    const items: PdfTextItem[] = [];

    for (const item of content.items) {
      if ('str' in item && item.str.trim() !== '') {
        const transform = (item as { transform?: number[] }).transform;
        const x = transform ? transform[4] : 0;
        const y = transform ? transform[5] : 0;
        items.push({ str: item.str.trim(), x, y });
        totalChars += item.str.trim().length;
      }
    }

    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const pageLines: PdfTextItem[][] = [];
    for (const item of items) {
      const lastLine = pageLines[pageLines.length - 1];
      if (lastLine && Math.abs(lastLine[0].y - item.y) <= 4.5) {
        lastLine.push(item);
      } else {
        pageLines.push([item]);
      }
    }
    for (const line of pageLines) {
      line.sort((a, b) => a.x - b.x);
      allLines.push(line);
    }
  }

  const avgCharsPerPage = totalChars / Math.max(1, numPages);
  const isScannedPdf = avgCharsPerPage < 30;

  if (isScannedPdf) {
    warnings.push(
      'This PDF appears to be a scanned or image-only document with minimal selectable text. Use OCR Extraction (Gemini Vision) or upload a digital file for full precision.'
    );
    return {
      fileName,
      sourceType: 'pdf',
      fileSizeBytes: buffer.length,
      sheetNames: [],
      columns: ['Page', 'Status', 'Notice'],
      rows: [
        {
          Page: 1,
          Status: 'Scanned PDF Detected',
          Notice:
            'No embedded text layer found. Click "Run AI OCR Extraction" to extract structured records from scanned pages.',
        },
      ],
      profile: profileDataset(
        ['Page', 'Status', 'Notice'],
        [
          {
            Page: 1,
            Status: 'Scanned PDF Detected',
            Notice:
              'No embedded text layer found. Click "Run AI OCR Extraction" to extract structured records from scanned pages.',
          },
        ],
        warnings
      ),
      extractionNotes,
      isScannedPdf: true,
      needsAiStructuring: false,
    };
  }

  const multiCellLines = allLines.filter((l) => l.length >= 2);
  let columns: string[] = [];
  let rows: DataRow[] = [];

  if (multiCellLines.length >= 2) {
    const colCounts = new Map<number, number>();
    for (const l of multiCellLines) {
      colCounts.set(l.length, (colCounts.get(l.length) ?? 0) + 1);
    }
    const dominantColCount = Array.from(colCounts.entries()).sort((a, b) => b[1] - a[1])[0][0];
    const candidateRows = multiCellLines
      .filter((l) => l.length === dominantColCount)
      .map((l) => l.map((item) => item.str));

    if (candidateRows.length >= 2 && dominantColCount >= 2) {
      const matrixResult = rowsFromMatrix(candidateRows, warnings);
      columns = matrixResult.columns;
      rows = matrixResult.rows;
      extractionNotes.push(
        `Reconstructed structured PDF table (${columns.length} columns, ${rows.length} rows).`
      );
    }
  }

  const fullPdfText = allLines
    .map((line) => line.map((i) => i.str).join(' '))
    .join('\n')
    .slice(0, MAX_RAW_TEXT_CHARS);

  let needsAiStructuring = false;
  if (rows.length === 0) {
    needsAiStructuring = true;
    extractionNotes.push(
      'No uniform coordinate table detected in PDF; extracted text ready for automatic AI structuring.'
    );
    columns = ['Line_Number', 'Extracted_Text'];
    rows = allLines.slice(0, MAX_ROWS_PROCESSED).map((line, idx) => ({
      Line_Number: idx + 1,
      Extracted_Text: line.map((i) => i.str).join(' '),
    }));
  }

  const profile = profileDataset(columns, rows, warnings);
  return {
    fileName,
    sourceType: 'pdf',
    fileSizeBytes: buffer.length,
    sheetNames: [],
    columns,
    rows,
    profile,
    extractionNotes,
    isScannedPdf: false,
    needsAiStructuring,
    rawExtractedText: fullPdfText,
  };
}

export function parsePastedText(rawText: string, datasetName = 'Pasted Dataset'): ParsedDatasetPayload {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Pasted content is empty.');
  }
  return parsePlainTextContent(trimmed, datasetName, 'paste');
}
