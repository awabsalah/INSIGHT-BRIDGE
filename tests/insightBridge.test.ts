import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import {
  parseCsvBuffer,
  parseExcelBuffer,
  parseJsonText,
  parsePastedText,
  parsePdfBuffer,
  parsePlainTextContent,
} from '../server/services/fileParser';
import { buildExcelWorkbookBuffer } from '../server/services/excelExport';
import { requireFirebaseAuth } from '../server/middleware/auth';
import {
  executeEngineQuery,
  runDeterministicAnalysis,
} from '../src/shared/analyticalEngine';
import { profileDataset } from '../src/shared/profiler';
import { isRtlLanguage, TRANSLATIONS } from '../src/i18n/translations';
import { computeChartRenderData } from '../src/components/ChartRenderer';
import { serializeCoverPageForFirestore } from '../src/services/firestoreService';

describe('File Ingestion & Parsing', () => {
  it('parses multi-sheet Excel (.xlsx) workbooks and allows sheet selection', () => {
    const wb = XLSX.utils.book_new();
    const s1 = XLSX.utils.json_to_sheet([
      { ID: 'A1', Score: 88 },
      { ID: 'A2', Score: 92 },
    ]);
    const s2 = XLSX.utils.json_to_sheet([
      { Department: 'Engineering', Headcount: 14 },
      { Department: 'Operations', Headcount: 9 },
    ]);
    XLSX.utils.book_append_sheet(wb, s1, 'Scores');
    XLSX.utils.book_append_sheet(wb, s2, 'Teams');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    const first = parseExcelBuffer(buf, 'multi.xlsx', 'xlsx');
    expect(first.sheetNames).toEqual(['Scores', 'Teams']);
    expect(first.selectedSheet).toBe('Scores');
    expect(first.rows.length).toBe(2);

    const second = parseExcelBuffer(buf, 'multi.xlsx', 'xlsx', 'Teams');
    expect(second.selectedSheet).toBe('Teams');
    expect(second.columns).toEqual(['Department', 'Headcount']);
    expect(second.rows[0].Department).toBe('Engineering');
  });

  it('detects semicolon CSV delimiters and UTF-8 BOM without dropping missing cells', () => {
    const csv = '\uFEFFName;Region;Units\nAlice;North;10\nBob;;20\n';
    const parsed = parseCsvBuffer(Buffer.from(csv, 'utf8'), 'sales.csv');
    expect(parsed.columns).toEqual(['Name', 'Region', 'Units']);
    expect(parsed.rows.length).toBe(2);
    expect(parsed.rows[1].Region).toBeNull();
    expect(parsed.extractionNotes.some((n) => n.includes('UTF-8 BOM'))).toBe(true);
    expect(parsed.extractionNotes.some((n) => n.includes('";"'))).toBe(true);
  });

  it('parses copy-and-pasted TSV and Markdown tabular text', () => {
    const md = '| Item | Qty |\n| --- | --- |\n| Widget | 5 |\n| Gadget | 12 |';
    const parsed = parsePastedText(md, 'Markdown Table');
    expect(parsed.columns).toEqual(['Item', 'Qty']);
    expect(parsed.rows.length).toBe(2);
  });

  it('extracts text and tabular lines from PDF documents', async () => {
    const doc = new jsPDF();
    doc.text('Region    Revenue', 20, 20);
    doc.text('North     4500', 20, 35);
    doc.text('South     6200', 20, 50);
    const pdfBuf = Buffer.from(doc.output('arraybuffer'));

    const parsed = await parsePdfBuffer(pdfBuf, 'summary.pdf');
    expect(parsed.sourceType).toBe('pdf');
    expect(parsed.isScannedPdf).toBe(false);
    expect(parsed.rows.length).toBeGreaterThanOrEqual(2);
  });

  it('flattens JSON arrays and objects into structured rows and columns', () => {
    const json = JSON.stringify({
      records: [
        { orderId: 'ORD-1', customer: { city: 'Cairo' }, total: 450 },
        { orderId: 'ORD-2', customer: { city: 'Riyadh' }, total: 820 },
      ],
    });
    const parsed = parseJsonText(json, 'orders.json', 'json');
    expect(parsed).not.toBeNull();
    expect(parsed!.needsAiStructuring).toBe(false);
    expect(parsed!.columns).toEqual(['orderId', 'customer_city', 'total']);
    expect(parsed!.rows[0].customer_city).toBe('Cairo');
    expect(parsed!.rows[1].total).toBe(820);
  });

  it('structures repeated Key:Value blocks deterministically into columns', () => {
    const text = [
      'Employee: Tariq',
      'Department: Finance',
      'Salary: 5400',
      '',
      'Employee: Nadia',
      'Department: Operations',
      'Salary: 6100',
    ].join('\n');

    const parsed = parsePlainTextContent(text, 'staff.txt', 'text');
    expect(parsed.needsAiStructuring).toBe(false);
    expect(parsed.columns).toEqual(['Employee', 'Department', 'Salary']);
    expect(parsed.rows.length).toBe(2);
    expect(parsed.rows[0].Salary).toBe(5400);
  });

  it('flags unstructured prose (even with commas) for automatic AI structuring', () => {
    const prose = [
      'During the first quarter, regional demand increased steadily across Cairo, Alexandria, and Giza.',
      'However, shipping delays impacted electronics orders, while apparel revenue remained stable throughout March.',
    ].join('\n');

    const parsed = parsePlainTextContent(prose, 'notes.txt', 'text');
    expect(parsed.needsAiStructuring).toBe(true);
    expect(parsed.rawExtractedText).toContain('Cairo');
    expect(parsed.rows.length).toBe(2);
  });
});

