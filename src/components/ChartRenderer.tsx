import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeDescriptiveStats } from '../shared/analyticalEngine';
import { isNullishOrEmpty, parseNumericValue } from '../shared/profiler';
import type { AggregationType, ChartType, DataRow } from '../shared/types';

export const CHART_COLORS = [
  '#2563eb',
  '#0d9488',
  '#d97706',
  '#dc2626',
  '#4f46e5',
  '#059669',
  '#7c3aed',
  '#0284c7',
];

export const ROW_INDEX_KEY = '__ROW_INDEX__';

export interface ChartSpecInput {
  title: string;
  chartType: ChartType;
  xColumn: string;
  yColumn?: string;
  aggregation: AggregationType;
  orientation?: 'columns' | 'rows';
  xColumns?: string[];
  yColumns?: string[];
  rowLabelColumn?: string;
  selectedRowIndices?: number[];
  filterColumn?: string;
  filterValue?: string;
}

interface SeriesDescriptor {
  key: string;
  label: string;
}

interface ScatterPoint {
  x: number;
  y: number;
  label: string;
  xDisplay?: string;
  yDisplay?: string;
}

function toChartNumber(val: unknown): number | null {
  if (typeof val === 'boolean') return val ? 1 : 0;
  const num = parseNumericValue(val);
  if (num !== null) return num;
  if (typeof val === 'string') {
    const trimmed = val.trim().toLowerCase();
    if (trimmed === 'true' || trimmed === 'yes') return 1;
    if (trimmed === 'false' || trimmed === 'no') return 0;
  }
  return null;
}

