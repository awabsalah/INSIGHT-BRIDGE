import React from 'react';
import { BarChart3, Database, FileText, Globe, Lock, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { LanguageCode } from '../shared/types';

export const LoginPage: React.FC = () => {
  const { t, signInWithGoogle, signingIn, authError, uiLanguage, setUiLanguage, theme, setTheme } =
    useApp();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-8">
        <div className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          {t.brandName}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5 bg-slate-50 dark:bg-slate-950">
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={uiLanguage}
              onChange={(e) => void setUiLanguage(e.target.value as LanguageCode)}
              className="text-xs font-medium bg-transparent focus:outline-none"
            >
              <option value="en">English</option>
              <option value="ar">العربية</option>
              <option value="hi">हिन्दी</option>
              <option value="ur">اردو</option>
            </select>
          </div>
          <button
            onClick={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Split */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
            {t.brandName} · {t.tagline}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
            {t.auth.signInTitle}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            {t.auth.signInSubtitle}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1.5">
              <Database className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <div className="text-sm font-semibold">Deterministic Engine</div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Validated statistics, correlations, anomalies, and time-series checks.
              </p>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1.5">
              <BarChart3 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <div className="text-sm font-semibold">Audience Reports</div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tailored PDF & multi-sheet Excel exports in 4 languages.
              </p>
            </div>
            <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <div className="text-sm font-semibold">User Control</div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Original files preserved; every AI edit or action requires your approval.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Private Workspace Authentication</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t.auth.privateWorkspaceNotice}
              </p>
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                {authError}
              </div>
            )}

            <button
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>{signingIn ? t.auth.signingIn : t.auth.signInButton}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