describe('Dataset Profiling & Quality Detection', () => {
  it('detects missing values, duplicate rows, candidate keys, and outliers', () => {
    const cols = ['RecordID', 'Category', 'Measurement'];
    const rows = [
      { RecordID: 'R1', Category: 'Alpha', Measurement: 10 },
      { RecordID: 'R2', Category: 'Alpha', Measurement: 11 },
      { RecordID: 'R3', Category: 'Beta', Measurement: 12 },
      { RecordID: 'R4', Category: 'Beta', Measurement: 10 },
      { RecordID: 'R5', Category: 'Beta', Measurement: 11 },
      { RecordID: 'R6', Category: 'Alpha', Measurement: 9 },
      { RecordID: 'R7', Category: 'Alpha', Measurement: 500 }, // outlier
      { RecordID: 'R8', Category: null, Measurement: 10 }, // missing
      { RecordID: 'R1', Category: 'Alpha', Measurement: 10 }, // duplicate
    ];

    const prof = profileDataset(cols, rows);
    expect(prof.rowCount).toBe(9);
    expect(prof.duplicateRowCount).toBe(1);
    expect(prof.missingCellCount).toBe(1);
    expect(prof.issues.some((i) => i.issueType === 'outliers')).toBe(true);
    expect(prof.issues.some((i) => i.issueType === 'missing_values')).toBe(true);
    expect(prof.issues.some((i) => i.issueType === 'duplicate_records')).toBe(true);
  });
});

