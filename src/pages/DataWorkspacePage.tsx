import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownUp,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Columns,
  Download,
  Edit3,
  FileSpreadsheet,
  FolderPlus,
  History,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { CreateProjectModal } from '../components/CreateProjectModal';
import {
  deleteDataset,
  renameDataset,
  saveNewDatasetVersion,
} from '../services/firestoreService';
import { isNullishOrEmpty, parseNumericValue, profileDataset } from '../shared/profiler';
import type { DataRow } from '../shared/types';

interface EditorSnapshot {
  columns: string[];
  rows: DataRow[];
}

export const DataWorkspacePage: React.FC = () => {
  const {
    user,
    t,
    projects,
    activeProject,
    setActiveProjectById,
    datasets,
    versions,
    activeDataset,
    activeVersion,
    activeColumns,
    activeRows,
    activeProfile,
    rowsLoading,
    hasUnsavedEdits,
    selectDataset,
    setWorkingData,
    markDatasetSaved,
    refreshWorkspace,
    workspaceTask,
    setWorkspaceField,
    runFileParse,
    runPdfOcr,
    runAiRestructure,
    runPasteParse,
    runCommitImport,
    cleaningTask,
    setCleaningSuggestions,
    setSelectedCleaningSuggestionIds,
    runCleaningSuggestions,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'quality' | 'editor' | 'versions'>('editor');
  const [showCreateProjectModal, setShowCreateProjectModal] = useState(false);

  const [localErrorMsg, setLocalErrorMsg] = useState<string | null>(null);
  const [localSuccessMsg, setLocalSuccessMsg] = useState<string | null>(null);

  const uploadMode = workspaceTask.uploadMode;
  const setUploadMode = (mode: 'file' | 'paste' | null) => setWorkspaceField('uploadMode', mode);
  const lastFile = workspaceTask.lastFile;
  const selectedSheet = workspaceTask.selectedSheet;
  const setSelectedSheet = (sheet: string) => setWorkspaceField('selectedSheet', sheet);
  const pastedText = workspaceTask.pastedText;
  const setPastedText = (txt: string) => setWorkspaceField('pastedText', txt);
  const pasteDatasetName = workspaceTask.pasteDatasetName;
  const setPasteDatasetName = (name: string) => setWorkspaceField('pasteDatasetName', name);
  const pendingPreview = workspaceTask.pendingPreview;
  const setPendingPreview = (preview: typeof workspaceTask.pendingPreview) =>
    setWorkspaceField('pendingPreview', preview);
  const structureHint = workspaceTask.structureHint;
  const setStructureHint = (hint: string) => setWorkspaceField('structureHint', hint);
  const importTargetMode = workspaceTask.importTargetMode;
  const setImportTargetMode = (mode: 'current' | 'new') =>
    setWorkspaceField('importTargetMode', mode);
  const importNewProjectName = workspaceTask.importNewProjectName;
  const setImportNewProjectName = (name: string) =>
    setWorkspaceField('importNewProjectName', name);
  const uploading = workspaceTask.uploading;
  const uploadProgress = workspaceTask.uploadProgress;
  const processingStatus = workspaceTask.processingStatus;

  const errorMsg = localErrorMsg || workspaceTask.errorMsg || cleaningTask.errorMsg;
  const successMsg = localSuccessMsg || workspaceTask.successMsg || cleaningTask.successMsg;
  const setErrorMsg = (val: string | null) => {
    setLocalErrorMsg(val);
    if (val === null) setWorkspaceField('errorMsg', null);
  };
  const setSuccessMsg = (val: string | null) => {
    setLocalSuccessMsg(val);
    if (val === null) setWorkspaceField('successMsg', null);
  };

  // Undo/Redo history for spreadsheet editor
  const [undoStack, setUndoStack] = useState<EditorSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<EditorSnapshot[]>([]);

  // Search, filter, sort, pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [sortCol, setSortCol] = useState<string>('');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(0);
  const pageSize = 75;

  // Column & Dataset actions
  const [newColName, setNewColName] = useState('');
  const [renamingCol, setRenamingCol] = useState<string | null>(null);
  const [renameColVal, setRenameColVal] = useState('');
  const [renamingDataset, setRenamingDataset] = useState(false);
  const [renameDatasetVal, setRenameDatasetVal] = useState('');
  const [savingVersion, setSavingVersion] = useState(false);
  const cellFocusHistoryPushedRef = useRef<string | null>(null);

  // AI Cleaning Suggestions (backed by persistent AppContext cleaningTask)
  const loadingSuggestions = cleaningTask.loading;
  const suggestions = cleaningTask.suggestions;
  const setSuggestions = setCleaningSuggestions;
  const selectedSuggestionIds = useMemo(
    () => new Set(cleaningTask.selectedSuggestionIds),
    [cleaningTask.selectedSuggestionIds]
  );

  useEffect(() => {
    setUndoStack([]);
    setRedoStack([]);
    setPage(0);
    setRenamingCol(null);
    setRenamingDataset(false);
    cellFocusHistoryPushedRef.current = null;
  }, [activeDataset?.id, activeVersion?.id]);

  useEffect(() => {
    if (searchParams.get('upload') === '1') {
      setWorkspaceField('uploadMode', 'file');
      setWorkspaceField('pendingPreview', null);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, setWorkspaceField]);

  const pushHistory = (cols: string[], rows: DataRow[]) => {
    setUndoStack((prev) => [...prev.slice(-24), { columns: [...cols], rows: rows.map((r) => ({ ...r })) }]);
    setRedoStack([]);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, { columns: [...activeColumns], rows: activeRows.map((row) => ({ ...row })) }]);
    setUndoStack((u) => u.slice(0, -1));
    setWorkingData(prev.columns, prev.rows);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, { columns: [...activeColumns], rows: activeRows.map((row) => ({ ...row })) }]);
    setRedoStack((r) => r.slice(0, -1));
    setWorkingData(next.columns, next.rows);
  };

  const handleFileParse = async (file: File, sheetName?: string) => {
    setLocalErrorMsg(null);
    setLocalSuccessMsg(null);
    await runFileParse(file, sheetName);
  };

  const handleRunPdfOcr = async () => {
    setLocalErrorMsg(null);
    await runPdfOcr();
  };

  const handleAiRestructure = async () => {
    setLocalErrorMsg(null);
    await runAiRestructure();
  };

  const handlePasteParse = async () => {
    setLocalErrorMsg(null);
    setLocalSuccessMsg(null);
    await runPasteParse();
  };

  const handleCommitImport = async () => {
    setLocalErrorMsg(null);
    setLocalSuccessMsg(null);
    const ok = await runCommitImport();
    if (ok) {
      setActiveTab('editor');
    }
  };

  // Interactive Spreadsheet Operations
  const handleCellEdit = (actualRowIndex: number, col: string, rawVal: string) => {
    const cellKey = `${actualRowIndex}:${col}`;
    if (cellFocusHistoryPushedRef.current !== cellKey) {
      pushHistory(activeColumns, activeRows);
      cellFocusHistoryPushedRef.current = cellKey;
    }
    const updated = activeRows.map((r, idx) =>
      idx === actualRowIndex ? { ...r, [col]: rawVal } : r
    );
    setWorkingData(activeColumns, updated);
  };

  const handleCellBlur = (actualRowIndex: number, col: string) => {
    cellFocusHistoryPushedRef.current = null;
    const current = activeRows[actualRowIndex]?.[col];
    if (typeof current !== 'string') return;
    const trimmed = current.trim();
    let coerced: string | number | null = trimmed === '' ? null : current;
    if (
      trimmed !== '' &&
      /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed) &&
      Number.isFinite(Number(trimmed))
    ) {
      coerced = Number(trimmed);
    }
    if (coerced !== current) {
      const updated = activeRows.map((r, idx) =>
        idx === actualRowIndex ? { ...r, [col]: coerced } : r
      );
      setWorkingData(activeColumns, updated);
    }
  };

  const handleAddRow = () => {
    pushHistory(activeColumns, activeRows);
    const emptyRow: DataRow = {};
    activeColumns.forEach((c) => {
      emptyRow[c] = null;
    });
    setWorkingData(activeColumns, [...activeRows, emptyRow]);
  };

  const handleDeleteRow = (actualRowIndex: number) => {
    pushHistory(activeColumns, activeRows);
    setWorkingData(
      activeColumns,
      activeRows.filter((_, idx) => idx !== actualRowIndex)
    );
  };

  const handleAddColumn = () => {
    const clean = newColName.trim();
    if (!clean || activeColumns.includes(clean)) return;
    pushHistory(activeColumns, activeRows);
    const nextCols = [...activeColumns, clean];
    const nextRows = activeRows.map((r) => ({ ...r, [clean]: null }));
    setNewColName('');
    setWorkingData(nextCols, nextRows);
  };

  const handleDeleteColumn = (col: string) => {
    if (activeColumns.length <= 1) return;
    pushHistory(activeColumns, activeRows);
    const nextCols = activeColumns.filter((c) => c !== col);
    const nextRows = activeRows.map((r) => {
      const copy = { ...r };
      delete copy[col];
      return copy;
    });
    setWorkingData(nextCols, nextRows);
  };

  const handleRenameColumn = (oldCol: string) => {
    const clean = renameColVal.trim();
    if (!clean || (clean !== oldCol && activeColumns.includes(clean))) {
      setRenamingCol(null);
      return;
    }
    pushHistory(activeColumns, activeRows);
    const nextCols = activeColumns.map((c) => (c === oldCol ? clean : c));
    const nextRows = activeRows.map((r) => {
      const copy: DataRow = {};
      for (const k of nextCols) {
        copy[k] = k === clean ? r[oldCol] : r[k];
      }
      return copy;
    });
    setRenamingCol(null);
    setWorkingData(nextCols, nextRows);
  };

  const handleRemoveDuplicates = () => {
    pushHistory(activeColumns, activeRows);
    const seen = new Set<string>();
    const deduped: DataRow[] = [];
    for (const r of activeRows) {
      const sig = activeColumns.map((c) => String(r[c] ?? '')).join('\u0001');
      if (!seen.has(sig)) {
        seen.add(sig);
        deduped.push(r);
      }
    }
    const removed = activeRows.length - deduped.length;
    setWorkingData(activeColumns, deduped);
    setSuccessMsg(`Removed ${removed} duplicate record(s). Save a version to persist.`);
  };

  const handleFillMissing = () => {
    if (!activeProfile) return;
    pushHistory(activeColumns, activeRows);
    const fillMap = new Map<string, string | number>();

    for (const colProf of activeProfile.columns) {
      const nonNull = activeRows
        .map((r) => r[colProf.name])
        .filter((v) => !isNullishOrEmpty(v));
      if (nonNull.length === 0) continue;

      if (['number', 'currency', 'percentage'].includes(colProf.inferredType)) {
        const nums = nonNull
          .map((v) => parseNumericValue(v))
          .filter((n): n is number => n !== null)
          .sort((a, b) => a - b);
        if (nums.length > 0) {
          const mid = nums[Math.floor(nums.length / 2)];
          fillMap.set(colProf.name, Number(mid.toFixed(2)));
        }
      } else {
        const freq = new Map<string, number>();
        nonNull.forEach((v) => {
          const s = String(v);
          freq.set(s, (freq.get(s) ?? 0) + 1);
        });
        const top = Array.from(freq.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
        if (top !== undefined) fillMap.set(colProf.name, top);
      }
    }

    let filledCount = 0;
    const updated = activeRows.map((r) => {
      const copy = { ...r };
      for (const col of activeColumns) {
        if (isNullishOrEmpty(copy[col]) && fillMap.has(col)) {
          copy[col] = fillMap.get(col)!;
          filledCount++;
        }
      }
      return copy;
    });
    setWorkingData(activeColumns, updated);
    setSuccessMsg(`Filled ${filledCount} missing cell(s) using column medians/modes. Save a version to persist.`);
  };

  const handleSaveVersion = async (kind: 'working' | 'cleaned') => {
    if (!user || !activeProject || !activeDataset) return;
    setSavingVersion(true);
    setErrorMsg(null);
    try {
      const dsVersions = versions.filter((v) => v.datasetId === activeDataset.id);
      const nextNum =
        dsVersions.length > 0 ? Math.max(...dsVersions.map((v) => v.versionNumber)) + 1 : 2;
      const freshProfile = profileDataset(activeColumns, activeRows);
      await saveNewDatasetVersion({
        uid: user.uid,
        projectId: activeProject.id,
        datasetId: activeDataset.id,
        nextVersionNumber: nextNum,
        kind,
        label:
          kind === 'cleaned'
            ? `Cleaned Dataset (v${nextNum})`
            : `Working Edit (v${nextNum})`,
        columns: activeColumns,
        rows: activeRows,
        profile: freshProfile,
        changeSummary:
          kind === 'cleaned'
            ? `Saved cleaned dataset (${activeRows.length} rows x ${activeColumns.length} columns)`
            : `Saved working edits (${activeRows.length} rows x ${activeColumns.length} columns)`,
      });
      markDatasetSaved();
      await refreshWorkspace(activeDataset.id);
      setSuccessMsg(`Saved ${kind} version v${nextNum}. Dependent analyses/reports marked for review.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save version.');
    } finally {
      setSavingVersion(false);
    }
  };

  const handleRenameDatasetSubmit = async () => {
    if (!user || !activeProject || !activeDataset || !renameDatasetVal.trim()) return;
    setErrorMsg(null);
    try {
      await renameDataset(user.uid, activeProject.id, activeDataset.id, renameDatasetVal);
      setRenamingDataset(false);
      await refreshWorkspace(activeDataset.id);
      setSuccessMsg('Dataset renamed.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to rename dataset.');
    }
  };

  const handleDeleteActiveDataset = async () => {
    if (!user || !activeProject || !activeDataset) return;
    setErrorMsg(null);
    try {
      await deleteDataset(user.uid, activeProject.id, activeDataset.id);
      await refreshWorkspace();
      setSuccessMsg('Dataset deleted from project.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete dataset.');
    }
  };

  // AI Cleaning Suggestions
  const handleGenerateAiSuggestions = async () => {
    setLocalErrorMsg(null);
    setLocalSuccessMsg(null);
    await runCleaningSuggestions();
  };

  const applySuggestionDecision = (ids: string[], accept: boolean) => {
    const idSet = new Set(ids);
    if (accept) {
      pushHistory(activeColumns, activeRows);
      const nextRows = activeRows.map((r) => ({ ...r }));
      for (const s of suggestions) {
        if (idSet.has(s.id) && s.status === 'pending') {
          const idx = s.rowIndex - 1;
          if (idx >= 0 && idx < nextRows.length) {
            nextRows[idx][s.column] = s.suggestedValue;
          }
        }
      }
      setWorkingData(activeColumns, nextRows);
    }
    setSuggestions((prev) =>
      prev.map((s) =>
        idSet.has(s.id) && s.status === 'pending'
          ? { ...s, status: accept ? 'accepted' : 'rejected' }
          : s
      )
    );
  };

  // Filtered & sorted rows with original indices preserved
  const displayedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const indexed = activeRows.map((row, idx) => ({ row, originalIndex: idx }));
    const filtered = q
      ? indexed.filter(({ row }) =>
          activeColumns.some((col) =>
            String(row[col] ?? '')
              .toLowerCase()
              .includes(q)
          )
        )
      : indexed;

    if (sortCol && activeColumns.includes(sortCol)) {
      filtered.sort((a, b) => {
        const va = a.row[sortCol];
        const vb = b.row[sortCol];
        const na = parseNumericValue(va);
        const nb = parseNumericValue(vb);
        if (na !== null && nb !== null) {
          return sortAsc ? na - nb : nb - na;
        }
        const sa = String(va ?? '');
        const sb = String(vb ?? '');
        return sortAsc ? sa.localeCompare(sb) : sb.localeCompare(sa);
      });
    }
    return filtered;
  }, [activeRows, activeColumns, searchQuery, sortCol, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(displayedRows.length / pageSize));
  const pagedRows = displayedRows.slice(page * pageSize, (page + 1) * pageSize);

  if (!activeProject) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
        <FolderPlus className="w-8 h-8 text-blue-600 dark:text-blue-400 mx-auto" />
        <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {t.common.noProjectSelected}
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {t.common.selectProjectPrompt}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            onClick={() => setShowCreateProjectModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t.projects.newProject}</span>
          </button>
          {projects.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) setActiveProjectById(e.target.value);
              }}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="">{t.projects.existingProjects}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <CreateProjectModal
          open={showCreateProjectModal}
          onClose={() => setShowCreateProjectModal(false)}
          onCreated={() => {
            setPendingPreview(null);
            setUploadMode('file');
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Input Triggers */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.workspace.title}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t.workspace.supportedFormats}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {datasets.length > 0 && activeDataset && (
            <div className="flex items-center gap-1.5">
              {renamingDataset ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={renameDatasetVal}
                    onChange={(e) => setRenameDatasetVal(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                  <button
                    onClick={() => void handleRenameDatasetSubmit()}
                    className="p-1.5 rounded-lg bg-emerald-600 text-white"
                    title={t.common.save}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setRenamingDataset(false)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800"
                    title={t.common.cancel}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <select
                    value={activeDataset.id}
                    onChange={(e) => void selectDataset(e.target.value)}
                    className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                  >
                    {datasets.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.rowCount} rows)
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => {
                      setRenameDatasetVal(activeDataset.name);
                      setRenamingDataset(true);
                    }}
                    title={t.common.rename}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void handleDeleteActiveDataset()}
                    title={t.common.delete}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          )}
          <button
            onClick={() => setShowCreateProjectModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <FolderPlus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>{t.projects.newProject}</span>
          </button>
          <button
            onClick={() => setUploadMode(uploadMode === 'file' ? null : 'file')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            <UploadCloud className="w-4 h-4" />
            <span>{t.workspace.uploadFile}</span>
          </button>
          <button
            onClick={() => setUploadMode(uploadMode === 'paste' ? null : 'paste')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ClipboardPaste className="w-4 h-4" />
            <span>{t.workspace.pasteData}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          {lastFile && (
            <button
              onClick={() => void handleFileParse(lastFile, selectedSheet || undefined)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600 text-white font-medium shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              {t.common.retry}
            </button>
          )}
        </div>
      )}

      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg(null)}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Upload Dropzone Panel */}
      {uploadMode === 'file' && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];
            if (file) void handleFileParse(file);
          }}
          className="bg-white dark:bg-slate-900 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 text-center space-y-3"
        >
          <FileSpreadsheet className="w-8 h-8 text-blue-600 dark:text-blue-400 mx-auto" />
          <p className="text-sm font-medium">{t.workspace.dragDrop}</p>
          <p className="text-xs text-slate-500">{t.workspace.supportedFormats}</p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,.tsv,.pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,image/*,.txt,.md,.json,.jsonl,.ndjson,.log,.xml,.docx"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void handleFileParse(file);
            }}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-white dark:text-slate-900"
          >
            Select File from Device
          </button>
          {uploading && (
            <div className="max-w-sm mx-auto space-y-1.5 pt-2">
              <div className="h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500">{processingStatus}</div>
            </div>
          )}
        </div>
      )}

      {/* Copy & Paste Panel */}
      {uploadMode === 'paste' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={pasteDatasetName}
              onChange={(e) => setPasteDatasetName(e.target.value)}
              placeholder="Dataset Name"
              className="sm:w-64 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
            />
            <button
              onClick={() => void handlePasteParse()}
              disabled={uploading}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
            >
              {uploading ? t.common.loading : t.workspace.parseAnyDataBtn}
            </button>
          </div>
          <textarea
            rows={6}
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder={t.workspace.pasteAnyPlaceholder}
            className="w-full p-3 text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
          />
        </div>
      )}

      {/* Pending File Preview & Sheet Selection Before Import */}
      {pendingPreview && (
        <div className="bg-white dark:bg-slate-900 border border-blue-600/40 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">
                Preview: {pendingPreview.fileName} ({pendingPreview.rows.length} rows ×{' '}
                {pendingPreview.columns.length} columns)
              </h2>
              <div className="text-xs text-slate-500 mt-1 space-y-0.5">
                {pendingPreview.extractionNotes.map((n, i) => (
                  <div key={i}>{n}</div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {pendingPreview.sheetNames.length > 1 && lastFile && (
                <select
                  value={selectedSheet}
                  onChange={(e) => {
                    setSelectedSheet(e.target.value);
                    void handleFileParse(lastFile, e.target.value);
                  }}
                  className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50 dark:bg-slate-950"
                >
                  {pendingPreview.sheetNames.map((s) => (
                    <option key={s} value={s}>
                      {t.workspace.sheetSelect}: {s}
                    </option>
                  ))}
                </select>
              )}

              {pendingPreview.isScannedPdf && lastFile && (
                <button
                  onClick={() => void handleRunPdfOcr()}
                  disabled={uploading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.workspace.aiOcrExtract}</span>
                </button>
              )}

              <button
                onClick={() => setPendingPreview(null)}
                className="px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={() => void handleCommitImport()}
                disabled={uploading}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                {uploading ? t.common.loading : 'Import & Save Original'}
              </button>
            </div>
          </div>

          {/* Choose whether to add to current project or create a brand-new project */}
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {t.workspace.importDestination}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setImportTargetMode('current')}
                className={`text-start p-2.5 rounded-lg border text-xs transition-colors ${
                  importTargetMode === 'current'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="font-semibold">{t.workspace.addToCurrentProject}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {activeProject.name}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setImportTargetMode('new')}
                className={`text-start p-2.5 rounded-lg border text-xs transition-colors ${
                  importTargetMode === 'new'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="font-semibold flex items-center gap-1.5">
                  <FolderPlus className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span>{t.workspace.createNewProjectForFile}</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {importNewProjectName || pendingPreview.fileName.replace(/\.[^.]+$/, '')}
                </div>
              </button>
            </div>

            {importTargetMode === 'new' && (
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {t.workspace.newProjectNameLabel}
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={importNewProjectName}
                  onChange={(e) => setImportNewProjectName(e.target.value)}
                  placeholder={pendingPreview.fileName.replace(/\.[^.]+$/, '')}
                  className="w-full sm:max-w-md px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
              </div>
            )}
          </div>

          {pendingPreview.wasAutoStructured && (
            <div className="p-3 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-xs text-indigo-800 dark:text-indigo-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span>{t.workspace.autoStructuredBadge}</span>
            </div>
          )}

          {pendingPreview.rawExtractedText && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <input
                type="text"
                value={structureHint}
                onChange={(e) => setStructureHint(e.target.value)}
                placeholder={t.workspace.aiStructureHintPlaceholder}
                className="flex-1 px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
              <button
                type="button"
                onClick={() => void handleAiRestructure()}
                disabled={uploading}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{uploading ? t.common.loading : t.workspace.aiStructureBtn}</span>
              </button>
            </div>
          )}

          {pendingPreview.profile.warnings.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 space-y-1">
              {pendingPreview.profile.warnings.map((w, i) => (
                <div key={i}>{w}</div>
              ))}
            </div>
          )}

          <div className="overflow-x-auto max-h-60 border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 sticky top-0">
                <tr>
                  {pendingPreview.columns.map((c) => (
                    <th key={c} className="px-3 py-2 text-start font-semibold border-b border-slate-200 dark:border-slate-800 whitespace-nowrap">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingPreview.rows.slice(0, 8).map((row, idx) => (
                  <tr key={idx}>
                    {pendingPreview.columns.map((c) => (
                      <td key={c} className="px-3 py-1.5 whitespace-nowrap max-w-[200px] truncate font-mono tabular-nums">
                        {row[c] === null || row[c] === undefined ? '—' : String(row[c])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Active Dataset Workspace */}
      {rowsLoading ? (
        <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
      ) : !activeDataset ? (
        !pendingPreview && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-4">
            <UploadCloud className="w-8 h-8 text-blue-600 dark:text-blue-400 mx-auto" />
            <div className="text-sm font-semibold">{t.common.noDatasetSelected}</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {t.common.uploadDatasetPrompt}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                onClick={() => setUploadMode('file')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                <UploadCloud className="w-4 h-4" />
                <span>{t.workspace.uploadFile}</span>
              </button>
              <button
                onClick={() => setUploadMode('paste')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <ClipboardPaste className="w-4 h-4" />
                <span>{t.workspace.pasteData}</span>
              </button>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-4">
          {/* Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
              {(
                [
                  ['editor', t.workspace.editorTab],
                  ['profile', t.workspace.profileTab],
                  ['quality', `${t.workspace.qualityTab} (${activeProfile?.issues.length ?? 0})`],
                  ['versions', `${t.workspace.versionsTab} (${versions.filter((v) => v.datasetId === activeDataset.id).length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    activeTab === key
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeVersion && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {hasUnsavedEdits && (
                  <span className="font-sans text-[11px] font-medium px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    Unsaved edits
                  </span>
                )}
                <span>
                  {activeVersion.label} · {activeRows.length} {t.common.rows} ×{' '}
                  {activeColumns.length} {t.common.columns}
                </span>
              </div>
            )}
          </div>

          {/* TAB 1: SPREADSHEET EDITOR */}
          {activeTab === 'editor' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
              {/* Editor Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleUndo}
                    disabled={undoStack.length === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-lg disabled:opacity-40"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>{t.workspace.undo}</span>
                  </button>
                  <button
                    onClick={handleRedo}
                    disabled={redoStack.length === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-lg disabled:opacity-40"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                    <span>{t.workspace.redo}</span>
                  </button>
                  <button
                    onClick={handleAddRow}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.workspace.addRow}</span>
                  </button>
                  <button
                    onClick={handleRemoveDuplicates}
                    className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {t.workspace.removeDuplicates}
                  </button>
                  <button
                    onClick={handleFillMissing}
                    className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {t.workspace.fillMissing}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => void handleSaveVersion('working')}
                    disabled={savingVersion}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{t.workspace.saveWorkingVersion}</span>
                  </button>
                  <button
                    onClick={() => void handleSaveVersion('cleaned')}
                    disabled={savingVersion}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t.workspace.saveCleanedVersion}</span>
                  </button>
                </div>
              </div>

              {/* Search & Add Column Row */}
              <div className="flex flex-col sm:flex-row gap-2 justify-between">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute top-2.5 start-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(0);
                    }}
                    placeholder={t.common.search}
                    className="w-full ps-8 pe-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <Columns className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="New column name"
                    className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                  <button
                    onClick={handleAddColumn}
                    className="px-2.5 py-1.5 text-xs font-medium bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 rounded-lg"
                  >
                    {t.workspace.addColumn}
                  </button>
                </div>
              </div>

              {/* Interactive Data Grid */}
              <div className="overflow-x-auto max-h-[540px] border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-950 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-2.5 py-2 text-center font-mono text-slate-400 w-10">#</th>
                      {activeColumns.map((col) => (
                        <th key={col} className="px-2.5 py-2 text-start font-semibold min-w-[140px]">
                          {renamingCol === col ? (
                            <div className="flex items-center gap-1">
                              <input
                                value={renameColVal}
                                onChange={(e) => setRenameColVal(e.target.value)}
                                className="w-24 px-1.5 py-0.5 text-xs border rounded bg-white dark:bg-slate-900"
                              />
                              <button
                                onClick={() => handleRenameColumn(col)}
                                className="text-emerald-600"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-1 group">
                              <button
                                onClick={() => {
                                  if (sortCol === col) setSortAsc((a) => !a);
                                  else {
                                    setSortCol(col);
                                    setSortAsc(true);
                                  }
                                }}
                                onDoubleClick={() => {
                                  setRenamingCol(col);
                                  setRenameColVal(col);
                                }}
                                title="Click to sort · Double-click to rename"
                                className="inline-flex items-center gap-1 truncate hover:text-blue-600"
                              >
                                <span className="truncate">{col}</span>
                                <ArrowDownUp className="w-3 h-3 text-slate-400 shrink-0" />
                              </button>
                              <button
                                onClick={() => handleDeleteColumn(col)}
                                title={`Delete column ${col}`}
                                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </th>
                      ))}
                      <th className="px-2 py-2 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pagedRows.map(({ row, originalIndex }) => (
                      <tr
                        key={originalIndex}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-2.5 py-1.5 text-center font-mono tabular-nums text-slate-400">
                          {originalIndex + 1}
                        </td>
                        {activeColumns.map((col) => (
                          <td key={col} className="px-1 py-0.5">
                            <input
                              type="text"
                              value={
                                row[col] === null || row[col] === undefined
                                  ? ''
                                  : String(row[col])
                              }
                              onChange={(e) =>
                                handleCellEdit(originalIndex, col, e.target.value)
                              }
                              onBlur={() => handleCellBlur(originalIndex, col)}
                              className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-transparent rounded hover:bg-slate-100/70 dark:hover:bg-slate-800/70 focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-blue-600"
                            />
                          </td>
                        ))}
                        <td className="px-2 py-1 text-center">
                          <button
                            onClick={() => handleDeleteRow(originalIndex)}
                            className="text-slate-400 hover:text-rose-600"
                            title="Delete row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono tabular-nums">
                  Showing {pagedRows.length} of {displayedRows.length} filtered records
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    className="px-2.5 py-1 border border-slate-200 dark:border-slate-800 rounded disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="font-mono tabular-nums">
                    {page + 1} / {totalPages}
                  </span>
                  <button
                    disabled={page + 1 >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                    className="px-2.5 py-1 border border-slate-200 dark:border-slate-800 rounded disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DATA PROFILE */}
          {activeTab === 'profile' && activeProfile && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-500">{t.common.rows}</div>
                  <div className="text-xl font-bold font-mono tabular-nums mt-1">
                    {activeProfile.rowCount.toLocaleString()}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-500">{t.common.columns}</div>
                  <div className="text-xl font-bold font-mono tabular-nums mt-1">
                    {activeProfile.columnCount}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-500">{t.common.completeness}</div>
                  <div className="text-xl font-bold font-mono tabular-nums mt-1">
                    {activeProfile.completenessScore}%
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-500">Candidate Keys</div>
                  <div className="text-xs font-mono mt-1.5 truncate">
                    {activeProfile.candidateKeys.join(', ') || 'None detected'}
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <h3 className="text-sm font-semibold mb-3">Column Schema & Types</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <tr>
                        <th className="py-2 text-start">Column</th>
                        <th className="py-2 text-start">Inferred Type</th>
                        <th className="py-2 text-end">Non-Null</th>
                        <th className="py-2 text-end">Missing</th>
                        <th className="py-2 text-end">Unique</th>
                        <th className="py-2 text-start ps-4">Sample Values</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {activeProfile.columns.map((c) => (
                        <tr key={c.name}>
                          <td className="py-2 font-sans font-medium">{c.name}</td>
                          <td className="py-2">{c.inferredType}</td>
                          <td className="py-2 text-end">{c.nonNullCount}</td>
                          <td className="py-2 text-end">{c.nullCount}</td>
                          <td className="py-2 text-end">{c.uniqueCount}</td>
                          <td className="py-2 ps-4 font-sans text-slate-500 truncate max-w-[260px]">
                            {c.sampleValues.map((v) => String(v)).join(', ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-semibold">Analytical Opportunities</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeProfile.opportunities.map((op, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800"
                    >
                      <div className="text-xs font-semibold">{op.title}</div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {op.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: QUALITY REVIEW & AI CLEANING */}
          {activeTab === 'quality' && activeProfile && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <div>
                  <h3 className="text-sm font-semibold">
                    Detected Issues ({activeProfile.issues.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Issues are never auto-applied. Review or request AI cleaning suggestions below.
                  </p>
                </div>
                <button
                  onClick={() => void handleGenerateAiSuggestions()}
                  disabled={loadingSuggestions}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {loadingSuggestions ? t.common.loading : t.workspace.runAiCleaning}
                  </span>
                </button>
              </div>

              {/* AI Cleaning Suggestions Review Table */}
              {suggestions.length > 0 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold">
                      AI Cleaning Suggestions (Requires Your Approval)
                    </h4>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          applySuggestionDecision(Array.from(selectedSuggestionIds), true)
                        }
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        {t.workspace.acceptSelected}
                      </button>
                      <button
                        onClick={() =>
                          applySuggestionDecision(Array.from(selectedSuggestionIds), false)
                        }
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                      >
                        {t.workspace.rejectSelected}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {suggestions.map((s) => (
                      <div
                        key={s.id}
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            disabled={s.status !== 'pending'}
                            checked={selectedSuggestionIds.has(s.id)}
                            onChange={(e) => {
                              setSelectedCleaningSuggestionIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(s.id);
                                else next.delete(s.id);
                                return Array.from(next);
                              });
                            }}
                            className="mt-1"
                          />
                          <div className="space-y-1">
                            <div className="font-semibold">
                              Row {s.rowIndex} · {s.column} ·{' '}
                              <span className="font-mono text-rose-600 line-through">
                                {String(s.originalValue ?? '(empty)')}
                              </span>{' '}
                              →{' '}
                              <span className="font-mono text-emerald-600">
                                {String(s.suggestedValue ?? '')}
                              </span>
                            </div>
                            <div className="text-slate-600 dark:text-slate-300">
                              {s.explanation} ({s.reason})
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {s.status === 'pending' ? (
                            <>
                              <button
                                onClick={() => applySuggestionDecision([s.id], true)}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white font-medium"
                              >
                                {t.workspace.accept}
                              </button>
                              <button
                                onClick={() => applySuggestionDecision([s.id], false)}
                                className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700"
                              >
                                {t.workspace.reject}
                              </button>
                            </>
                          ) : (
                            <span className="font-medium capitalize text-slate-500">
                              {s.status}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Deterministic Quality Issues */}
              <div className="space-y-2">
                {activeProfile.issues.length === 0 ? (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center text-xs text-emerald-600">
                    No structural quality issues detected in this dataset version.
                  </div>
                ) : (
                  activeProfile.issues.map((issue) => (
                    <div
                      key={issue.id}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>
                            {issue.issueType.replace(/_/g, ' ')} · {issue.affectedColumn}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-slate-500">
                          {issue.affectedCount} record(s) · {Math.round(issue.confidence * 100)}% confidence
                        </span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300">
                        {issue.suggestedCorrection}
                      </p>
                      <div className="text-[11px] font-mono text-slate-500">
                        Examples:{' '}
                        {issue.exampleRecords
                          .map((ex) => `Row ${ex.rowIndex}: ${String(ex.value ?? 'null')}`)
                          .join(' | ')}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: VERSION HISTORY */}
          {activeTab === 'versions' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600" />
                <span>Dataset Version History</span>
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {versions
                  .filter((v) => v.datasetId === activeDataset.id)
                  .map((v) => (
                    <div
                      key={v.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold">
                          {v.label} · <span className="capitalize">{v.kind}</span>
                          {activeVersion?.id === v.id ? ' (Loaded)' : ''}
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          {v.changeSummary} ·{' '}
                          <span className="font-mono tabular-nums">
                            {v.rowCount} rows × {v.columnCount} cols
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {v.storagePath && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                            <Download className="w-3 h-3" />
                            Original Archived
                          </span>
                        )}
                        <button
                          onClick={() => {
                            void selectDataset(activeDataset.id, v.id).then(() => {
                              setActiveTab('editor');
                            });
                          }}
                          className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          Load Version
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      <CreateProjectModal
        open={showCreateProjectModal}
        onClose={() => setShowCreateProjectModal(false)}
        onCreated={() => {
          setPendingPreview(null);
          setUploadMode('file');
        }}
      />
    </div>
  );
};
