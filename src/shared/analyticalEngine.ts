import * as ss from 'simple-statistics';
import { isNullishOrEmpty, parseDateTimestamp, parseNumericValue } from './profiler';
import type {
  AnomalyRecord,
  CategoricalSummary,
  ColumnProfile,
  CorrelationPair,
  DataRow,
  DescriptiveStats,
  DeterministicAnalysisResult,
  FinancialIndicators,
  ForecastResult,
  GroupAggregation,
  HistogramBin,
  PeriodComparison,
} from './types';

function round4(n: number): number {
  return Number(n.toFixed(4));
}

function buildHistogram(sorted: number[], binCount = 8): HistogramBin[] {
  if (sorted.length === 0) return [];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  if (min === max) {
    return [{ label: `${round4(min)}`, min, max, count: sorted.length }];
  }
  const actualBins = Math.min(binCount, Math.max(3, Math.ceil(Math.sqrt(sorted.length))));
  const width = (max - min) / actualBins;
  const bins: HistogramBin[] = Array.from({ length: actualBins }, (_, i) => {
    const bMin = min + i * width;
    const bMax = i === actualBins - 1 ? max : min + (i + 1) * width;
    return {
      label: `${bMin.toFixed(1)}–${bMax.toFixed(1)}`,
      min: round4(bMin),
      max: round4(bMax),
      count: 0,
    };
  });
  for (const val of sorted) {
    const idx = Math.min(actualBins - 1, Math.floor((val - min) / width));
    bins[idx].count++;
  }
  return bins;
}

export function computeDescriptiveStats(
  column: string,
  rows: DataRow[]
): DescriptiveStats | null {
  const nums: number[] = [];
  let missingCount = 0;

  for (const row of rows) {
    const raw = row[column];
    if (isNullishOrEmpty(raw)) {
      missingCount++;
      continue;
    }
    const parsed = parseNumericValue(raw);
    if (parsed !== null) {
      nums.push(parsed);
    }
  }

  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const mean = ss.mean(sorted);
  const median = ss.medianSorted(sorted);
  let modeVal: number | null = null;
  try {
    modeVal = ss.modeSorted(sorted);
  } catch {
    modeVal = null;
  }
  const variance = ss.variance(sorted);
  const sampleVariance = sorted.length > 1 ? ss.sampleVariance(sorted) : 0;
  const standardDeviation = ss.standardDeviation(sorted);
  const p10 = ss.quantileSorted(sorted, 0.1);
  const q25 = ss.quantileSorted(sorted, 0.25);
  const q50 = median;
  const q75 = ss.quantileSorted(sorted, 0.75);
  const p90 = ss.quantileSorted(sorted, 0.9);
  const sum = ss.sum(sorted);

  return {
    column,
    count: nums.length,
    missingCount,
    sum: round4(sum),
    mean: round4(mean),
    median: round4(median),
    mode: modeVal !== null ? round4(modeVal) : null,
    min: round4(min),
    max: round4(max),
    range: round4(max - min),
    variance: round4(variance),
    sampleVariance: round4(sampleVariance),
    standardDeviation: round4(standardDeviation),
    p10: round4(p10),
    q25: round4(q25),
    q50: round4(q50),
    q75: round4(q75),
    p90: round4(p90),
    iqr: round4(q75 - q25),
    histogram: buildHistogram(sorted),
  };
}

export function computeCorrelations(
  numericColumns: string[],
  rows: DataRow[]
): CorrelationPair[] {
  const pairs: CorrelationPair[] = [];
  for (let i = 0; i < numericColumns.length; i++) {
    for (let j = i + 1; j < numericColumns.length; j++) {
      const colA = numericColumns[i];
      const colB = numericColumns[j];
      const vecA: number[] = [];
      const vecB: number[] = [];

      for (const r of rows) {
        const a = parseNumericValue(r[colA]);
        const b = parseNumericValue(r[colB]);
        if (a !== null && b !== null) {
          vecA.push(a);
          vecB.push(b);
        }
      }

      if (vecA.length >= 3) {
        const stdA = ss.standardDeviation(vecA);
        const stdB = ss.standardDeviation(vecB);
        if (stdA > 0 && stdB > 0) {
          const rVal = ss.sampleCorrelation(vecA, vecB);
          if (Number.isFinite(rVal)) {
            const absR = Math.abs(rVal);
            pairs.push({
              columnA: colA,
              columnB: colB,
              pearsonR: round4(rVal),
              strength: absR >= 0.7 ? 'strong' : absR >= 0.4 ? 'moderate' : 'weak',
              direction: absR < 0.05 ? 'none' : rVal > 0 ? 'positive' : 'negative',
              sampleSize: vecA.length,
            });
          }
        }
      }
    }
  }
  return pairs.sort((a, b) => Math.abs(b.pearsonR) - Math.abs(a.pearsonR));
}