describe('Deterministic Analytical Engine', () => {
  it('calculates exact descriptive statistics, correlations, anomalies, and domain-adaptive metrics', () => {
    const cols = ['Date', 'Team', 'Temperature', 'Efficiency'];
    const rows = [
      { Date: '2026-01-01', Team: 'Lab A', Temperature: 20, Efficiency: 40 },
      { Date: '2026-02-01', Team: 'Lab A', Temperature: 22, Efficiency: 44 },
      { Date: '2026-03-01', Team: 'Lab B', Temperature: 24, Efficiency: 48 },
      { Date: '2026-04-01', Team: 'Lab B', Temperature: 26, Efficiency: 52 },
      { Date: '2026-05-01', Team: 'Lab A', Temperature: 28, Efficiency: 56 },
      { Date: '2026-06-01', Team: 'Lab B', Temperature: 30, Efficiency: 60 },
      { Date: '2026-07-01', Team: 'Lab A', Temperature: 32, Efficiency: 64 },
    ];

    const prof = profileDataset(cols, rows);
    const analysis = runDeterministicAnalysis(prof.columns, rows);

    // Non-financial dataset should NOT trigger financialIndicators
    expect(analysis.financialIndicators.detected).toBe(false);

    const tempStats = analysis.numericStats.find((s) => s.column === 'Temperature')!;
    expect(tempStats.mean).toBe(26);
    expect(tempStats.median).toBe(26);
    expect(tempStats.min).toBe(20);
    expect(tempStats.max).toBe(32);

    // Perfect linear correlation
    expect(analysis.correlations[0].pearsonR).toBe(1);
    expect(analysis.correlations[0].strength).toBe('strong');

    // Forecast eligible (>= 6 periods)
    expect(analysis.forecast.eligible).toBe(true);
    expect(analysis.forecast.rSquared).toBe(1);
    expect(analysis.forecast.forecastPoints?.[0].predicted).toBeCloseTo(34, 1);
  });

  it('refuses forecasting when fewer than 6 historical periods exist', () => {
    const cols = ['Date', 'Revenue'];
    const rows = [
      { Date: '2026-01-01', Revenue: 1000 },
      { Date: '2026-02-01', Revenue: 1200 },
      { Date: '2026-03-01', Revenue: 1500 },
    ];
    const prof = profileDataset(cols, rows);
    const analysis = runDeterministicAnalysis(prof.columns, rows);

    expect(analysis.financialIndicators.detected).toBe(true);
    expect(analysis.financialIndicators.totalRevenue).toBe(3700);
    expect(analysis.forecast.eligible).toBe(false);
    expect(analysis.forecast.reason).toContain('at least 6');
  });

  it('executes interactive chat tool queries deterministically', () => {
    const rows = [
      { Region: 'East', Sales: 100 },
      { Region: 'East', Sales: 200 },
      { Region: 'West', Sales: 300 },
    ];
    const agg = executeEngineQuery('group_aggregation', { groupColumn: 'Region', metricColumn: 'Sales' }, rows) as any;
    expect(agg.groups.find((g: any) => g.groupValue === 'East').sum).toBe(300);
    expect(agg.groups.find((g: any) => g.groupValue === 'West').mean).toBe(300);
  });
});

describe('Excel Export & Formula Injection Defense', () => {
  it('builds a 6-sheet .xlsx workbook and neutralizes dangerous formula prefixes', async () => {
    const buf = await buildExcelWorkbookBuffer({
      originalColumns: ['Note', 'Amount'],
      originalRows: [{ Note: '=CMD("evil")', Amount: 42 }],
      cleanedColumns: ['Note', 'Amount'],
      cleanedRows: [{ Note: '=CMD("evil")', Amount: 42 }],
    });
    const wb = XLSX.read(buf, { type: 'buffer' });
    expect(wb.SheetNames).toEqual([
      'Executive Report',
      'KPIs & Metrics',
      'Comparisons',
      'Supporting Calculations',
      'Cleaned Data',
      'Original Data',
    ]);
    const sheetRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Cleaned Data']);
    expect(sheetRows[0].Note).toBe("'=CMD(\"evil\")");
    expect(sheetRows[0].Amount).toBe(42);
  });
});

describe('Multilingual & RTL Configuration', () => {
  it('provides complete translations for English, Arabic, Hindi, and Urdu with proper RTL flags', () => {
    expect(isRtlLanguage('ar')).toBe(true);
    expect(isRtlLanguage('ur')).toBe(true);
    expect(isRtlLanguage('en')).toBe(false);
    expect(isRtlLanguage('hi')).toBe(false);

    for (const lang of ['en', 'ar', 'hi', 'ur'] as const) {
      expect(TRANSLATIONS[lang].nav.dashboard.length).toBeGreaterThan(0);
      expect(TRANSLATIONS[lang].nav.decisions.length).toBeGreaterThan(0);
      expect(TRANSLATIONS[lang].reports.generateReports.length).toBeGreaterThan(0);
      expect(TRANSLATIONS[lang].reports.coverPageToggle.length).toBeGreaterThan(0);
      expect(TRANSLATIONS[lang].common.bgWorkingUpload.length).toBeGreaterThan(0);
      expect(TRANSLATIONS[lang].common.bgWorkingReport.length).toBeGreaterThan(0);
    }
  });
});