export function formatExactNumber(val: unknown): string {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return String(val ?? '');
  if (Number.isInteger(n)) return n.toLocaleString();
  return Number(n.toFixed(2)).toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function formatAxisTick(val: unknown): string {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return String(val ?? '');
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${Number((n / 1_000_000_000).toFixed(1))}B`;
  if (abs >= 1_000_000) return `${Number((n / 1_000_000).toFixed(1))}M`;
  if (abs >= 10_000) return `${Number((n / 1_000).toFixed(1))}K`;
  if (Number.isInteger(n)) return n.toLocaleString();
  return String(Number(n.toFixed(2)));
}

function truncateLabel(raw: unknown, maxLen = 14): string {
  const str = String(raw ?? '').trim();
  if (str.length <= maxLen) return str;
  return `${str.slice(0, maxLen - 1)}…`;
}

const CustomChartTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number | string;
    color?: string;
    payload?: Record<string, unknown>;
  }>;
  label?: string;
}> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const fullLabel =
    (payload[0]?.payload?.fullName as string | undefined) ||
    (payload[0]?.payload?.name as string | undefined) ||
    label ||
    '';

  return (
    <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg shadow-md px-3 py-2 text-xs text-slate-800 dark:text-slate-100 max-w-xs">
      {fullLabel && (
        <div className="font-semibold text-slate-900 dark:text-white mb-1 break-words">
          {fullLabel}
        </div>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
              <span
                className="inline-block w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: entry.color || CHART_COLORS[idx % CHART_COLORS.length] }}
              />
              <span className="truncate">{entry.name}</span>
            </span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white shrink-0">
              {formatExactNumber(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

const CustomScatterTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: ScatterPoint }>;
  xName: string;
  yName: string;
}> = ({ active, payload, xName, yName }) => {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) return null;
  const pt = payload[0].payload;
  return (
    <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg shadow-md px-3 py-2 text-xs text-slate-800 dark:text-slate-100 max-w-xs space-y-1">
      {pt.label && (
        <div className="font-semibold text-slate-900 dark:text-white break-words">{pt.label}</div>
      )}
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500 truncate">{xName}</span>
        <span className="font-mono tabular-nums font-semibold">
          {pt.xDisplay ?? formatExactNumber(pt.x)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-500 truncate">{yName}</span>
        <span className="font-mono tabular-nums font-semibold">
          {pt.yDisplay ?? formatExactNumber(pt.y)}
        </span>
      </div>
    </div>
  );
};

export interface ComputedChartRenderData {
  scatterData: ScatterPoint[];
  chartRows: Array<Record<string, string | number>>;
  seriesList: SeriesDescriptor[];
  isScatter: boolean;
  pieKey: string;
  xAxisTickLookup: Map<number, string> | undefined;
  yAxisTickLookup: Map<number, string> | undefined;
  pieChartRows: Array<Record<string, string | number> & { _val: number }>;
  hasData: boolean;
}

export function computeChartRenderData(
  spec: ChartSpecInput,
  rows: DataRow[],
  columns?: string[]
): ComputedChartRenderData {
  const allCols =
    columns && columns.length > 0 ? columns : rows[0] ? Object.keys(rows[0]) : [];

  const orientation = spec.orientation || 'columns';
  const emptyRes: ComputedChartRenderData = {
    scatterData: [],
    chartRows: [],
    seriesList: [],
    isScatter: false,
    pieKey: 'value',
    xAxisTickLookup: undefined,
    yAxisTickLookup: undefined,
    pieChartRows: [],
    hasData: false,
  };

  const finalize = (base: {
    scatterData: ScatterPoint[];
    chartRows: Array<Record<string, string | number>>;
    seriesList: SeriesDescriptor[];
    isScatter: boolean;
    pieKey: string;
    xAxisTickLookup: Map<number, string> | undefined;
    yAxisTickLookup: Map<number, string> | undefined;
  }): ComputedChartRenderData => {
    let pieChartRows: Array<Record<string, string | number> & { _val: number }> = [];
    if (spec.chartType === 'pie' || spec.chartType === 'donut') {
      const positiveRows = base.chartRows
        .map((r) => ({
          ...r,
          _val: Math.max(0, Number(r[base.pieKey] ?? 0)),
        }))
        .filter((r) => r._val > 0);
      if (positiveRows.length <= 7) {
        pieChartRows = positiveRows;
      } else {
        const sorted = [...positiveRows].sort((a, b) => b._val - a._val);
        const top7 = sorted.slice(0, 7);
        const otherSum = sorted.slice(7).reduce((acc, r) => acc + r._val, 0);
        pieChartRows = [
          ...top7,
          {
            name: 'Other',
            fullName: 'Other',
            [base.pieKey]: Number(otherSum.toFixed(2)),
            _val: Number(otherSum.toFixed(2)),
          } as Record<string, string | number> & { _val: number },
        ];
      }
    }

    const hasData = base.isScatter
      ? base.scatterData.length > 0
      : spec.chartType === 'pie' || spec.chartType === 'donut'
      ? pieChartRows.length > 0
      : base.chartRows.length > 0;

    return {
      ...base,
      pieChartRows,
      hasData,
    };
  };

  if (rows.length === 0) {
    return emptyRes;
  }

  // MODE 1: ROWS ORIENTATION (Selected Columns along X-axis, Selected Rows as Y series)
  if (orientation === 'rows') {
    const targetXCols =
      spec.xColumns && spec.xColumns.length > 0
        ? spec.xColumns.filter((c) => allCols.includes(c))
        : allCols.filter((c) => c !== spec.rowLabelColumn);

    const pickedIndices =
      spec.selectedRowIndices && spec.selectedRowIndices.length > 0
        ? spec.selectedRowIndices.filter((i) => i >= 0 && i < rows.length)
        : rows.slice(0, 6).map((_, i) => i);

    if (targetXCols.length === 0 || pickedIndices.length === 0) {
      return emptyRes;
    }

    const rowSeries: SeriesDescriptor[] = pickedIndices.map((rIdx) => {
      const rawLabel =
        spec.rowLabelColumn && !isNullishOrEmpty(rows[rIdx]?.[spec.rowLabelColumn])
          ? String(rows[rIdx][spec.rowLabelColumn]).trim()
          : `#${rIdx + 1}`;
      return {
        key: `row_${rIdx}`,
        label: rawLabel.slice(0, 36),
      };
    });

    if (spec.chartType === 'scatter') {
      const pts: ScatterPoint[] = [];
      const rA = pickedIndices[0];
      const rB = pickedIndices[1];
      targetXCols.forEach((col, colIdx) => {
        const valA = toChartNumber(rows[rA]?.[col]);
        const valB = rB !== undefined ? toChartNumber(rows[rB]?.[col]) : null;
        if (rB !== undefined) {
          if (valA !== null && valB !== null) {
            pts.push({ x: valA, y: valB, label: col });
          }
        } else if (valA !== null) {
          pts.push({ x: colIdx + 1, y: valA, label: col, xDisplay: col });
        }
      });
      return finalize({
        scatterData: pts,
        chartRows: [],
        seriesList: rowSeries,
        isScatter: true,
        pieKey: rowSeries[0].key,
        xAxisTickLookup: undefined,
        yAxisTickLookup: undefined,
      });
    }

    const builtRows: Array<Record<string, string | number>> = targetXCols.map((col) => {
      const point: Record<string, string | number> = { name: col, fullName: col };
      pickedIndices.forEach((rIdx) => {
        const key = `row_${rIdx}`;
        const rawVal = rows[rIdx]?.[col];
        const num = toChartNumber(rawVal);
        if (spec.aggregation === 'count') {
          point[key] = isNullishOrEmpty(rawVal) ? 0 : 1;
        } else if (num !== null) {
          point[key] = Number(num.toFixed(2));
        } else {
          point[key] = isNullishOrEmpty(rawVal) ? 0 : 1;
        }
      });
      return point;
    });

    return finalize({
      scatterData: [],
      chartRows: builtRows,
      seriesList: rowSeries,
      isScatter: false,
      pieKey: rowSeries[0].key,
      xAxisTickLookup: undefined,
      yAxisTickLookup: undefined,
    });
  }

  // MODE 2: COLUMNS ORIENTATION
  if (spec.xColumn !== ROW_INDEX_KEY && !allCols.includes(spec.xColumn)) {
    return emptyRes;
  }

  const indexedRows = rows.map((row, idx) => ({ row, origIdx: idx }));

  let filtered = indexedRows;
  if (spec.selectedRowIndices && spec.selectedRowIndices.length > 0) {
    const allowed = new Set(spec.selectedRowIndices);
    filtered = filtered.filter((item) => allowed.has(item.origIdx));
  }
  if (spec.filterColumn && spec.filterValue) {
    const needle = spec.filterValue.trim().toLowerCase();
    filtered = filtered.filter(
      (item) =>
        String(item.row[spec.filterColumn!] ?? '')
          .trim()
          .toLowerCase() === needle
    );
  }

  if (filtered.length === 0) {
    return emptyRes;
  }

  if (spec.chartType === 'histogram') {
    const targetCol = spec.xColumn === ROW_INDEX_KEY ? allCols[0] || '' : spec.xColumn;
    const filteredRows = filtered.map((f) => f.row);
    const stat = targetCol ? computeDescriptiveStats(targetCol, filteredRows) : null;
    if (stat?.histogram && stat.histogram.length > 0) {
      const bins = stat.histogram.map((b) => ({ name: b.label, fullName: b.label, value: b.count }));
      return finalize({
        scatterData: [],
        chartRows: bins,
        seriesList: [{ key: 'value', label: 'Frequency' }],
        isScatter: false,
        pieKey: 'value',
        xAxisTickLookup: undefined,
        yAxisTickLookup: undefined,
      });
    }
    const counts = new Map<string, number>();
    for (const { row } of filtered) {
      const key = isNullishOrEmpty(row[targetCol]) ? '(Missing)' : String(row[targetCol]).trim();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const freqRows = Array.from(counts.entries())
      .slice(0, 24)
      .map(([name, value]) => ({ name, fullName: name, value }));
    return finalize({
      scatterData: [],
      chartRows: freqRows,
      seriesList: [{ key: 'value', label: 'Frequency' }],
      isScatter: false,
      pieKey: 'value',
      xAxisTickLookup: undefined,
      yAxisTickLookup: undefined,
    });
  }

  const activeYCols = Array.from(
    new Set([spec.yColumn, ...(spec.yColumns || [])].filter((c): c is string => Boolean(c && allCols.includes(c))))
  );

  if (spec.chartType === 'scatter') {
    const primaryY = activeYCols[0];
    const xCategoryIdx = new Map<string, number>();
    const yCategoryIdx = new Map<string, number>();
    const xReverse = new Map<number, string>();
    const yReverse = new Map<number, string>();
    let xUsedCategory = false;
    let yUsedCategory = false;

    const pts: ScatterPoint[] = [];
    for (const { row, origIdx } of filtered.slice(0, 300)) {
      let xVal: number | null;
      let xLabel = '';
      let xDisplay: string | undefined;
      if (spec.xColumn === ROW_INDEX_KEY) {
        xVal = origIdx + 1;
        xLabel =
          spec.rowLabelColumn && !isNullishOrEmpty(row[spec.rowLabelColumn])
            ? String(row[spec.rowLabelColumn]).trim()
            : `#${origIdx + 1}`;
        xDisplay = xLabel;
      } else {
        const parsedX = toChartNumber(row[spec.xColumn]);
        if (parsedX !== null) {
          xVal = parsedX;
          xLabel = String(row[spec.xColumn]);
        } else {
          xUsedCategory = true;
          const strX = isNullishOrEmpty(row[spec.xColumn]) ? '(Empty)' : String(row[spec.xColumn]).trim();
          if (!xCategoryIdx.has(strX)) {
            const code = xCategoryIdx.size + 1;
            xCategoryIdx.set(strX, code);
            xReverse.set(code, strX);
          }
          xVal = xCategoryIdx.get(strX)!;
          xLabel = strX;
          xDisplay = strX;
        }
      }

      let yVal: number | null = null;
      let yDisplay: string | undefined;
      if (!primaryY) {
        yVal = origIdx + 1;
      } else {
        const parsedY = toChartNumber(row[primaryY]);
        if (parsedY !== null) {
          yVal = parsedY;
        } else {
          yUsedCategory = true;
          const strY = isNullishOrEmpty(row[primaryY]) ? '(Empty)' : String(row[primaryY]).trim();
          if (!yCategoryIdx.has(strY)) {
            const code = yCategoryIdx.size + 1;
            yCategoryIdx.set(strY, code);
            yReverse.set(code, strY);
          }
          yVal = yCategoryIdx.get(strY)!;
          yDisplay = strY;
        }
      }

      if (xVal !== null && yVal !== null) {
        pts.push({ x: xVal, y: yVal, label: xLabel, xDisplay, yDisplay });
      }
    }

    return finalize({
      scatterData: pts,
      chartRows: [],
      seriesList: [{ key: 'y', label: primaryY || 'Row' }],
      isScatter: true,
      pieKey: 'y',
      xAxisTickLookup: xUsedCategory ? xReverse : undefined,
      yAxisTickLookup: yUsedCategory ? yReverse : undefined,
    });
  }

  if (activeYCols.length === 0) {
    if (spec.xColumn === ROW_INDEX_KEY || spec.aggregation === 'none') {
      const pts = filtered.slice(0, 60).map(({ row, origIdx }) => {
        const name =
          spec.xColumn === ROW_INDEX_KEY
            ? spec.rowLabelColumn && !isNullishOrEmpty(row[spec.rowLabelColumn])
              ? String(row[spec.rowLabelColumn]).trim()
              : `#${origIdx + 1}`
            : isNullishOrEmpty(row[spec.xColumn])
            ? '(Missing)'
            : String(row[spec.xColumn]).trim();
        return { name, fullName: name, value: 1 };
      });
      return finalize({
        scatterData: [],
        chartRows: pts,
        seriesList: [{ key: 'value', label: 'Record Count' }],
        isScatter: false,
        pieKey: 'value',
        xAxisTickLookup: undefined,
        yAxisTickLookup: undefined,
      });
    }

    const counts = new Map<string, number>();
    for (const { row } of filtered) {
      const key = isNullishOrEmpty(row[spec.xColumn]) ? '(Missing)' : String(row[spec.xColumn]).trim();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const rowsOut = Array.from(counts.entries())
      .slice(0, 28)
      .map(([name, value]) => ({ name, fullName: name, value }));
    return finalize({
      scatterData: [],
      chartRows: rowsOut,
      seriesList: [{ key: 'value', label: 'Record Count' }],
      isScatter: false,
      pieKey: 'value',
      xAxisTickLookup: undefined,
      yAxisTickLookup: undefined,
    });
  }

  const descriptors: SeriesDescriptor[] = activeYCols.map((col, idx) => ({
    key: `s_${idx}`,
    label: col,
  }));

  if (spec.aggregation === 'none' || spec.xColumn === ROW_INDEX_KEY) {
    const rawPoints: Array<Record<string, string | number>> = filtered
      .slice(0, 60)
      .map(({ row, origIdx }) => {
        const xName =
          spec.xColumn === ROW_INDEX_KEY
            ? spec.rowLabelColumn && !isNullishOrEmpty(row[spec.rowLabelColumn])
              ? String(row[spec.rowLabelColumn]).trim()
              : `#${origIdx + 1}`
            : isNullishOrEmpty(row[spec.xColumn])
            ? '(Empty)'
            : String(row[spec.xColumn]).trim();
        const pt: Record<string, string | number> = { name: xName, fullName: xName };
        activeYCols.forEach((col, idx) => {
          const rawVal = row[col];
          const num = toChartNumber(rawVal);
          pt[`s_${idx}`] = num !== null ? Number(num.toFixed(2)) : isNullishOrEmpty(rawVal) ? 0 : 1;
        });
        return pt;
      });

    return finalize({
      scatterData: [],
      chartRows: rawPoints,
      seriesList: descriptors,
      isScatter: false,
      pieKey: descriptors[0].key,
      xAxisTickLookup: undefined,
      yAxisTickLookup: undefined,
    });
  }

  const buckets = new Map<string, Array<{ row: DataRow }>>();
  for (const item of filtered) {
    const key = isNullishOrEmpty(item.row[spec.xColumn])
      ? '(Missing)'
      : String(item.row[spec.xColumn]).trim();
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push({ row: item.row });
  }

  const aggregatedRows: Array<Record<string, string | number>> = Array.from(buckets.entries())
    .slice(0, 28)
    .map(([name, groupItems]) => {
      const pt: Record<string, string | number> = { name, fullName: name };
      activeYCols.forEach((col, idx) => {
        const numericVals: number[] = [];
        let nonEmptyCount = 0;
        for (const g of groupItems) {
          const raw = g.row[col];
          if (!isNullishOrEmpty(raw)) nonEmptyCount++;
          const num = toChartNumber(raw);
          if (num !== null) numericVals.push(num);
        }

        let computed = 0;
        if (spec.aggregation === 'count') {
          computed = nonEmptyCount;
        } else if (numericVals.length === 0) {
          computed = nonEmptyCount;
        } else if (spec.aggregation === 'sum') {
          computed = numericVals.reduce((a, b) => a + b, 0);
        } else if (spec.aggregation === 'avg') {
          computed = numericVals.reduce((a, b) => a + b, 0) / numericVals.length;
        } else if (spec.aggregation === 'min') {
          computed = Math.min(...numericVals);
        } else if (spec.aggregation === 'max') {
          computed = Math.max(...numericVals);
        }
        pt[`s_${idx}`] = Number(computed.toFixed(2));
      });
      return pt;
    });

  return finalize({
    scatterData: [],
    chartRows: aggregatedRows,
    seriesList: descriptors,
    isScatter: false,
    pieKey: descriptors[0].key,
    xAxisTickLookup: undefined,
    yAxisTickLookup: undefined,
  });
}

export const ChartRenderer: React.FC<{
  spec: ChartSpecInput;
  rows: DataRow[];
  columns?: string[];
  height?: number;
}> = ({ spec, rows, columns, height = 280 }) => {
  const {
    scatterData,
    chartRows,
    seriesList,
    isScatter,
    pieKey,
    xAxisTickLookup,
    yAxisTickLookup,
    pieChartRows,
    hasData,
  } = useMemo(() => computeChartRenderData(spec, rows, columns), [spec, rows, columns]);

  if (!hasData) {
    return (
      <div
        className="flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg px-4 text-center"
        style={{ height }}
      >
        No matching records available for the selected axes.
      </div>
    );
  }

  const maxLabelLen = chartRows.reduce(
    (m, r) => Math.max(m, String(r.name ?? '').length),
    0
  );
  const needsAngledX = chartRows.length > 6 || maxLabelLen > 10;
  const xAxisHeight = needsAngledX ? 58 : 32;
  const xAxisInterval =
    chartRows.length > 16 ? Math.max(1, Math.ceil(chartRows.length / 10) - 1) : 0;

  const allSeriesNonNegative = chartRows.every((r) =>
    seriesList.every((s) => Number(r[s.key] ?? 0) >= 0)
  );
  const showBarLabels =
    spec.chartType === 'bar' && chartRows.length * seriesList.length <= 14;
  const showPointLabels =
    (spec.chartType === 'line' || spec.chartType === 'area') &&
    seriesList.length === 1 &&
    chartRows.length <= 12;

  const showLegend =
    seriesList.length > 1 || spec.chartType === 'pie' || spec.chartType === 'donut';

  const cartesianMargin = {
    top: showBarLabels || showPointLabels ? 26 : 14,
    right: 20,
    left: 8,
    bottom: needsAngledX ? 10 : 4,
  };

  const yDomain: [number | string, number | ((dataMax: number) => number)] | undefined =
    allSeriesNonNegative && (showBarLabels || showPointLabels)
      ? [0, (dataMax: number) => (dataMax > 0 ? Math.ceil(dataMax * 1.16) : 10)]
      : undefined;

  const renderPieSliceLabel = (props: {
    cx?: number;
    cy?: number;
    midAngle?: number;
    outerRadius?: number;
    percent?: number;
    value?: number;
  }) => {
    const { cx = 0, cy = 0, midAngle = 0, outerRadius = 0, percent = 0, value = 0 } = props;
    // Hide labels for tiny slices (< 4.5%) so they never collide; all details remain in Legend & Tooltip
    if (percent < 0.045) return null;
    const RADIAN = Math.PI / 180;
    const radius = outerRadius + 16;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);
    return (
      <text
        x={x}
        y={y}
        fill="#334155"
        textAnchor={x > cx ? 'start' : 'end'}
        dominantBaseline="central"
        fontSize={11}
        fontWeight={600}
      >
        {`${formatAxisTick(value)} (${Math.round(percent * 100)}%)`}
      </text>
    );
  };

  const renderXAxis = () => (
    <XAxis
      dataKey="name"
      height={xAxisHeight}
      interval={xAxisInterval}
      tickMargin={8}
      angle={needsAngledX ? -28 : 0}
      textAnchor={needsAngledX ? 'end' : 'middle'}
      tickFormatter={(val) => truncateLabel(val, 14)}
      tick={{ fontSize: 11, fill: '#475569' }}
      axisLine={{ stroke: '#cbd5e1' }}
      tickLine={false}
    />
  );

  const renderYAxis = () => (
    <YAxis
      width={64}
      tickMargin={6}
      domain={yDomain}
      tickFormatter={formatAxisTick}
      tick={{ fontSize: 11, fill: '#475569' }}
      axisLine={{ stroke: '#cbd5e1' }}
      tickLine={false}
    />
  );

  return (
    <div style={{ width: '100%', height }} dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        {isScatter ? (
          <ScatterChart margin={{ top: 18, right: 24, bottom: 16, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.45} />
            <XAxis
              type="number"
              dataKey="x"
              name={spec.xColumn === ROW_INDEX_KEY ? 'Row' : spec.xColumn}
              tickMargin={6}
              tickFormatter={(val) =>
                xAxisTickLookup?.get(Number(val))
                  ? truncateLabel(xAxisTickLookup.get(Number(val)), 12)
                  : formatAxisTick(val)
              }
              tick={{ fontSize: 11, fill: '#475569' }}
              axisLine={{ stroke: '#cbd5e1' }}
              tickLine={false}
            />
            <YAxis
              type="number"
              dataKey="y"
              width={64}
              tickMargin={6}
              name={spec.yColumn || 'Value'}
              tickFormatter={(val) =>
                yAxisTickLookup?.get(Number(val))
                  ? truncateLabel(yAxisTickLookup.get(Number(val)), 12)
                  : formatAxisTick(val)
              }
              tick={{ fontSize: 11, fill: '#475569' }}
              axisLine={{ stroke: '#cbd5e1' }}
              tickLine={false}
            />
            <Tooltip
              cursor={{ strokeDasharray: '3 3' }}
              content={
                <CustomScatterTooltip
                  xName={spec.xColumn === ROW_INDEX_KEY ? 'Row' : spec.xColumn}
                  yName={spec.yColumn || 'Value'}
                />
              }
            />
            <Scatter name={spec.title} data={scatterData} fill="#2563eb" />
          </ScatterChart>
        ) : spec.chartType === 'line' ? (
          <LineChart data={chartRows} margin={cartesianMargin}>
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.45} vertical={false} />
            {renderXAxis()}
            {renderYAxis()}
            <Tooltip content={<CustomChartTooltip />} />
            {showLegend && (
              <Legend
                verticalAlign="top"
                height={28}
                wrapperStyle={{ fontSize: '11px', paddingBottom: '4px' }}
              />
            )}
            {seriesList.map((s, idx) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                strokeWidth={2.25}
                dot={{ r: 3.5, strokeWidth: 1.5, fill: '#ffffff' }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              >
                {showPointLabels && (
                  <LabelList
                    dataKey={s.key}
                    position="top"
                    offset={10}
                    formatter={(v: unknown) => formatAxisTick(v)}
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      fill: '#1e293b',
                      paintOrder: 'stroke',
                      stroke: '#ffffff',
                      strokeWidth: 3,
                      strokeLinejoin: 'round',
                    }}
                  />
                )}
              </Line>
            ))}
          </LineChart>
        ) : spec.chartType === 'area' ? (
          <AreaChart data={chartRows} margin={cartesianMargin}>
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.45} vertical={false} />
            {renderXAxis()}
            {renderYAxis()}
            <Tooltip content={<CustomChartTooltip />} />
            {showLegend && (
              <Legend
                verticalAlign="top"
                height={28}
                wrapperStyle={{ fontSize: '11px', paddingBottom: '4px' }}
              />
            )}
            {seriesList.map((s, idx) => {
              const color = CHART_COLORS[idx % CHART_COLORS.length];
              return (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={color}
                  strokeWidth={2}
                  fill={color}
                  fillOpacity={0.14}
                  dot={{ r: 3, fill: '#ffffff', strokeWidth: 1.5 }}
                  isAnimationActive={false}
                >
                  {showPointLabels && (
                    <LabelList
                      dataKey={s.key}
                      position="top"
                      offset={10}
                      formatter={(v: unknown) => formatAxisTick(v)}
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        fill: '#1e293b',
                        paintOrder: 'stroke',
                        stroke: '#ffffff',
                        strokeWidth: 3,
                        strokeLinejoin: 'round',
                      }}
                    />
                  )}
                </Area>
              );
            })}
          </AreaChart>
        ) : spec.chartType === 'pie' || spec.chartType === 'donut' ? (
          <PieChart margin={{ top: 14, right: 24, bottom: 10, left: 24 }}>
            <Tooltip content={<CustomChartTooltip />} />
            <Legend
              verticalAlign="bottom"
              wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
              formatter={(value) => truncateLabel(value, 18)}
            />
            <Pie
              data={pieChartRows}
              dataKey={pieKey}
              nameKey="name"
              cx="50%"
              cy="46%"
              innerRadius={spec.chartType === 'donut' ? '42%' : 0}
              outerRadius="64%"
              paddingAngle={pieChartRows.length > 1 ? 2 : 0}
              labelLine={{ stroke: '#94a3b8', strokeWidth: 1 }}
              label={renderPieSliceLabel}
              isAnimationActive={false}
            >
              {pieChartRows.map((_, idx) => (
                <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        ) : (
          <BarChart
            data={chartRows}
            margin={cartesianMargin}
            barCategoryGap="22%"
            barGap={4}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.45} vertical={false} />
            {renderXAxis()}
            {renderYAxis()}
            <Tooltip content={<CustomChartTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }} />
            {showLegend && (
              <Legend
                verticalAlign="top"
                height={28}
                wrapperStyle={{ fontSize: '11px', paddingBottom: '4px' }}
              />
            )}
            {seriesList.map((s, idx) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={CHART_COLORS[idx % CHART_COLORS.length]}
                radius={[4, 4, 0, 0]}
                maxBarSize={54}
                isAnimationActive={false}
              >
                {showBarLabels && (
                  <LabelList
                    dataKey={s.key}
                    position="top"
                    offset={7}
                    formatter={(v: unknown) => formatAxisTick(v)}
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      fill: '#1e293b',
                      paintOrder: 'stroke',
                      stroke: '#ffffff',
                      strokeWidth: 3,
                      strokeLinejoin: 'round',
                    }}
                  />
                )}
              </Bar>
            ))}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
};
