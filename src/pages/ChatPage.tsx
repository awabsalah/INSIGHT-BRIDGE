import React, { useEffect, useRef, useState } from 'react';
import { BarChart3, CheckCircle2, MessageSquarePlus, Send } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { apiPostJson } from '../lib/apiClient';
import {
  createOrLoadConversation,
  loadConversationMessages,
  saveChatMessage,
  saveVisualization,
} from '../services/firestoreService';
import type {
  ChatMessageRecord,
  SuggestedChartSpec,
  VerifiedCalculationNote,
} from '../shared/types';

const SUGGESTED_QUESTIONS = [
  'What are the most important findings in this dataset?',
  'Which category performed best and what is its average?',
  'Identify unusual patterns or statistical anomalies.',
  'What risks or data gaps should I investigate?',
  'Generate a chart showing the main breakdown.',
];

export const ChatPage: React.FC = () => {
  const {
    user,
    t,
    activeProject,
    datasets,
    activeDataset,
    activeVersion,
    activeColumns,
    activeRows,
    conversations,
    selectDataset,
    refreshWorkspace,
  } = useApp();

  const [selectedConvoId, setSelectedConvoId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedChartMsgId, setSavedChartMsgId] = useState<string | null>(null);
  const skipNextLoadForConvoRef = useRef<string | null>(null);

  const mergeUniqueMessages = (list: ChatMessageRecord[], additions: ChatMessageRecord[]) => {
    const map = new Map<string, ChatMessageRecord>();
    for (const item of list) map.set(item.id, item);
    for (const item of additions) map.set(item.id, item);
    return Array.from(map.values());
  };

  useEffect(() => {
    if (conversations.length > 0 && !selectedConvoId) {
      setSelectedConvoId(conversations[0].id);
    }
  }, [conversations, selectedConvoId]);

  useEffect(() => {
    if (!user || !selectedConvoId) {
      setMessages([]);
      return;
    }
    if (skipNextLoadForConvoRef.current === selectedConvoId) {
      skipNextLoadForConvoRef.current = null;
      return;
    }
    let cancelled = false;
    void loadConversationMessages(user.uid, selectedConvoId).then((loaded) => {
      if (!cancelled) {
        setMessages((prev) => mergeUniqueMessages([], loaded.length > 0 ? loaded : prev));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user, selectedConvoId]);

  const handleNewConversation = async () => {
    if (!user || !activeProject || !activeDataset) return;
    const conv = await createOrLoadConversation(
      user.uid,
      activeProject.id,
      activeDataset.id,
      `${activeDataset.name} Chat`
    );
    await refreshWorkspace();
    setSelectedConvoId(conv.id);
    setMessages([]);
  };

  const handleSend = async (questionText?: string) => {
    const q = (questionText ?? input).trim();
    if (!q || !user || !activeProject || !activeDataset || sending) return;

    setSending(true);
    setErrorMsg(null);
    if (!questionText) setInput('');

    try {
      let convoId = selectedConvoId;
      if (!convoId) {
        const conv = await createOrLoadConversation(
          user.uid,
          activeProject.id,
          activeDataset.id,
          q.slice(0, 60)
        );
        convoId = conv.id;
        skipNextLoadForConvoRef.current = convoId;
        setSelectedConvoId(convoId);
      }

      const userMsg = await saveChatMessage({
        uid: user.uid,
        projectId: activeProject.id,
        conversationId: convoId,
        role: 'user',
        content: q,
      });
      setMessages((prev) => mergeUniqueMessages(prev, [userMsg]));

      const historyPayload = mergeUniqueMessages(messages, [userMsg]).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await apiPostJson<{
        answer: string;
        verifiedCalculations: VerifiedCalculationNote[];
        suggestedChart?: SuggestedChartSpec;
      }>('/api/chat/ask', {
        question: q,
        history: historyPayload,
        datasetName: activeDataset.name,
        columns: activeColumns,
        rows: activeRows,
      });

      const assistantMsg = await saveChatMessage({
        uid: user.uid,
        projectId: activeProject.id,
        conversationId: convoId,
        role: 'assistant',
        content: res.answer,
        verifiedCalculations: res.verifiedCalculations,
        suggestedChart: res.suggestedChart,
      });

      setMessages((prev) => mergeUniqueMessages(prev, [assistantMsg]));
      await refreshWorkspace();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSaveSuggestedChart = async (msgId: string, spec: SuggestedChartSpec) => {
    if (!user || !activeProject || !activeDataset || !activeVersion) return;
    await saveVisualization({
      ownerId: user.uid,
      projectId: activeProject.id,
      datasetId: activeDataset.id,
      datasetVersionId: activeVersion.id,
      title: spec.title,
      chartType: spec.chartType,
      xColumn: spec.xColumn,
      yColumn: spec.yColumn || '',
      aggregation: spec.aggregation,
      includeInReport: false,
    });
    setSavedChartMsgId(msgId);
    await refreshWorkspace();
  };

  if (!activeProject || !activeDataset) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
        {!activeProject ? t.common.selectProjectPrompt : t.common.uploadDatasetPrompt}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-8.5rem)] min-h-[540px]">
      {/* Left Conversations Sidebar */}
      <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col gap-3">
        <button
          onClick={() => void handleNewConversation()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>{t.chat.newConversation}</span>
        </button>

        {datasets.length > 1 && (
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Dataset Context</label>
            <select
              value={activeDataset.id}
              onChange={(e) => void selectDataset(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-1">
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedConvoId(c.id)}
              className={`w-full text-start px-3 py-2 rounded-lg text-xs truncate transition-colors ${
                selectedConvoId === c.id
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-medium'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {c.title}
            </button>
          ))}
        </div>
      </div>

      {/* Main Chat Viewport */}
      <div className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h1 className="text-base font-semibold">{t.chat.title}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.chat.subtitle}</p>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 py-4">
              <div className="text-xs font-medium text-slate-500">{t.chat.suggestedQuestions}</div>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_QUESTIONS.map((sq) => (
                  <button
                    key={sq}
                    onClick={() => void handleSend(sq)}
                    className="text-start px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-600/50 transition-colors"
                  >
                    {sq}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {m.content}
                </div>

                {m.verifiedCalculations && m.verifiedCalculations.length > 0 && (
                  <div className="mt-1.5 max-w-[85%] text-[11px] text-slate-500 dark:text-slate-400 font-mono space-y-0.5">
                    <div className="font-sans font-semibold text-emerald-600 dark:text-emerald-400">
                      {t.chat.verifiedCalculations}:
                    </div>
                    {m.verifiedCalculations.map((vc, i) => (
                      <div key={i} className="truncate">
                        {vc.operation}({JSON.stringify(vc.parameters)}) → {vc.resultSummary}
                      </div>
                    ))}
                  </div>
                )}

                {m.suggestedChart && (
                  <div className="mt-2">
                    <button
                      onClick={() => void handleSaveSuggestedChart(m.id, m.suggestedChart!)}
                      disabled={savedChartMsgId === m.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-blue-600/40 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                    >
                      {savedChartMsgId === m.id ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Saved to Visualizations</span>
                        </>
                      ) : (
                        <>
                          <BarChart3 className="w-3.5 h-3.5" />
                          <span>
                            {t.chat.addSuggestedChart}: "{m.suggestedChart.title}"
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
          {sending && (
            <div className="text-xs text-slate-500">
              Executing analytical calculations and generating grounded response...
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mx-5 mb-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.chat.placeholder}
            disabled={sending}
            className="flex-1 px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t.chat.send}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
