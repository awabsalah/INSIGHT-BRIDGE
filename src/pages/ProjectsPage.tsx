import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Edit3,
  FolderKanban,
  GitCompare,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { createProject, deleteProject, renameProject } from '../services/firestoreService';

export const ProjectsPage: React.FC = () => {
  const {
    user,
    t,
    projects,
    projectsLoading,
    activeProject,
    setActiveProjectById,
    refreshProjects,
    datasets,
    analyses,
    activities,
  } = useApp();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'name'>('recent');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [renameDesc, setRenameDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [compareLeftId, setCompareLeftId] = useState('');
  const [compareRightId, setCompareRightId] = useState('');

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
    );
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [projects, searchQuery, sortBy]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newName.trim()) return;
    setCreating(true);
    setErrorMsg(null);
    try {
      const created = await createProject(user.uid, newName, newDesc);
      await refreshProjects();
      setActiveProjectById(created.id);
      setNewName('');
      setNewDesc('');
      setShowCreateModal(false);
      navigate('/workspace');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setCreating(false);
    }
  };

  const handleRenameSubmit = async (projectId: string) => {
    if (!user || !renameText.trim()) return;
    setErrorMsg(null);
    try {
      await renameProject(user.uid, projectId, renameText, renameDesc);
      await refreshProjects();
      setRenamingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to rename project.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!user || !confirmDeleteId) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await deleteProject(user.uid, confirmDeleteId);
      if (activeProject?.id === confirmDeleteId) {
        setActiveProjectById(null);
      }
      await refreshProjects();
      setConfirmDeleteId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete project.');
    } finally {
      setDeleting(false);
    }
  };

  const leftAnalysis = analyses.find((a) => a.id === compareLeftId);
  const rightAnalysis = analyses.find((a) => a.id === compareRightId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.projects.title}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t.projects.subtitle}
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t.projects.newProject}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Search & Sort Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.common.search}
            className="w-full ps-9 pe-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
        </div>
        <button
          onClick={() => setSortBy((s) => (s === 'recent' ? 'name' : 'recent'))}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          <span>
            {t.common.sort}: {sortBy === 'recent' ? 'Recent' : 'A–Z'}
          </span>
        </button>
      </div>

      {/* Project List */}
      {projectsLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <FolderKanban className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-base font-semibold">{t.projects.emptyTitle}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {t.projects.emptyDesc}
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" />
            <span>{t.projects.newProject}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((proj) => {
            const isActive = activeProject?.id === proj.id;
            const isRenaming = renamingId === proj.id;

            return (
              <div
                key={proj.id}
                className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isActive
                    ? 'border-blue-600 dark:border-blue-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                {isRenaming ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                      type="text"
                      value={renameDesc}
                      onChange={(e) => setRenameDesc(e.target.value)}
                      placeholder={t.projects.description}
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-950"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => void handleRenameSubmit(proj.id)}
                        className="px-3 py-1 text-xs font-medium bg-blue-600 text-white rounded-md"
                      >
                        {t.common.save}
                      </button>
                      <button
                        onClick={() => setRenamingId(null)}
                        className="px-3 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-md"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {proj.name}
                      </h3>
                      <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 shrink-0">
                        {isActive ? 'Active' : proj.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 min-h-[32px]">
                      {proj.description || 'Private analytical workspace'}
                    </p>
                    <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {proj.datasetCount} {t.projects.datasetsCount} · {proj.analysisCount}{' '}
                      {t.projects.analysesCount}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={() => {
                      setActiveProjectById(proj.id);
                      navigate('/workspace');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90"
                  >
                    {t.common.open}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setRenamingId(proj.id);
                        setRenameText(proj.name);
                        setRenameDesc(proj.description || '');
                      }}
                      title={t.common.rename}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setConfirmDeleteId(proj.id)}
                      title={t.common.delete}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dataset & Analysis Period Comparison within Active Project */}
      {activeProject && (datasets.length > 0 || analyses.length >= 2) && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm font-semibold">
              Compare Datasets & Analysis Snapshots ({activeProject.name})
            </h2>
          </div>

          {analyses.length < 2 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Run at least 2 analyses across datasets or cleaned versions in this project to compare metrics side-by-side.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={compareLeftId}
                  onChange={(e) => setCompareLeftId(e.target.value)}
                  className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                >
                  <option value="">Select Baseline Analysis...</option>
                  {analyses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} (v{a.datasetVersionNumber})
                    </option>
                  ))}
                </select>
                <select
                  value={compareRightId}
                  onChange={(e) => setCompareRightId(e.target.value)}
                  className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                >
                  <option value="">Select Comparison Analysis...</option>
                  {analyses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} (v{a.datasetVersionNumber})
                    </option>
                  ))}
                </select>
              </div>

              {leftAnalysis && rightAnalysis && (
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-xs text-start">
                    <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-3 py-2 font-semibold text-start">Metric / Column</th>
                        <th className="px-3 py-2 font-semibold text-end">Baseline Mean</th>
                        <th className="px-3 py-2 font-semibold text-end">Comparison Mean</th>
                        <th className="px-3 py-2 font-semibold text-end">Delta</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {leftAnalysis.metricsSummary.numericStats.map((ls) => {
                        const rs = rightAnalysis.metricsSummary.numericStats.find(
                          (x) => x.column === ls.column
                        );
                        const delta = rs ? rs.mean - ls.mean : null;
                        return (
                          <tr key={ls.column}>
                            <td className="px-3 py-2 font-sans font-medium">{ls.column}</td>
                            <td className="px-3 py-2 text-end">{ls.mean.toLocaleString()}</td>
                            <td className="px-3 py-2 text-end">
                              {rs ? rs.mean.toLocaleString() : '—'}
                            </td>
                            <td className="px-3 py-2 text-end">
                              {delta !== null
                                ? `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}`
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {activities.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold mb-2">{t.projects.recentActivity}</div>
              <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                {activities.slice(0, 5).map((a) => (
                  <div key={a.id}>
                    {a.details}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-semibold">{t.projects.newProject}</h2>
            <div>
              <label className="block text-xs font-medium mb-1">{t.projects.projectName}</label>
              <input
                type="text"
                required
                maxLength={140}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Q4 Operations & Quality Review"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t.projects.description}</label>
              <textarea
                rows={3}
                maxLength={1000}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Scope, goals, or datasets included in this project..."
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60"
              >
                {creating ? t.common.loading : t.common.create}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-rose-600 dark:text-rose-400">
              {t.common.confirmDelete}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Deleting this project permanently removes its datasets, version snapshots, analyses, charts, chat conversations, decisions, and reports.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 text-xs font-medium border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={() => void handleDeleteConfirm()}
                disabled={deleting}
                className="px-4 py-2 text-xs font-semibold bg-rose-600 text-white rounded-lg hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? t.common.loading : t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
