import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Database,
  FileText,
  FolderPlus,
  Lightbulb,
  MessageSquare,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { CreateProjectModal } from '../components/CreateProjectModal';

export const DashboardPage: React.FC = () => {
  const {
    t,
    projects,
    activeProject,
    setActiveProjectById,
    datasets,
    activeDataset,
    activeProfile,
    analyses,
    visualizations,
    recommendations,
    reports,
    activities,
    workspaceLoading,
  } = useApp();
  const navigate = useNavigate();
  const [showCreateProjectModal, setShowCreateProjectModal] = useState(false);

  if (!activeProject) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
        <FolderPlus className="w-8 h-8 text-blue-600 dark:text-blue-400 mx-auto" />
        <h2 className="text-lg font-semibold">{t.common.noProjectSelected}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {t.common.selectProjectPrompt}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            onClick={() => setShowCreateProjectModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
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
              className="px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="">{t.projects.existingProjects}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => navigate('/projects')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <span>{t.nav.projects}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <CreateProjectModal
          open={showCreateProjectModal}
          onClose={() => setShowCreateProjectModal(false)}
          onCreated={() => navigate('/workspace?upload=1')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {activeProject.name}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {activeProject.description || t.tagline}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowCreateProjectModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.projects.newProject}</span>
          </button>
          <button
            onClick={() => navigate('/workspace?upload=1')}
            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            {t.workspace.uploadFile}
          </button>
          <button
            onClick={() => navigate('/analyses')}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            {t.analyses.runAnalysis}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.projects.datasetsCount}</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1">{datasets.length}</div>
          <div className="text-xs text-slate-500 mt-1 truncate">
            {activeDataset ? `${activeDataset.rowCount.toLocaleString()} ${t.common.rows}` : t.common.noDatasetSelected}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.common.completeness}</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1">
            {activeProfile ? `${activeProfile.completenessScore}%` : '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {activeProfile ? `${activeProfile.issues.length} ${t.common.issues}` : t.common.noDatasetSelected}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.nav.analyses}</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1">{analyses.length}</div>
          <div className="text-xs text-slate-500 mt-1">
            {visualizations.length} {t.nav.visualizations}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">{t.nav.reports}</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1">{reports.length}</div>
          <div className="text-xs text-slate-500 mt-1">
            {recommendations.filter((r) => r.status === 'approved').length} approved decisions
          </div>
        </div>
      </div>

      {/* Empty Dataset CTA if none yet */}
      {!workspaceLoading && datasets.length === 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold">{t.common.noDatasetSelected}</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.common.uploadDatasetPrompt}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/workspace')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors shrink-0"
          >
            {t.nav.workspace}
          </button>
        </div>
      )}

      {/* Quick Workflows & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Analytical Workflow
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { title: t.nav.workspace, desc: 'Upload, profile, clean, and version datasets', route: '/workspace', icon: Database },
              { title: t.nav.analyses, desc: 'Deterministic math + Gemini interpretation', route: '/analyses', icon: TrendingUp },
              { title: t.nav.chat, desc: 'Ask grounded questions on your records', route: '/chat', icon: MessageSquare },
              { title: t.nav.visualizations, desc: 'Build interactive charts from real rows', route: '/visualizations', icon: BarChart3 },
              { title: t.nav.decisions, desc: 'Approve, modify, or reject recommendations', route: '/decisions', icon: Lightbulb },
              { title: t.nav.reports, desc: 'Multi-audience reports & PDF/Excel/PPTX exports', route: '/reports', icon: FileText },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.route}
                  onClick={() => navigate(item.route)}
                  className="text-start p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-600/50 dark:hover:border-blue-500/50 transition-colors flex items-start gap-3"
                >
                  <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.projects.recentActivity}
            </h2>
            <span className="text-xs text-slate-500 font-mono tabular-nums">
              {projects.length} project(s)
            </span>
          </div>

          {activities.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No activity recorded in this project yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {activities.slice(0, 8).map((act) => (
                <div key={act.id} className="py-2.5 text-xs">
                  <div className="font-medium text-slate-800 dark:text-slate-200">
                    {act.details}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {act.targetType} · {act.action.replace(/_/g, ' ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <CreateProjectModal
        open={showCreateProjectModal}
        onClose={() => setShowCreateProjectModal(false)}
        onCreated={() => navigate('/workspace?upload=1')}
      />
    </div>
  );
};