describe('Saved Chart Validation, Cover Page, & GitHub Pages Safety', () => {
  it('validates chart renderability and prevents empty frames on mismatched datasets', () => {
    const sampleRows = [
      { Region: 'North', Revenue: 1200 },
      { Region: 'South', Revenue: 800 },
    ];
    const validBar = computeChartRenderData(
      {
        title: 'Revenue by Region',
        chartType: 'bar',
        xColumn: 'Region',
        yColumn: 'Revenue',
        aggregation: 'sum',
      },
      sampleRows,
      ['Region', 'Revenue']
    );
    expect(validBar.hasData).toBe(true);
    expect(validBar.chartRows.length).toBe(2);

    const mismatched = computeChartRenderData(
      {
        title: 'Other Dataset Chart',
        chartType: 'bar',
        xColumn: 'MissingColumn',
        yColumn: 'Revenue',
        aggregation: 'sum',
      },
      sampleRows,
      ['Region', 'Revenue']
    );
    expect(mismatched.hasData).toBe(false);

    const zeroPie = computeChartRenderData(
      {
        title: 'Empty Pie',
        chartType: 'pie',
        xColumn: 'Region',
        yColumn: 'Revenue',
        aggregation: 'sum',
      },
      [{ Region: 'North', Revenue: 0 }],
      ['Region', 'Revenue']
    );
    expect(zeroPie.hasData).toBe(false);
  });

  it('sanitizes optional ReportCoverPage fields cleanly for Firestore persistence', () => {
    expect(serializeCoverPageForFirestore(undefined)).toBeUndefined();

    const disabled = serializeCoverPageForFirestore({ enabled: false, authorName: 'Ali' });
    expect(disabled?.enabled).toBe(false);
    expect(disabled?.authorName).toBe('Ali');

    const enabled = serializeCoverPageForFirestore({
      enabled: true,
      title: 'Q4 Executive Review',
      authorName: 'Awab',
      organization: '',
      dateText: '2026-12-09',
      notes: 'x'.repeat(900),
    });
    expect(enabled?.enabled).toBe(true);
    expect(enabled?.title).toBe('Q4 Executive Review');
    expect(enabled?.authorName).toBe('Awab');
    expect(enabled?.organization).toBe('');
    expect(enabled?.dateText).toBe('2026-12-09');
    expect(enabled?.notes?.length).toBe(800);
  });

  it('configures relative build assets and HashRouter for GitHub Pages subpath hosting', () => {
    const viteCfg = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    const appTsx = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    expect(viteCfg).toContain("'./'");
    expect(appTsx).toContain('HashRouter');
    expect(appTsx).not.toContain('BrowserRouter');
  });
});

describe('Security Controls & Firestore Rules Integrity', () => {
  it('rejects API requests missing Firebase Bearer token with 401', async () => {
    let statusCode = 0;
    let body: any = null;
    const req = { headers: {} } as any;
    const res = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(payload: unknown) {
        body = payload;
      },
    } as any;
    let nextCalled = false;
    await requireFirebaseAuth(req, res, () => {
      nextCalled = true;
    });

    expect(nextCalled).toBe(false);
    expect(statusCode).toBe(401);
    expect(body.error).toContain('Authentication required');
  });

  it('enforces default-deny, email_verified, and owner-scoped rules across all blueprint collections', () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    expect(rules).toContain('allow read, write: if false;');
    expect(rules).toContain('request.auth.token.email_verified == true');
    expect(rules).toContain('resource.data.ownerId == request.auth.uid');

    const blueprint = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
    ) as { firestore: Record<string, unknown> };
    for (const collectionPath of Object.keys(blueprint.firestore)) {
      const rootSegment = collectionPath.split('/')[1];
      expect(rules).toContain(`match /${rootSegment}/`);
    }
  });
});
