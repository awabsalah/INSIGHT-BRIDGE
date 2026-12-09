import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Edit3,
  Lightbulb,
  Play,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useRunAnalysis } from '../hooks/useRunAnalysis';
import {
  deleteRecommendationRecord,
  updateRecommendationAndLogDecision,
} from '../services/firestoreService';
import type { RecommendationRecord } from '../shared/types';

export const DecisionsPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    t,
    activeProject,
    activeDataset,
    activeAnalysis,
    recommendations,
    decisions,
    refreshWorkspace,
    alternativesTask,
    runGenerateAlternatives,
    clearAlternativesError,
  } = useApp();

  const {
    runFullAnalysis,
    running: runningAnalysis,
    canRun: canRunAnalysis,
    errorMsg: analysisError,
    aiWarning,
  } = useRunAnalysis();

  const [tab, setTab] = useState<'suggested' | 'decided' | 'audit'>('suggested');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNextSteps, setEditNextSteps] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const generatingAltFor = alternativesTask.generatingForId;
  const suggested = recommendations.filter((r) => r.status === 'suggested');
  const reviewed = recommendations.filter((r) => r.status !== 'suggested');

  const handleDecision = async (
    rec: RecommendationRecord,
    action: 'approved' | 'rejected' | 'modified',
    updates?: Partial<RecommendationRecord>
  ) => {
    if (!user || !activeProject) return;
    setErrorMsg(null);
    clearAlternativesError();
    try {
      await updateRecommendationAndLogDecision({
        uid: user.uid,
        projectId: activeProject.id,
        recommendation: rec,
        action,
        updates: {
          ...updates,
          userNotes: notesDraft[rec.id] ?? updates?.userNotes ?? rec.userNotes,
        },
      });
      setEditingId(null);
      await refreshWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save decision.');
    }
  };

  const handleGenerateAlternatives = async (rec: RecommendationRecord) => {
    setErrorMsg(null);
    clearAlternativesError();
    await runGenerateAlternatives(rec);
  };

  if (!activeProject) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
        {t.common.selectProjectPrompt}
      </div>
    );
  }

  const listToRender = tab === 'suggested' ? suggested : reviewed;
  const combinedError = errorMsg || alternativesTask.errorMsg || analysisError;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.decisions.title}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t.decisions.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canRunAnalysis ? (
            <button
              type="button"
              onClick={() => void runFullAnalysis()}
              disabled={runningAnalysis}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningAnalysis ? t.analyses.running : t.analyses.runAnalysis}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/workspace?upload=1')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{t.workspace.uploadFile}</span>
            </button>
          )}
        </div>
      </div>

      {activeAnalysis?.isStale && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{t.common.outdatedWarning}</span>
          </div>
          {canRunAnalysis && (
            <button
              type="button"
              onClick={() => void runFullAnalysis()}
              disabled={runningAnalysis}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-60 shrink-0"
            >
              <Play className="w-3 h-3" />
              <span>{runningAnalysis ? t.analyses.running : t.analyses.runAnalysis}</span>
            </button>
          )}
        </div>
      )}

      {combinedError && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {combinedError}
        </div>
      )}

      {aiWarning && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
          {aiWarning}
        </div>
      )}

      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg w-fit">
        {(
          [
            ['suggested', `${t.decisions.suggestedTab} (${suggested.length})`],
            ['decided', `${t.decisions.decidedTab} (${reviewed.length})`],
            ['audit', `${t.decisions.auditLogTab} (${decisions.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === key
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'audit' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          {decisions.length === 0 ? (
            <p className="text-xs text-slate-500">{t.decisions.noDecisionsYet}</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {decisions.map((d) => (
                <div key={d.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold">{d.title}</div>
                    {d.notes && (
                      <div className="text-slate-500 mt-0.5">
                        {t.decisions.notes}: {d.notes}
                      </div>
                    )}
                  </div>
                  <span className="capitalize font-medium text-blue-600 dark:text-blue-400">
                    {t.decisions.statuses[d.actionTaken] || d.actionTaken}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : listToRender.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <Lightbulb className="w-7 h-7 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold">
            {tab === 'suggested'
              ? t.decisions.noPendingTitle
              : t.decisions.noReviewedTitle}
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {activeDataset ? t.decisions.emptyDesc : t.common.uploadDatasetPrompt}
          </p>
          {tab === 'suggested' && (
            <div className="pt-1">
              {canRunAnalysis ? (
                <button
                  type="button"
                  onClick={() => void runFullAnalysis()}
                  disabled={runningAnalysis}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{runningAnalysis ? t.analyses.running : t.analyses.runAnalysis}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/workspace?upload=1')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>{t.workspace.uploadFile}</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {listToRender.map((rec) => {
            const isEditing = editingId === rec.id;
            return (
              <div
                key={rec.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-semibold border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-950"
                    />
                    <textarea
                      rows={2}
                      value={editNextSteps}
                      onChange={(e) => setEditNextSteps(e.target.value)}
                      placeholder={t.decisions.nextStepsLabel}
                      className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-950"
                    />
                    <textarea
                      rows={2}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder={t.decisions.notes}
                      className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-950"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          void handleDecision(rec, 'modified', {
                            title: editTitle,
                            nextSteps: editNextSteps,
                            userNotes: editNotes,
                          })
                        }
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white"
                      >
                        {t.decisions.saveModification}
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="px-3.5 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg"
                      >
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-medium text-slate-500">
                          {t.decisions.priority}: {t.decisions.priorities[rec.priority] || rec.priority} ·{' '}
                          {t.decisions.statusLabel}: {t.decisions.statuses[rec.status] || rec.status}
                        </div>
                        <h3 className="text-base font-semibold mt-0.5">{rec.title}</h3>
                      </div>
                      <button
                        onClick={() =>
                          void deleteRecommendationRecord(rec.id).then(() => refreshWorkspace())
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-600 self-start"
                        title={t.common.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 space-y-1">
                        <div className="font-semibold">{t.decisions.supportingFindingLabel}</div>
                        <p className="text-slate-600 dark:text-slate-300">{rec.supportingFinding}</p>
                        <div className="font-semibold pt-1">{t.decisions.evidence}</div>
                        <p className="font-mono text-[11px] text-slate-500">{rec.evidence}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 space-y-1">
                        <div>
                          <strong>{t.decisions.benefitLabel}:</strong> {rec.potentialBenefit || '—'}
                        </div>
                        <div>
                          <strong>{t.decisions.riskLabel}:</strong> {rec.potentialRisk || '—'}
                        </div>
                        <div>
                          <strong>{t.decisions.assumptionsLabel}:</strong> {rec.assumptions || '—'}
                        </div>
                        <div>
                          <strong>{t.decisions.nextStepsLabel}:</strong> {rec.nextSteps || '—'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <input
                        type="text"
                        value={notesDraft[rec.id] ?? rec.userNotes ?? ''}
                        onChange={(e) =>
                          setNotesDraft((prev) => ({ ...prev, [rec.id]: e.target.value }))
                        }
                        placeholder={t.decisions.notesPlaceholder}
                        className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => void handleDecision(rec, 'approved')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t.decisions.approve}</span>
                        </button>
                        <button
                          onClick={() => void handleDecision(rec, 'rejected')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-300 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{t.decisions.reject}</span>
                        </button>
                        <button
                          onClick={() => {
                            setEditingId(rec.id);
                            setEditTitle(rec.title);
                            setEditNextSteps(rec.nextSteps || '');
                            setEditNotes(notesDraft[rec.id] ?? rec.userNotes ?? '');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{t.decisions.edit}</span>
                        </button>
                        <button
                          onClick={() => void handleGenerateAlternatives(rec)}
                          disabled={generatingAltFor === rec.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-blue-600/40 text-blue-600 dark:text-blue-400 disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {generatingAltFor === rec.id
                              ? t.common.loading
                              : t.decisions.alternatives}
                          </span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
