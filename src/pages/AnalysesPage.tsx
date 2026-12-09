import React, { useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Languages,
  Play,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../contexts/AppContext';
import { useRunAnalysis } from '../hooks/useRunAnalysis';
import type { AiInterpretationResult, LanguageCode } from '../shared/types';

export const AnalysesPage: React.FC = () => {
  const {
    t,
    uiLanguage,
    activeProject,
    activeDataset,
    activeVersion,
    analyses,
    activeAnalysis,
    setActiveAnalysisId,
    analysisTask,
    runAnalysisTranslation,
  } = useApp();

  const {
    runFullAnalysis: handleRunAnalysis,
    running,
    errorMsg,
    aiWarning,
  } = useRunAnalysis();

  const translating = analysisTask.translating;
  const translateError = analysisTask.translateError;
  const translatedCache = analysisTask.translatedCache;

  const triggerTranslation = (
    analysisId: string,
    sourceAi: AiInterpretationResult,
    targetLang: LanguageCode,
    existingTranslations?: Partial<Record<LanguageCode, AiInterpretationResult>>
  ) => runAnalysisTranslation(analysisId, sourceAi, targetLang, existingTranslations);

  useEffect(() => {
    if (!activeAnalysis?.aiInterpretation) return;
    const baseLang: LanguageCode = activeAnalysis.language || 'en';
    const hasSavedTranslation =
      baseLang === uiLanguage ||
      Boolean(activeAnalysis.aiTranslations?.[uiLanguage]) ||
      Boolean(translatedCache[activeAnalysis.id]?.[uiLanguage]);

    if (hasSavedTranslation) {
      return;
    }

    void triggerTranslation(
      activeAnalysis.id,
      activeAnalysis.aiInterpretation,
      uiLanguage,
      activeAnalysis.aiTranslations
    );
  }, [activeAnalysis?.id, uiLanguage]);

  if (!activeProject || !activeDataset) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
        {!activeProject ? t.common.selectProjectPrompt : t.common.uploadDatasetPrompt}
      </div>
    );
  }

  const metrics = activeAnalysis?.metricsSummary;
  const resolvedAi: AiInterpretationResult | undefined = activeAnalysis?.aiInterpretation
    ? (activeAnalysis.language || 'en') === uiLanguage
      ? activeAnalysis.aiInterpretation
      : translatedCache[activeAnalysis.id]?.[uiLanguage] ||
        activeAnalysis.aiTranslations?.[uiLanguage] ||
        activeAnalysis.aiInterpretation
    : undefined;

  const translateForecastReason = (rawReason: string, periodCount?: number): string => {
    if (/valid date\/time column/i.test(rawReason)) {
      return t.analyses.forecastRequiresDate;
    }
    const minMatch = rawReason.match(/Only\s+(\d+)\s+distinct/i);
    if (minMatch) {
      return t.analyses.forecastMinPeriods.replace('{n}', minMatch[1]);
    }
    if (/zero variance/i.test(rawReason)) {
      return t.analyses.forecastZeroVariance;
    }
    if (periodCount !== undefined && periodCount < 6) {
      return t.analyses.forecastMinPeriods.replace('{n}', String(periodCount));
    }
    return rawReason;
  };

  const translateSeasonalityNote = (rawNote?: string): string => {
    if (!rawNote) return '';
    if (/Insufficient periods/i.test(rawNote)) return t.analyses.seasonalityShort;
    if (/Oscillating/i.test(rawNote)) return t.analyses.seasonalityOscillating;
    if (/Predominantly monotonic/i.test(rawNote)) return t.analyses.seasonalityMonotonic;
    return rawNote;
  };

  const translateForecastMethod = (rawMethod?: string): string => {
    if (!rawMethod) return '';
    if (/Ordinary Least Squares/i.test(rawMethod)) return t.analyses.methodOlsName;
    return rawMethod;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.analyses.title}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {activeDataset.name} · {t.analyses.versionPrefix}
            {activeVersion?.versionNumber ?? 1}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {analyses.length > 0 && (
            <select
              value={activeAnalysis?.id || ''}
              onChange={(e) => setActiveAnalysisId(e.target.value)}
              className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              {analyses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} (v{a.datasetVersionNumber})
                  {a.isStale ? ` · ${t.analyses.outdatedTag}` : ''}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => void handleRunAnalysis()}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{running ? t.analyses.running : t.analyses.runAnalysis}</span>
          </button>
        </div>
      </div>

      {activeAnalysis?.isStale && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{t.common.outdatedWarning}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {aiWarning && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
          {aiWarning}
        </div>
      )}

      {translating && (
        <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs text-blue-700 dark:text-blue-300 flex items-center gap-2">
          <Languages className="w-4 h-4 animate-pulse shrink-0" />
          <span>{t.analyses.translatingInsights}</span>
        </div>
      )}

      {translateError && activeAnalysis?.aiInterpretation && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
          <span>{translateError}</span>
          <button
            type="button"
            onClick={() =>
              void triggerTranslation(
                activeAnalysis.id,
                activeAnalysis.aiInterpretation!,
                uiLanguage,
                activeAnalysis.aiTranslations
              )
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 text-white font-semibold shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{t.common.retry}</span>
          </button>
        </div>
      )}

      {!metrics ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <TrendingUp className="w-8 h-8 text-blue-600 mx-auto" />
          <div className="text-sm font-semibold">{t.analyses.noAnalysisTitle}</div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {t.analyses.noAnalysisDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* AI Executive Summary & Categorized Findings */}
          {resolvedAi && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold">{t.analyses.aiFindings}</h2>
                <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {resolvedAi.executiveSummary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {resolvedAi.findings.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5"
                  >
                    <div className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                      {t.analyses.categories[f.category] || f.category.replace(/_/g, ' ')}{' '}
                      {f.confidence
                        ? `· ${t.analyses.confidenceLevels[f.confidence] || f.confidence} ${t.analyses.confidenceSuffix}`
                        : ''}
                    </div>
                    <div className="text-xs font-semibold">{f.title}</div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {f.statement}
                    </p>
                    <div className="text-[11px] font-mono text-slate-500">
                      {t.analyses.evidenceLabel}: {f.evidenceRef}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <div className="font-semibold text-rose-600 dark:text-rose-400 mb-1.5">
                    {t.analyses.risksLabel}
                  </div>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300 list-disc ps-4">
                    {resolvedAi.risks.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-emerald-600 dark:text-emerald-400 mb-1.5">
                    {t.analyses.opportunitiesLabel}
                  </div>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300 list-disc ps-4">
                    {resolvedAi.opportunities.map((o, i) => (
                      <li key={i}>{o}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-amber-600 dark:text-amber-400 mb-1.5">
                    {t.analyses.limitations}
                  </div>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300 list-disc ps-4">
                    {resolvedAi.limitations.map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Business & Financial Indicators (Only if Detected) */}
          {metrics.financialIndicators.detected && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold">{t.analyses.financialIndicators}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
                {metrics.financialIndicators.totalRevenue !== undefined && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950">
                    <div className="text-[11px] font-sans text-slate-500">
                      {t.analyses.totalLabel} ({metrics.financialIndicators.revenueColumn})
                    </div>
                    <div className="text-lg font-bold mt-1">
                      {metrics.financialIndicators.totalRevenue.toLocaleString()}
                    </div>
                  </div>
                )}
                {metrics.financialIndicators.totalExpenses !== undefined && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950">
                    <div className="text-[11px] font-sans text-slate-500">
                      {t.analyses.expensesLabel} ({metrics.financialIndicators.expenseColumn})
                    </div>
                    <div className="text-lg font-bold mt-1">
                      {metrics.financialIndicators.totalExpenses.toLocaleString()}
                    </div>
                  </div>
                )}
                {metrics.financialIndicators.netProfit !== undefined && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950">
                    <div className="text-[11px] font-sans text-slate-500">
                      {t.analyses.netProfitLabel}
                    </div>
                    <div className="text-lg font-bold mt-1">
                      {metrics.financialIndicators.netProfit.toLocaleString()}
                    </div>
                  </div>
                )}
                {metrics.financialIndicators.profitMarginPct !== undefined && (
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950">
                    <div className="text-[11px] font-sans text-slate-500">
                      {t.analyses.profitMarginLabel}
                    </div>
                    <div className="text-lg font-bold mt-1">
                      {metrics.financialIndicators.profitMarginPct}%
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Descriptive Statistics Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold">{t.analyses.descriptiveStats}</h2>
            {metrics.numericStats.length === 0 ? (
              <p className="text-xs text-slate-500">{t.analyses.noNumericCols}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th className="py-2 text-start">{t.analyses.colHeader}</th>
                      <th className="py-2 text-end">{t.analyses.countHeader}</th>
                      <th className="py-2 text-end">{t.analyses.sumHeader}</th>
                      <th className="py-2 text-end">{t.analyses.meanHeader}</th>
                      <th className="py-2 text-end">{t.analyses.medianHeader}</th>
                      <th className="py-2 text-end">{t.analyses.minHeader}</th>
                      <th className="py-2 text-end">{t.analyses.maxHeader}</th>
                      <th className="py-2 text-end">{t.analyses.stdDevHeader}</th>
                      <th className="py-2 text-end">{t.analyses.quartilesHeader}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                    {metrics.numericStats.map((s) => (
                      <tr key={s.column}>
                        <td className="py-2 font-sans font-medium">{s.column}</td>
                        <td className="py-2 text-end">{s.count}</td>
                        <td className="py-2 text-end">{s.sum.toLocaleString()}</td>
                        <td className="py-2 text-end">{s.mean.toLocaleString()}</td>
                        <td className="py-2 text-end">{s.median.toLocaleString()}</td>
                        <td className="py-2 text-end">{s.min.toLocaleString()}</td>
                        <td className="py-2 text-end">{s.max.toLocaleString()}</td>
                        <td className="py-2 text-end">{s.standardDeviation.toLocaleString()}</td>
                        <td className="py-2 text-end">
                          {s.q25.toLocaleString()} / {s.q75.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Correlations & Anomalies */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold">{t.analyses.correlations}</h2>
              {metrics.correlations.length === 0 ? (
                <p className="text-xs text-slate-500">{t.analyses.requiresTwoNumeric}</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {metrics.correlations.slice(0, 10).map((c, i) => (
                    <div key={i} className="py-2 flex items-center justify-between gap-2">
                      <span>
                        {c.columnA} ↔ {c.columnB}
                      </span>
                      <span className="font-mono tabular-nums">
                        r = {c.pearsonR} ({t.analyses.strengths[c.strength] || c.strength}{' '}
                        {t.analyses.directions[c.direction] || c.direction})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold">
                {t.analyses.anomalies} ({metrics.anomalies.length})
              </h2>
              {metrics.anomalies.length === 0 ? (
                <p className="text-xs text-slate-500">{t.analyses.noAnomalies}</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono tabular-nums">
                  {metrics.anomalies.slice(0, 10).map((a, i) => (
                    <div key={i} className="py-2 flex items-center justify-between gap-2">
                      <span className="font-sans">
                        {t.analyses.rowLabel} {a.rowIndex} · {a.column}
                      </span>
                      <span>
                        {a.value} (z={a.zScore}, {t.analyses.expectedLabel} {a.expectedRange})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Forecasting */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold">{t.analyses.forecast}</h2>
            {!metrics.forecast.eligible ? (
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium">{t.analyses.forecastNotGenerated}</div>
                  <p className="text-slate-500 mt-0.5">
                    {translateForecastReason(
                      metrics.forecast.reason,
                      metrics.forecast.historicalPoints?.length
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <div>
                    <strong>{t.analyses.methodLabel}:</strong>{' '}
                    {translateForecastMethod(metrics.forecast.method)} ·{' '}
                    <span className="font-mono">R² = {metrics.forecast.rSquared}</span> ·{' '}
                    {t.analyses.slopeLabel}:{' '}
                    <span className="font-mono">
                      {metrics.forecast.slopePerPeriod}
                      {t.analyses.perPeriodLabel}
                    </span>
                  </div>
                  <div>{translateSeasonalityNote(metrics.forecast.seasonalityNote)}</div>
                </div>

                <div className="h-64 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      margin={{ top: 16, right: 20, bottom: 14, left: 10 }}
                      data={[
                        ...(metrics.forecast.historicalPoints || []).map((h) => ({
                          period: h.periodLabel,
                          actual: h.actual,
                        })),
                        ...(metrics.forecast.forecastPoints || []).map((f) => ({
                          period: f.periodLabel,
                          predicted: f.predicted,
                          lower: f.lowerBound,
                          upper: f.upperBound,
                        })),
                      ]}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.45} vertical={false} />
                      <XAxis
                        dataKey="period"
                        height={38}
                        tickMargin={8}
                        tick={{ fontSize: 11, fill: '#475569' }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        width={64}
                        tickMargin={6}
                        tick={{ fontSize: 11, fill: '#475569' }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                        tickFormatter={(v: number) =>
                          Math.abs(v) >= 1_000_000
                            ? `${Number((v / 1_000_000).toFixed(1))}M`
                            : Math.abs(v) >= 10_000
                            ? `${Number((v / 1_000).toFixed(1))}K`
                            : String(Number(Number(v).toFixed(2)))
                        }
                      />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="actual"
                        stroke="#2563eb"
                        strokeWidth={2.25}
                        dot={{ r: 3.5, fill: '#ffffff', strokeWidth: 1.5 }}
                        name={t.analyses.actualSeries}
                        isAnimationActive={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="predicted"
                        stroke="#059669"
                        strokeDasharray="5 5"
                        strokeWidth={2.25}
                        dot={{ r: 3.5, fill: '#ffffff', strokeWidth: 1.5 }}
                        name={t.analyses.forecastSeries}
                        isAnimationActive={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
