import ExcelJS from 'exceljs';
import type {
  DataRow,
  DeterministicAnalysisResult,
  ReportRecord,
} from '../../src/shared/types';

/**
 * Prevents spreadsheet formula injection (CSV/Excel DDE injection) on untrusted text cells.
 */
function safeSpreadsheetValue(val: unknown): string | number | boolean | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  const s = String(val);
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

const PALETTE = {
  navy: 'FF0F172A',
  cobalt: 'FF1E3A8A',
  blueAccent: 'FF2563EB',
  indigo: 'FF4338CA',
  emerald: 'FF059669',
  emeraldBg: 'FFECFDF5',
  rose: 'FFBE123C',
  roseBg: 'FFFFF1F2',
  amberBg: 'FFFFFBEB',
  skyBg: 'FFF0F9FF',
  zebraBg: 'FFF8FAFC',
  white: 'FFFFFFFF',
  border: 'FFCBD5E1',
  textDark: 'FF0F172A',
  textMuted: 'FF475569',
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: PALETTE.border } },
  bottom: { style: 'thin', color: { argb: PALETTE.border } },
  left: { style: 'thin', color: { argb: PALETTE.border } },
  right: { style: 'thin', color: { argb: PALETTE.border } },
};

function styleHeaderRow(row: ExcelJS.Row, bgArgb: string = PALETTE.cobalt) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: bgArgb },
    };
    cell.font = {
      bold: true,
      size: 10,
      color: { argb: PALETTE.white },
      name: 'Calibri',
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'left',
      wrapText: true,
    };
    cell.border = THIN_BORDER;
  });
}

function styleDataRow(
  row: ExcelJS.Row,
  isZebra: boolean,
  tintArgb?: string,
  textArgb: string = PALETTE.textDark
) {
  const fillArgb = tintArgb || (isZebra ? PALETTE.zebraBg : PALETTE.white);
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: fillArgb },
    };
    cell.font = {
      size: 10,
      color: { argb: textArgb },
      name: 'Calibri',
    };
    cell.alignment = {
      vertical: 'top',
      wrapText: true,
    };
    cell.border = THIN_BORDER;
    if (typeof cell.value === 'number' && !Number.isInteger(cell.value)) {
      cell.numFmt = '#,##0.00';
    }
  });
}

function autoFitColumns(ws: ExcelJS.Worksheet, minW = 12, maxW = 48) {
  ws.columns?.forEach((col) => {
    if (!col || typeof col.eachCell !== 'function') return;
    let longest = minW;
    col.eachCell({ includeEmpty: false }, (cell) => {
      const val = cell.value;
      const str =
        val === null || val === undefined
          ? ''
          : typeof val === 'object' && 'richText' in val
          ? ''
          : String(val);
      const firstLineLen = str.split(/\r?\n/).reduce((m, line) => Math.max(m, line.length), 0);
      if (firstLineLen + 3 > longest) {
        longest = firstLineLen + 3;
      }
    });
    col.width = Math.min(maxW, Math.max(minW, longest));
  });
}

function getSectionTint(type: string): { headerBg: string; cardBg: string } {
  switch (type) {
    case 'risks':
      return { headerBg: PALETTE.rose, cardBg: PALETTE.roseBg };
    case 'opportunities':
      return { headerBg: PALETTE.emerald, cardBg: PALETTE.emeraldBg };
    case 'kpis':
    case 'comparisons':
      return { headerBg: PALETTE.indigo, cardBg: PALETTE.skyBg };
    case 'recommendations':
      return { headerBg: 'FF0D9488', cardBg: 'FFF0FDFA' };
    default:
      return { headerBg: PALETTE.cobalt, cardBg: PALETTE.zebraBg };
  }
}

