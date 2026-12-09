import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, BarChart3, Plus, Trash2 } from 'lucide-react';
import { ChartRenderer, ROW_INDEX_KEY } from '../components/ChartRenderer';
import { useApp } from '../contexts/AppContext';
import {
  deleteVisualization,
  saveVisualization,
  updateVisualization,
} from '../services/firestoreService';
import type { AggregationType, ChartType } from '../shared/types';

export const VisualizationsPage: React.FC = () => {
  const {
    user,
    t,
    activeProject,
    activeDataset,
    activeVersion,
    activeColumns,
    activeRows,
    activeProfile,
    visualizations,
    refreshWorkspace,
  } = useApp();

  const [title, setTitle] = useState('Category Breakdown');
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [orientation, setOrientation] = useState<'columns' | 'rows'>('columns');
  const [xColumn, setXColumn] = useState('');
  const [yColumn, setYColumn] = useState('');
  const [extraYCols, setExtraYCols] = useState<string[]>([]);
  const [rowLabelColumn, setRowLabelColumn] = useState('');
  const [xColumnsSelection, setXColumnsSelection] = useState<string[]>([]);
  const [selectedRowIndices, setSelectedRowIndices] = useState<number[]>([]);
  const [rowSearch, setRowSearch] = useState('');
  const [aggregation, setAggregation] = useState<AggregationType>('sum');
  const [filterColumn, setFilterColumn] = useState('');
  const [filterValue, setFilterValue] = useState('');
  const [includeInReport, setIncludeInReport] = useState(false);
  const [saving, setSaving] = useState(false);

  // Initialize sensible defaults whenever dataset changes
  useEffect(() => {
    if (activeColumns.length > 0 && !xColumn) {
      const cat = activeProfile?.columns.find((c) =>
        ['categorical', 'date', 'text'].includes(c.inferredType)
      )?.name;
      const num = activeProfile?.columns.find((c) =>
        ['number', 'currency', 'percentage'].includes(c.inferredType)
      )?.name;
      const firstLabel = cat || activeColumns[0];
      setXColumn(firstLabel);
      setYColumn(num || '');
      setRowLabelColumn(firstLabel);
      setXColumnsSelection(activeColumns.filter((c) => c !== firstLabel));
      setSelectedRowIndices(activeRows.slice(0, 5).map((_, idx) => idx));
      if (!num) setAggregation('count');
    }
  }, [activeColumns, activeRows, activeProfile, xColumn]);

  const filterValueSuggestions = useMemo(() => {
    if (!filterColumn) return [];
    const seen = new Set<string>();
    for (const r of activeRows) {
      const val = r[filterColumn];
      if (val !== null && val !== undefined && String(val).trim() !== '') {
        seen.add(String(val).trim());
        if (seen.size >= 40) break;
      }
    }
    return Array.from(seen);
  }, [filterColumn, activeRows]);

  const rowListItems = useMemo(() => {
    const query = rowSearch.trim().toLowerCase();
    return activeRows
      .map((row, idx) => {
        const label =
          rowLabelColumn && row[rowLabelColumn] !== undefined && row[rowLabelColumn] !== null
            ? String(row[rowLabelColumn]).trim()
            : '';
        const fallbackCol = activeColumns[0];
        const preview =
          label ||
          (fallbackCol && row[fallbackCol] !== undefined && row[fallbackCol] !== null
            ? String(row[fallbackCol]).trim()
            : '');
        const display = preview ? `#${idx + 1} · ${preview}` : `#${idx + 1}`;
        return { idx, display };
      })
      .filter((item) => !query || item.display.toLowerCase().includes(query));
  }, [activeRows, activeColumns, rowLabelColumn, rowSearch]);

  const handleSwitchOrientation = (next: 'columns' | 'rows') => {
    setOrientation(next);
    if (next === 'rows') {
      if (xColumnsSelection.length === 0) {
        setXColumnsSelection(
          activeColumns.filter((c) => c !== rowLabelColumn)
        );
      }
      if (selectedRowIndices.length === 0 && activeRows.length > 0) {
        setSelectedRowIndices(activeRows.slice(0, 5).map((_, i) => i));
      }
    }
  };

  const handleSwapAxes = () => {
    if (orientation === 'columns') {
      if (yColumn && xColumn !== ROW_INDEX_KEY) {
        const oldX = xColumn;
        setXColumn(yColumn);
        setYColumn(oldX);
      } else {
        handleSwitchOrientation('rows');
      }
    } else {
      handleSwitchOrientation('columns');
    }
  };

  const toggleExtraY = (col: string) => {
    setExtraYCols((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col].slice(0, 15)
    );
  };

  const toggleXCol = (col: string) => {
    setXColumnsSelection((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col].slice(0, 40)
    );
  };

  const toggleRowIdx = (idx: number) => {
    setSelectedRowIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx].slice(0, 30)
    );
  };

  const handleSaveChart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeProject || !activeDataset || !activeVersion) return;
    if (orientation === 'columns' && !xColumn) return;
    if (orientation === 'rows' && (xColumnsSelection.length === 0 || selectedRowIndices.length === 0)) {
      return;
    }

    setSaving(true);
    try {
      const effectiveXCol =
        orientation === 'rows' ? xColumnsSelection[0] || activeColumns[0] || ROW_INDEX_KEY : xColumn;
      await saveVisualization({
        ownerId: user.uid,
        projectId: activeProject.id,
        datasetId: activeDataset.id,
        datasetVersionId: activeVersion.id,
        title: title.trim() || `${effectiveXCol} ${chartType}`,
        chartType,
        xColumn: effectiveXCol,
        yColumn: orientation === 'columns' ? yColumn : '',
        aggregation,
        orientation,
        xColumns: orientation === 'rows' ? xColumnsSelection : [],
        yColumns: orientation === 'columns' ? extraYCols : [],
        rowLabelColumn,
        selectedRowIndices:
          orientation === 'rows' || selectedRowIndices.length < activeRows.length
            ? selectedRowIndices
            : [],
        filterColumn: orientation === 'columns' ? filterColumn : '',
        filterValue: orientation === 'columns' ? filterValue : '',
        includeInReport,
      });
      await refreshWorkspace();
    } finally {
      setSaving(false);
    }
  };

  if (!activeProject || !activeDataset) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
        {!activeProject ? t.common.selectProjectPrompt : t.common.uploadDatasetPrompt}
      </div>
    );
  }

  const liveSpec = {
    title,
    chartType,
    xColumn:
      orientation === 'rows' ? xColumnsSelection[0] || activeColumns[0] || ROW_INDEX_KEY : xColumn,
    yColumn: orientation === 'columns' ? yColumn : undefined,
    aggregation,
    orientation,
    xColumns: orientation === 'rows' ? xColumnsSelection : undefined,
    yColumns: orientation === 'columns' ? extraYCols : undefined,
    rowLabelColumn,
    selectedRowIndices:
      orientation === 'rows'
        ? selectedRowIndices
        : selectedRowIndices.length > 0 && selectedRowIndices.length < activeRows.length
        ? selectedRowIndices
        : undefined,
    filterColumn: orientation === 'columns' ? filterColumn : undefined,
    filterValue: orientation === 'columns' ? filterValue : undefined,
  };

  const canSave =
    orientation === 'columns'
      ? Boolean(xColumn)
      : xColumnsSelection.length > 0 && selectedRowIndices.length > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t.visualizations.title}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {t.visualizations.subtitle.replace('{name}', activeDataset.name)}
        </p>
      </div>

      {/* Chart Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={(e) => void handleSaveChart(e)}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">{t.visualizations.createChart}</h2>
            <button
              type="button"
              onClick={handleSwapAxes}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <ArrowLeftRight className="w-3 h-3" />
              <span>{t.visualizations.swapAxes}</span>
            </button>
          </div>

          {/* Orientation Mode Selector: Columns vs Rows (Transpose) */}
          <div>
            <label className="block text-xs font-medium mb-1">
              {t.visualizations.orientationLabel}
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleSwitchOrientation('columns')}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors ${
                  orientation === 'columns'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.visualizations.columnsMode}
              </button>
              <button
                type="button"
                onClick={() => handleSwitchOrientation('rows')}
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors ${
                  orientation === 'rows'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.visualizations.rowsMode}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">{t.visualizations.chartTitle}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">{t.visualizations.chartType}</label>
              <select
                value={chartType}
                onChange={(e) => setChartType(e.target.value as ChartType)}
                className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <option value="bar">Bar</option>
                <option value="line">Line</option>
                <option value="area">Area</option>
                <option value="pie">Pie</option>
                <option value="donut">Donut</option>
                <option value="scatter">Scatter</option>
                <option value="histogram">Histogram</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {t.visualizations.aggregation}
              </label>
              <select
                value={aggregation}
                onChange={(e) => setAggregation(e.target.value as AggregationType)}
                className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <option value="sum">Sum</option>
                <option value="avg">Average</option>
                <option value="count">Count</option>
                <option value="min">Minimum</option>
                <option value="max">Maximum</option>
                <option value="none">Raw</option>
              </select>
            </div>
          </div>

          {orientation === 'columns' ? (
            <>
              <div>
                <label className="block text-xs font-medium mb-1">{t.visualizations.xAxis}</label>
                <select
                  value={xColumn}
                  onChange={(e) => setXColumn(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                >
                  <option value={ROW_INDEX_KEY}>{t.visualizations.rowIndexOption}</option>
                  {activeColumns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {xColumn === ROW_INDEX_KEY && (
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {t.visualizations.rowLabelCol}
                  </label>
                  <select
                    value={rowLabelColumn}
                    onChange={(e) => setRowLabelColumn(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                  >
                    <option value="">#1, #2, #3...</option>
                    {activeColumns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {chartType !== 'histogram' && (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {t.visualizations.yAxis}
                    </label>
                    <select
                      value={yColumn}
                      onChange={(e) => {
                        const val = e.target.value;
                        setYColumn(val);
                        setExtraYCols((prev) => prev.filter((c) => c !== val));
                      }}
                      className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                    >
                      <option value="">{t.visualizations.recordCountOption}</option>
                      {activeColumns.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {['bar', 'line', 'area'].includes(chartType) && activeColumns.length > 1 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          {t.visualizations.extraYSeries}
                        </span>
                        {extraYCols.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setExtraYCols([])}
                            className="text-[11px] text-blue-600 hover:underline"
                          >
                            {t.visualizations.clearAll}
                          </button>
                        )}
                      </div>
                      <div className="max-h-28 overflow-y-auto grid grid-cols-2 gap-1.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                        {activeColumns
                          .filter((c) => c !== yColumn)
                          .map((c) => (
                            <label key={c} className="flex items-center gap-1.5 text-[11px] cursor-pointer truncate">
                              <input
                                type="checkbox"
                                checked={extraYCols.includes(c)}
                                onChange={() => toggleExtraY(c)}
                              />
                              <span className="truncate">{c}</span>
                            </label>
                          ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {t.visualizations.filterColumnLabel}
                  </label>
                  <select
                    value={filterColumn}
                    onChange={(e) => {
                      setFilterColumn(e.target.value);
                      setFilterValue('');
                    }}
                    className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                  >
                    <option value="">None</option>
                    {activeColumns.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    {t.visualizations.filterValueLabel}
                  </label>
                  <input
                    type="text"
                    list="viz-filter-values"
                    value={filterValue}
                    onChange={(e) => setFilterValue(e.target.value)}
                    placeholder="..."
                    disabled={!filterColumn}
                    className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg disabled:opacity-50"
                  />
                  <datalist id="viz-filter-values">
                    {filterValueSuggestions.map((val) => (
                      <option key={val} value={val} />
                    ))}
                  </datalist>
                </div>
              </div>
            </>
          ) : (
            /* ROWS VS COLUMNS (TRANSPOSE) MODE */
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  {t.visualizations.rowLabelCol}
                </label>
                <select
                  value={rowLabelColumn}
                  onChange={(e) => setRowLabelColumn(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                >
                  <option value="">#1, #2, #3...</option>
                  {activeColumns.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Pick any columns to place on X-Axis */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium">{t.visualizations.xColumnsSelect}</span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setXColumnsSelection(
                          activeColumns.filter((c) => c !== rowLabelColumn).slice(0, 40)
                        )
                      }
                      className="text-blue-600 hover:underline"
                    >
                      {t.visualizations.selectAll}
                    </button>
                    <button
                      type="button"
                      onClick={() => setXColumnsSelection([])}
                      className="text-slate-500 hover:underline"
                    >
                      {t.visualizations.clearAll}
                    </button>
                  </div>
                </div>
                <div className="max-h-32 overflow-y-auto grid grid-cols-2 gap-1.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  {activeColumns.map((c) => (
                    <label key={c} className="flex items-center gap-1.5 text-[11px] cursor-pointer truncate">
                      <input
                        type="checkbox"
                        checked={xColumnsSelection.includes(c)}
                        onChange={() => toggleXCol(c)}
                      />
                      <span className="truncate">{c}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Pick any rows to plot as series/values on Y-Axis */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium">{t.visualizations.yRowsSelect}</span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedRowIndices(activeRows.slice(0, 15).map((_, i) => i))
                      }
                      className="text-blue-600 hover:underline"
                    >
                      {t.visualizations.selectAll}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedRowIndices([])}
                      className="text-slate-500 hover:underline"
                    >
                      {t.visualizations.clearAll}
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={rowSearch}
                  onChange={(e) => setRowSearch(e.target.value)}
                  placeholder={t.common.search}
                  className="w-full px-2.5 py-1.5 text-[11px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                />
                <div className="max-h-36 overflow-y-auto space-y-1 p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  {rowListItems.slice(0, 100).map((item) => (
                    <label
                      key={item.idx}
                      className="flex items-center gap-2 text-[11px] cursor-pointer truncate"
                    >
                      <input
                        type="checkbox"
                        checked={selectedRowIndices.includes(item.idx)}
                        onChange={() => toggleRowIdx(item.idx)}
                      />
                      <span className="truncate">{item.display}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Optional specific row picker in Columns mode */}
          {orientation === 'columns' && activeRows.length > 0 && (
            <details className="text-xs">
              <summary className="cursor-pointer font-medium text-slate-600 dark:text-slate-300 select-none">
                {t.visualizations.filterRowsOptional} ({selectedRowIndices.length}/{activeRows.length})
              </summary>
              <div className="mt-2 space-y-1.5 p-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={rowSearch}
                    onChange={(e) => setRowSearch(e.target.value)}
                    placeholder={t.common.search}
                    className="flex-1 px-2 py-1 text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedRowIndices([])}
                    className="text-[11px] text-blue-600 hover:underline shrink-0"
                  >
                    {t.visualizations.clearAll}
                  </button>
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {rowListItems.slice(0, 80).map((item) => (
                    <label
                      key={item.idx}
                      className="flex items-center gap-2 text-[11px] cursor-pointer truncate"
                    >
                      <input
                        type="checkbox"
                        checked={selectedRowIndices.includes(item.idx)}
                        onChange={() => toggleRowIdx(item.idx)}
                      />
                      <span className="truncate">{item.display}</span>
                    </label>
                  ))}
                </div>
              </div>
            </details>
          )}

          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={includeInReport}
              onChange={(e) => setIncludeInReport(e.target.checked)}
            />
            <span>{t.visualizations.includeInReport}</span>
          </label>

          <button
            type="submit"
            disabled={saving || !canSave}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? t.common.loading : t.common.save}</span>
          </button>
        </form>

        {/* Live Preview */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">{title || t.visualizations.livePreview}</h2>
            <span className="text-xs text-slate-500 capitalize">
              {chartType} · {orientation === 'rows' ? t.visualizations.rowsMode : aggregation}
            </span>
          </div>
          {canSave ? (
            <ChartRenderer
              spec={liveSpec}
              rows={activeRows}
              columns={activeColumns}
              height={360}
            />
          ) : (
            <div className="h-72 flex items-center justify-center text-xs text-slate-500">
              {t.visualizations.xAxis}
            </div>
          )}
        </div>
      </div>

      {/* Saved Charts Grid */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold">
          {t.visualizations.savedChartsTitle} ({visualizations.length})
        </h2>
        {visualizations.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
            <BarChart3 className="w-7 h-7 text-slate-400 mx-auto mb-2" />
            {t.visualizations.emptyTitle}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visualizations.map((v) => (
              <div
                key={v.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{v.title}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {v.chartType} ·{' '}
                      {v.orientation === 'rows'
                        ? `${v.xColumns?.length || 0} ${t.visualizations.colsSuffix} / ${v.selectedRowIndices?.length || 0} ${t.visualizations.rowsSuffix}`
                        : `${v.xColumn === ROW_INDEX_KEY ? t.visualizations.rowIndexOption : v.xColumn}${v.yColumn ? ` / ${v.yColumn}` : ''}${v.yColumns?.length ? ` (+${v.yColumns.length})` : ''}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={v.includeInReport}
                        onChange={(e) => {
                          void updateVisualization(v.id, { includeInReport: e.target.checked }).then(
                            () => refreshWorkspace()
                          );
                        }}
                      />
                      <span>{t.nav.reports}</span>
                    </label>
                    <button
                      onClick={() => void deleteVisualization(v.id).then(() => refreshWorkspace())}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                      title={t.common.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <ChartRenderer spec={v} rows={activeRows} columns={activeColumns} height={240} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