export function detectAnomalies(
  statsList: DescriptiveStats[],
  rows: DataRow[],
  maxAnomalies = 40
): AnomalyRecord[] {
  const anomalies: AnomalyRecord[] = [];

  for (const stat of statsList) {
    if (stat.count < 6 || stat.standardDeviation === 0) continue;
    const lowFence = stat.q25 - 1.5 * stat.iqr;
    const highFence = stat.q75 + 1.5 * stat.iqr;

    for (let idx = 0; idx < rows.length; idx++) {
      const val = parseNumericValue(rows[idx][stat.column]);
      if (val === null) continue;
      const z = (val - stat.mean) / stat.standardDeviation;
      const isZOutlier = Math.abs(z) >= 2.5;
      const isIqrOutlier = stat.iqr > 0 && (val < lowFence || val > highFence);

      if (isZOutlier || isIqrOutlier) {
        anomalies.push({
          rowIndex: idx + 1,
          column: stat.column,
          value: round4(val),
          method: isZOutlier ? 'zscore' : 'iqr',
          zScore: round4(z),
          expectedRange: `[${lowFence.toFixed(2)}, ${highFence.toFixed(2)}]`,
        });
      }
    }
  }

  return anomalies
    .sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore))
    .slice(0, maxAnomalies);
}

export function computeGroupAggregation(
  groupColumn: string,
  metricColumn: string,
  rows: DataRow[],
  maxGroups = 15
): GroupAggregation {
  const buckets = new Map<string, number[]>();

  for (const r of rows) {
    const gRaw = r[groupColumn];
    const groupVal = isNullishOrEmpty(gRaw) ? '(Missing)' : String(gRaw).trim();
    const num = parseNumericValue(r[metricColumn]);
    if (num === null) continue;
    if (!buckets.has(groupVal)) buckets.set(groupVal, []);
    buckets.get(groupVal)!.push(num);
  }

  const totalSum = Array.from(buckets.values()).reduce(
    (acc, arr) => acc + ss.sum(arr),
    0
  );

  const groups = Array.from(buckets.entries())
    .map(([groupValue, vals]) => {
      const sum = ss.sum(vals);
      return {
        groupValue,
        count: vals.length,
        sum: round4(sum),
        mean: round4(ss.mean(vals)),
        min: round4(ss.min(vals)),
        max: round4(ss.max(vals)),
        sharePercent: totalSum !== 0 ? round4((sum / totalSum) * 100) : 0,
      };
    })
    .sort((a, b) => b.sum - a.sum)
    .slice(0, maxGroups);

  return {
    groupColumn,
    metricColumn,
    groups,
  };
}