export async function buildExcelWorkbookBuffer(params: {
  report?: ReportRecord;
  originalColumns: string[];
  originalRows: DataRow[];
  cleanedColumns: string[];
  cleanedRows: DataRow[];
  analysis?: DeterministicAnalysisResult;
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'INSIGHT BRIDGE';
  wb.created = new Date();
  wb.modified = new Date();

  const isRtl = params.report?.language === 'ar' || params.report?.language === 'ur';

  // 1. Executive Report Sheet (primary formatted report deliverable)
  const wsReport = wb.addWorksheet('Executive Report', {
    views: [{ rightToLeft: isRtl }],
    properties: { tabColor: { argb: PALETTE.blueAccent } },
  });

  // Navy Title Banner
  wsReport.mergeCells('A1:E1');
  const titleCell = wsReport.getCell('A1');
  titleCell.value = `INSIGHT BRIDGE — ${safeSpreadsheetValue(params.report?.title ?? 'Analytical Report')}`;
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.navy } };
  titleCell.font = { bold: true, size: 15, color: { argb: PALETTE.white }, name: 'Calibri' };
  titleCell.alignment = { vertical: 'middle', horizontal: isRtl ? 'right' : 'left', indent: 1 };
  wsReport.getRow(1).height = 34;

  // Metadata Strip
  const metaRow = wsReport.addRow([
    'Audience',
    safeSpreadsheetValue((params.report?.audienceType ?? 'General').replace(/_/g, ' ')),
    'Period',
    safeSpreadsheetValue(params.report?.reportingPeriod ?? 'Snapshot'),
    `Language: ${(params.report?.language ?? 'en').toUpperCase()} | Detail: ${params.report?.detailLevel ?? 'standard'}`,
  ]);
  metaRow.height = 22;
  metaRow.eachCell((c, colIdx) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.skyBg } };
    c.font = {
      bold: colIdx === 1 || colIdx === 3,
      size: 10,
      color: { argb: PALETTE.cobalt },
      name: 'Calibri',
    };
    c.border = THIN_BORDER;
    c.alignment = { vertical: 'middle', horizontal: isRtl ? 'right' : 'left' };
  });

  wsReport.addRow([]);

  for (const [idx, sec] of (params.report?.sections ?? []).entries()) {
    const { headerBg, cardBg } = getSectionTint(sec.type);
    const secHeaderRow = wsReport.addRow([
      `${String(idx + 1).padStart(2, '0')} · ${safeSpreadsheetValue(sec.heading)}`,
    ]);
    const rNum = secHeaderRow.number;
    wsReport.mergeCells(rNum, 1, rNum, 5);
    const hCell = wsReport.getCell(rNum, 1);
    hCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerBg } };
    hCell.font = { bold: true, size: 11, color: { argb: PALETTE.white }, name: 'Calibri' };
    hCell.alignment = { vertical: 'middle', horizontal: isRtl ? 'right' : 'left', indent: 1 };
    secHeaderRow.height = 24;

    if (sec.body && sec.body.trim()) {
      const bodyRow = wsReport.addRow([safeSpreadsheetValue(sec.body)]);
      const bNum = bodyRow.number;
      wsReport.mergeCells(bNum, 1, bNum, 5);
      const bCell = wsReport.getCell(bNum, 1);
      bCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cardBg } };
      bCell.font = { size: 10, color: { argb: PALETTE.textDark }, name: 'Calibri' };
      bCell.alignment = { vertical: 'top', horizontal: isRtl ? 'right' : 'left', wrapText: true };
      bCell.border = THIN_BORDER;
      const estLines = Math.max(2, Math.ceil(sec.body.length / 95) + (sec.body.match(/\n/g)?.length ?? 0));
      bodyRow.height = Math.min(220, estLines * 15 + 10);
    }

    if (sec.tableHeaders?.length && sec.tableRows?.length) {
      const tblHead = wsReport.addRow(sec.tableHeaders.map((h) => safeSpreadsheetValue(h)));
      styleHeaderRow(tblHead, PALETTE.navy);
      sec.tableRows.forEach((tr, rIdx) => {
        const cells = Array.isArray(tr) ? tr : [];
        const dataRow = wsReport.addRow(cells.map((td) => safeSpreadsheetValue(td)));
        styleDataRow(dataRow, rIdx % 2 === 1);
      });
    }

    wsReport.addRow([]);
  }

  wsReport.columns = [
    { width: 28 },
    { width: 24 },
    { width: 22 },
    { width: 22 },
    { width: 32 },
  ];

  // 2. KPIs Sheet
  const wsKpis = wb.addWorksheet('KPIs & Metrics', {
    views: [{ state: 'frozen', ySplit: 1 }],
    properties: { tabColor: { argb: PALETTE.indigo } },
  });
  const kpiHead = wsKpis.addRow([
    'Column',
    'Count',
    'Missing',
    'Sum',
    'Mean',
    'Median',
    'Mode',
    'Min',
    'Max',
    'Range',
    'Std Dev',
    'Variance',
    'P10',
    'Q25',
    'Q75',
    'P90',
  ]);
  styleHeaderRow(kpiHead, PALETTE.indigo);
  (params.analysis?.numericStats ?? []).forEach((s, idx) => {
    const r = wsKpis.addRow([
      safeSpreadsheetValue(s.column),
      s.count,
      s.missingCount,
      s.sum,
      s.mean,
      s.median,
      s.mode,
      s.min,
      s.max,
      s.range,
      s.standardDeviation,
      s.sampleVariance,
      s.p10,
      s.q25,
      s.q75,
      s.p90,
    ]);
    styleDataRow(r, idx % 2 === 1);
  });

  if (params.analysis?.financialIndicators?.detected) {
    const f = params.analysis.financialIndicators;
    wsKpis.addRow([]);
    const finHead = wsKpis.addRow(['Financial Indicator', 'Value']);
    styleHeaderRow(finHead, PALETTE.emerald);
    const finEntries: Array<[string, number | undefined]> = [
      ['Total Revenue', f.totalRevenue],
      ['Total Expenses', f.totalExpenses],
      ['Net Profit', f.netProfit],
      ['Profit Margin %', f.profitMarginPct],
      ['Budget Variance', f.budgetVariance],
    ];
    finEntries
      .filter(([, v]) => v !== undefined)
      .forEach(([label, val], idx) => {
        const r = wsKpis.addRow([label, val as number]);
        styleDataRow(r, idx % 2 === 1, PALETTE.emeraldBg);
      });
  }
  autoFitColumns(wsKpis);

  // 3. Comparisons Sheet
  const wsComp = wb.addWorksheet('Comparisons', {
    views: [{ state: 'frozen', ySplit: 1 }],
    properties: { tabColor: { argb: 'FF6D28D9' } },
  });
  const compHead = wsComp.addRow([
    'Type',
    'Dimension / Period',
    'Metric',
    'Count',
    'Sum',
    'Mean',
    'Share % / Change %',
  ]);
  styleHeaderRow(compHead, 'FF6D28D9');
  let compIdx = 0;
  for (const grp of params.analysis?.groupAggregations ?? []) {
    for (const g of grp.groups) {
      const r = wsComp.addRow([
        `Group (${grp.groupColumn})`,
        safeSpreadsheetValue(g.groupValue),
        safeSpreadsheetValue(grp.metricColumn),
        g.count,
        g.sum,
        g.mean,
        g.sharePercent,
      ]);
      styleDataRow(r, compIdx++ % 2 === 1);
    }
  }
  for (const pc of params.analysis?.periodComparisons ?? []) {
    for (const p of pc.periods) {
      const r = wsComp.addRow([
        `Period (${pc.dateColumn})`,
        p.period,
        safeSpreadsheetValue(pc.metricColumn),
        p.count,
        p.sum,
        p.mean,
        p.changePct,
      ]);
      styleDataRow(r, compIdx++ % 2 === 1);
    }
  }
  autoFitColumns(wsComp);

  // 4. Supporting Calculations Sheet
  const wsCalc = wb.addWorksheet('Supporting Calculations', {
    properties: { tabColor: { argb: 'FF0284C7' } },
  });
  const corrBanner = wsCalc.addRow(['Correlations']);
  styleHeaderRow(corrBanner, PALETTE.navy);
  const corrHead = wsCalc.addRow(['Column A', 'Column B', 'Pearson r', 'Strength', 'Direction', 'Sample Size']);
  styleHeaderRow(corrHead, PALETTE.cobalt);
  (params.analysis?.correlations ?? []).forEach((c, idx) => {
    const r = wsCalc.addRow([
      safeSpreadsheetValue(c.columnA),
      safeSpreadsheetValue(c.columnB),
      c.pearsonR,
      c.strength,
      c.direction,
      c.sampleSize,
    ]);
    styleDataRow(r, idx % 2 === 1);
  });

  wsCalc.addRow([]);
  const anomBanner = wsCalc.addRow(['Anomalies Detected']);
  styleHeaderRow(anomBanner, PALETTE.rose);
  const anomHead = wsCalc.addRow(['Row Index', 'Column', 'Observed Value', 'Method', 'Z-Score', 'Expected Range']);
  styleHeaderRow(anomHead, PALETTE.navy);
  (params.analysis?.anomalies ?? []).forEach((a, idx) => {
    const r = wsCalc.addRow([
      a.rowIndex,
      safeSpreadsheetValue(a.column),
      a.value,
      a.method,
      a.zScore,
      a.expectedRange,
    ]);
    styleDataRow(r, idx % 2 === 1, PALETTE.roseBg, PALETTE.rose);
  });

  if (params.analysis?.forecast) {
    wsCalc.addRow([]);
    const fHead = wsCalc.addRow([
      'Forecast Summary',
      params.analysis.forecast.eligible ? 'Eligible' : 'Not Eligible',
      params.analysis.forecast.reason,
    ]);
    styleHeaderRow(fHead, PALETTE.emerald);
    if (params.analysis.forecast.eligible && params.analysis.forecast.forecastPoints) {
      const fpHead = wsCalc.addRow(['Period', 'Predicted', 'Lower 95%', 'Upper 95%']);
      styleHeaderRow(fpHead, PALETTE.cobalt);
      params.analysis.forecast.forecastPoints.forEach((fp, idx) => {
        const r = wsCalc.addRow([fp.periodLabel, fp.predicted, fp.lowerBound, fp.upperBound]);
        styleDataRow(r, idx % 2 === 1);
      });
    }
  }
  autoFitColumns(wsCalc);

  // 5. Cleaned Data Sheet
  const wsClean = wb.addWorksheet('Cleaned Data', {
    views: [{ state: 'frozen', ySplit: 1 }],
    properties: { tabColor: { argb: PALETTE.emerald } },
  });
  const cleanCols = params.cleanedColumns.length ? params.cleanedColumns : ['No Cleaned Data'];
  styleHeaderRow(wsClean.addRow(cleanCols.map((c) => safeSpreadsheetValue(c))), PALETTE.emerald);
  params.cleanedRows.forEach((row, idx) => {
    const r = wsClean.addRow(cleanCols.map((c) => safeSpreadsheetValue(row[c])));
    styleDataRow(r, idx % 2 === 1);
  });
  autoFitColumns(wsClean);

  // 6. Original Data Sheet
  const wsOrig = wb.addWorksheet('Original Data', {
    views: [{ state: 'frozen', ySplit: 1 }],
    properties: { tabColor: { argb: PALETTE.textMuted } },
  });
  const origCols = params.originalColumns.length ? params.originalColumns : ['No Original Data'];
  styleHeaderRow(wsOrig.addRow(origCols.map((c) => safeSpreadsheetValue(c))), PALETTE.navy);
  params.originalRows.forEach((row, idx) => {
    const r = wsOrig.addRow(origCols.map((c) => safeSpreadsheetValue(row[c])));
    styleDataRow(r, idx % 2 === 1);
  });
  autoFitColumns(wsOrig);

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
