import React from 'react';
import { Globe, LogOut, Moon, ShieldCheck, Sun, User } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { LanguageCode } from '../shared/types';

export const SettingsPage: React.FC = () => {
  const {
    user,
    t,
    uiLanguage,
    setUiLanguage,
    reportLanguage,
    setReportLanguage,
    theme,
    setTheme,
    signOutUser,
  } = useApp();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t.settings.title}</h1>
      </div>

      {/* Account Info */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>{t.settings.accountInfo}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <div className="text-slate-500">Display Name</div>
            <div className="font-medium mt-0.5">{user?.displayName || '—'}</div>
          </div>
          <div>
            <div className="text-slate-500">Verified Email</div>
            <div className="font-medium mt-0.5">{user?.email || '—'}</div>
          </div>
          <div className="sm:col-span-2">
            <div className="text-slate-500">Private Workspace UID</div>
            <div className="font-mono text-[11px] mt-0.5 text-slate-600 dark:text-slate-300">
              {user?.uid || '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Preferences */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>Language & Appearance</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">
              {t.settings.interfaceLanguage}
            </label>
            <select
              value={uiLanguage}
              onChange={(e) => void setUiLanguage(e.target.value as LanguageCode)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              <option value="en">English (LTR)</option>
              <option value="ar">العربية — Arabic (RTL)</option>
              <option value="hi">हिन्दी — Hindi (LTR)</option>
              <option value="ur">اردو — Urdu (RTL)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">
              {t.settings.defaultReportLanguage}
            </label>
            <select
              value={reportLanguage}
              onChange={(e) => void setReportLanguage(e.target.value as LanguageCode)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              <option value="en">English (LTR)</option>
              <option value="ar">العربية — Arabic (RTL)</option>
              <option value="hi">हिन्दी — Hindi (LTR)</option>
              <option value="ur">اردو — Urdu (RTL)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1.5">
            {t.settings.themePreference}
          </label>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
            <button
              onClick={() => void setTheme('light')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md ${
                theme === 'light'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>{t.common.lightTheme}</span>
            </button>
            <button
              onClick={() => void setTheme('dark')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md ${
                theme === 'dark'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-500'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>{t.common.darkTheme}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Security & Session */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>{t.settings.securityPrivacy}</span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {t.settings.privacySummary}
        </p>
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-medium">{t.settings.sessionManagement}</span>
          <button
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-rose-300 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.auth.signOut}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