function formatPeriodBucket(ts: number, granularity: 'month' | 'day'): string {
  const d = new Date(ts);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  if (granularity === 'month') return `${yyyy}-${mm}`;
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function computePeriodComparison(
  dateColumn: string,
  metricColumn: string,
  rows: DataRow[]
): PeriodComparison | null {
  const datedRows: Array<{ ts: number; val: number }> = [];
  for (const r of rows) {
    const ts = parseDateTimestamp(r[dateColumn]);
    const val = parseNumericValue(r[metricColumn]);
    if (ts !== null && val !== null) {
      datedRows.push({ ts, val });
    }
  }
  if (datedRows.length < 2) return null;

  datedRows.sort((a, b) => a.ts - b.ts);
  const spanDays = (datedRows[datedRows.length - 1].ts - datedRows[0].ts) / (1000 * 60 * 60 * 24);
  const granularity: 'month' | 'day' = spanDays > 65 ? 'month' : 'day';

  const bucketMap = new Map<string, number[]>();
  for (const item of datedRows) {
    const key = formatPeriodBucket(item.ts, granularity);
    if (!bucketMap.has(key)) bucketMap.set(key, []);
    bucketMap.get(key)!.push(item.val);
  }

  const orderedKeys = Array.from(bucketMap.keys()).sort();
  if (orderedKeys.length < 2) return null;

  const periods: PeriodComparison['periods'] = orderedKeys.map((period, idx) => {
    const vals = bucketMap.get(period)!;
    const sum = ss.sum(vals);
    const mean = ss.mean(vals);
    let changeAbs: number | null = null;
    let changePct: number | null = null;
    if (idx > 0) {
      const prevVals = bucketMap.get(orderedKeys[idx - 1])!;
      const prevSum = ss.sum(prevVals);
      changeAbs = round4(sum - prevSum);
      changePct = prevSum !== 0 ? round4(((sum - prevSum) / Math.abs(prevSum)) * 100) : null;
    }
    return {
      period,
      count: vals.length,
      sum: round4(sum),
      mean: round4(mean),
      changeAbs,
      changePct,
    };
  });

  const firstSum = periods[0].sum;
  const lastSum = periods[periods.length - 1].sum;
  const overallGrowthPct =
    firstSum !== 0 ? round4(((lastSum - firstSum) / Math.abs(firstSum)) * 100) : null;

  return {
    dateColumn,
    metricColumn,
    periods,
    overallGrowthPct,
  };
}

export function computeFinancialIndicators(
  columns: ColumnProfile[],
  statsMap: Map<string, DescriptiveStats>
): FinancialIndicators {
  const findCol = (patterns: RegExp[]) =>
    columns.find(
      (c) =>
        ['number', 'currency'].includes(c.inferredType) &&
        patterns.some((p) => p.test(c.name))
    )?.name;

  const revenueColumn = findCol([/revenue/i, /sales/i, /income/i, /turnover/i]);
  const expenseColumn = findCol([/expense/i, /cost/i, /spend/i, /cogs/i]);
  const profitColumn = findCol([/profit/i, /ebitda/i, /margin_amt/i, /net_income/i]);
  const budgetColumn = findCol([/budget/i, /target/i, /planned/i]);

  if (!revenueColumn && !expenseColumn && !profitColumn) {
    return { detected: false };
  }

  const totalRevenue = revenueColumn ? statsMap.get(revenueColumn)?.sum : undefined;
  const totalExpenses = expenseColumn ? statsMap.get(expenseColumn)?.sum : undefined;
  const explicitProfit = profitColumn ? statsMap.get(profitColumn)?.sum : undefined;
  const netProfit =
    explicitProfit !== undefined
      ? explicitProfit
      : totalRevenue !== undefined && totalExpenses !== undefined
      ? round4(totalRevenue - totalExpenses)
      : undefined;

  const profitMarginPct =
    netProfit !== undefined && totalRevenue !== undefined && totalRevenue !== 0
      ? round4((netProfit / totalRevenue) * 100)
      : undefined;

  const totalBudget = budgetColumn ? statsMap.get(budgetColumn)?.sum : undefined;
  const comparisonActual = totalRevenue ?? totalExpenses;
  const budgetVariance =
    comparisonActual !== undefined && totalBudget !== undefined
      ? round4(comparisonActual - totalBudget)
      : undefined;
  const budgetVariancePct =
    budgetVariance !== undefined && totalBudget !== undefined && totalBudget !== 0
      ? round4((budgetVariance / Math.abs(totalBudget)) * 100)
      : undefined;

  return {
    detected: true,
    revenueColumn,
    expenseColumn,
    profitColumn,
    budgetColumn,
    totalRevenue,
    totalExpenses,
    netProfit,
    profitMarginPct,
    budgetVariance,
    budgetVariancePct,
  };
}

export function computeForecast(
  comparison: PeriodComparison | null
): ForecastResult {
  if (!comparison) {
    return {
      eligible: false,
      reason: 'Forecasting requires a valid date/time column paired with a numeric metric across multiple periods.',
    };
  }
  const n = comparison.periods.length;
  if (n < 6) {
    return {
      eligible: false,
      dateColumn: comparison.dateColumn,
      targetColumn: comparison.metricColumn,
      reason: `Only ${n} distinct historical period(s) available; at least 6 ordered historical periods are required to compute a defensible trend forecast with uncertainty intervals.`,
    };
  }

  const pairs: [number, number][] = comparison.periods.map((p, idx) => [idx, p.sum]);
  const ys = pairs.map(([, y]) => y);
  const stdY = ss.standardDeviation(ys);
  if (stdY === 0) {
    return {
      eligible: false,
      dateColumn: comparison.dateColumn,
      targetColumn: comparison.metricColumn,
      reason: 'Target metric has zero variance across historical periods; trend projection is uninformative.',
    };
  }

  const regression = ss.linearRegression(pairs);
  const predictFn = ss.linearRegressionLine(regression);
  const r2 = ss.rSquared(pairs, predictFn);

  const residuals = pairs.map(([x, y]) => y - predictFn(x));
  const rmse = Math.sqrt(ss.sum(residuals.map((r) => r * r)) / Math.max(1, n - 2));

  const horizon = Math.min(4, Math.max(2, Math.floor(n / 3)));
  const forecastPoints = Array.from({ length: horizon }, (_, hIdx) => {
    const x = n + hIdx;
    const predicted = predictFn(x);
    // Widen uncertainty slightly with forecast horizon
    const margin = 1.96 * rmse * Math.sqrt(1 + 1 / n + ((hIdx + 1) ** 2) / (n * 4));
    return {
      periodLabel: `Forecast +${hIdx + 1}`,
      predicted: round4(predicted),
      lowerBound: round4(predicted - margin),
      upperBound: round4(predicted + margin),
    };
  });

  // Simple seasonality inspection when n >= 8
  let seasonalityNote = 'Insufficient periods (< 8) to isolate recurring seasonal cycles.';
  if (n >= 8) {
    const diffs = ys.slice(1).map((v, i) => v - ys[i]);
    const signChanges = diffs.slice(1).filter((d, i) => d * diffs[i] < 0).length;
    seasonalityNote =
      signChanges >= Math.floor(n / 2)
        ? 'Oscillating period-to-period direction detected; monitor cyclical seasonality when interpreting linear trend.'
        : 'Predominantly monotonic or persistent directional movement observed across historical periods.';
  }

  return {
    eligible: true,
    reason: 'Sufficient ordered historical periods and measurable variance verified.',
    dateColumn: comparison.dateColumn,
    targetColumn: comparison.metricColumn,
    method: 'Ordinary Least Squares Linear Trend with 95% Prediction Intervals',
    rSquared: round4(r2),
    slopePerPeriod: round4(regression.m),
    seasonalityNote,
    assumptions: [
      `Fitted across ${n} aggregated historical periods of "${comparison.metricColumn}" ordered by "${comparison.dateColumn}".`,
      'Assumes underlying structural drivers remain consistent over the forecast horizon.',
      'Prediction intervals (95%) reflect historical residual error (RMSE) and widen with distance.',
    ],
    historicalPoints: comparison.periods.map((p) => ({
      periodLabel: p.period,
      actual: p.sum,
    })),
    forecastPoints,
  };
}

export function runDeterministicAnalysis(
  columns: ColumnProfile[],
  rows: DataRow[]
): DeterministicAnalysisResult {
  const numericCols = columns
    .filter((c) => ['number', 'currency', 'percentage'].includes(c.inferredType))
    .map((c) => c.name);
  const catCols = columns
    .filter((c) => c.inferredType === 'categorical')
    .map((c) => c.name);
  const dateCols = columns
    .filter((c) => c.inferredType === 'date')
    .map((c) => c.name);

  const numericStats: DescriptiveStats[] = [];
  const statsMap = new Map<string, DescriptiveStats>();
  for (const col of numericCols) {
    const stat = computeDescriptiveStats(col, rows);
    if (stat) {
      numericStats.push(stat);
      statsMap.set(col, stat);
    }
  }

  const categoricalSummaries: CategoricalSummary[] = catCols.slice(0, 8).map((col) => {
    const counts = new Map<string, number>();
    let missingCount = 0;
    for (const r of rows) {
      const v = r[col];
      if (isNullishOrEmpty(v)) {
        missingCount++;
        continue;
      }
      const key = String(v).trim();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const nonNullTotal = Math.max(1, rows.length - missingCount);
    const topValues = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([value, count]) => ({
        value,
        count,
        percentage: round4((count / nonNullTotal) * 100),
      }));

    return {
      column: col,
      uniqueCount: counts.size,
      missingCount,
      topValues,
    };
  });

  const correlations = computeCorrelations(numericCols.slice(0, 10), rows);
  const anomalies = detectAnomalies(numericStats, rows);

  const groupAggregations: GroupAggregation[] = [];
  if (catCols.length > 0 && numericStats.length > 0) {
    for (const cat of catCols.slice(0, 2)) {
      groupAggregations.push(computeGroupAggregation(cat, numericStats[0].column, rows));
    }
  }

  const periodComparisons: PeriodComparison[] = [];
  if (dateCols.length > 0 && numericStats.length > 0) {
    for (const numStat of numericStats.slice(0, 2)) {
      const comp = computePeriodComparison(dateCols[0], numStat.column, rows);
      if (comp) periodComparisons.push(comp);
    }
  }

  const financialIndicators = computeFinancialIndicators(columns, statsMap);
  const forecast = computeForecast(periodComparisons[0] ?? null);

  return {
    generatedAtIso: new Date().toISOString(),
    rowCount: rows.length,
    columnCount: columns.length,
    numericStats,
    categoricalSummaries,
    correlations,
    anomalies,
    groupAggregations,
    periodComparisons,
    financialIndicators,
    forecast,
  };
}

/**
 * Deterministic query executor used by Gemini AI Data Chat tool calls.
 */
export function executeEngineQuery(
  operation: string,
  params: Record<string, unknown>,
  rows: DataRow[]
): Record<string, unknown> {
  if (operation === 'column_stats') {
    const col = String(params.column ?? '');
    const stat = computeDescriptiveStats(col, rows);
    if (!stat) return { error: `No valid numeric values found for column "${col}".` };
    return { ...stat };
  }

  if (operation === 'group_aggregation') {
    const groupCol = String(params.groupColumn ?? '');
    const metricCol = String(params.metricColumn ?? '');
    const agg = computeGroupAggregation(groupCol, metricCol, rows, 20);
    return agg as unknown as Record<string, unknown>;
  }

  if (operation === 'filter_summary') {
    const filterCol = String(params.filterColumn ?? '');
    const filterVal = String(params.filterValue ?? '').trim().toLowerCase();
    const targetCol = String(params.metricColumn ?? '');
    const filtered = rows.filter(
      (r) => String(r[filterCol] ?? '').trim().toLowerCase() === filterVal
    );
    const stat = targetCol ? computeDescriptiveStats(targetCol, filtered) : null;
    return {
      filterColumn: filterCol,
      filterValue: params.filterValue,
      matchingRowCount: filtered.length,
      metricStats: stat,
    };
  }

  if (operation === 'correlation') {
    const colA = String(params.columnA ?? '');
    const colB = String(params.columnB ?? '');
    const pairs = computeCorrelations([colA, colB], rows);
    if (pairs.length === 0) {
      return { error: `Insufficient paired numeric data between "${colA}" and "${colB}".` };
    }
    return pairs[0] as unknown as Record<string, unknown>;
  }

  if (operation === 'period_comparison') {
    const dateCol = String(params.dateColumn ?? '');
    const metricCol = String(params.metricColumn ?? '');
    const comp = computePeriodComparison(dateCol, metricCol, rows);
    if (!comp) {
      return { error: `Unable to build period comparison on "${dateCol}" and "${metricCol}".` };
    }
    return comp as unknown as Record<string, unknown>;
  }

  return { error: `Unsupported analytical operation: ${operation}` };
}
