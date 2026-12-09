import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  Database,
  FileText,
  FolderKanban,
  Globe,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { CreateProjectModal } from './CreateProjectModal';
import type { LanguageCode } from '../shared/types';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    signOutUser,
    t,
    uiLanguage,
    setUiLanguage,
    theme,
    setTheme,
    projects,
    activeProject,
    setActiveProjectById,
    activeDataset,
    notifications,
    activeOperations,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [showCreateProjectModal, setShowCreateProjectModal] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/projects', label: t.nav.projects, icon: FolderKanban },
    { to: '/workspace', label: t.nav.workspace, icon: Database },
    { to: '/chat', label: t.nav.chat, icon: MessageSquare },
    { to: '/analyses', label: t.nav.analyses, icon: TrendingUp },
    { to: '/visualizations', label: t.nav.visualizations, icon: BarChart3 },
    { to: '/decisions', label: t.nav.decisions, icon: Lightbulb },
    { to: '/reports', label: t.nav.reports, icon: FileText },
    { to: '/settings', label: t.nav.settings, icon: Settings },
  ];

  const currentNav = navItems.find((n) => n.to === location.pathname) || navItems[0];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800">
      {/* Brand */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
          {t.brandName}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
          {t.tagline}
        </p>
      </div>

      {/* Active Project Selector */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t.nav.projects}
          </label>
          <button
            type="button"
            onClick={() => setShowCreateProjectModal(true)}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60 transition-colors"
          >
            <Plus className="w-3 h-3" />
            <span>{t.projects.newProject}</span>
          </button>
        </div>
        <select
          value={activeProject?.id || ''}
          onChange={(e) => {
            setActiveProjectById(e.target.value || null);
          }}
          className="w-full px-2.5 py-1.5 text-xs font-medium bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
        >
          {projects.length === 0 && <option value="">{t.common.noProjectSelected}</option>}
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {activeDataset && (
          <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {activeDataset.name} ·{' '}
            <span className="font-mono tabular-nums">{activeDataset.rowCount}</span> {t.common.rows}
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer user card */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user?.displayName || 'User'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user?.email || ''}
            </div>
          </div>
          <button
            onClick={() => void signOutUser()}
            title={t.auth.signOut}
            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3 end-3 p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-4 lg:px-6 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ms-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNav.label}
              </span>
              {activeProject && (
                <>
                  <span className="text-slate-400" aria-hidden="true">
                    /
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                    {activeProject.name}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Language Switcher */}
            <div className="flex items-center gap-1 border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1 bg-slate-50 dark:bg-slate-950">
              <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <select
                aria-label={t.common.language}
                value={uiLanguage}
                onChange={(e) => void setUiLanguage(e.target.value as LanguageCode)}
                className="text-xs font-medium bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="en">EN</option>
                <option value="ar">العربية</option>
                <option value="hi">हिन्दी</option>
                <option value="ur">اردو</option>
              </select>
            </div>

            {/* Theme Switch */}
            <button
              onClick={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? t.common.lightTheme : t.common.darkTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setAccountMenuOpen(false);
                }}
                aria-label={t.common.notifications}
                className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-[16px] h-4 px-1 text-[10px] font-mono font-semibold bg-amber-600 text-white rounded flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-3 z-50">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                    {t.common.notifications}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{t.common.noNotifications}</span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(n.route);
                          }}
                          className="w-full text-start p-2 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          {n.message}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Account Menu */}
            <div className="relative">
              <button
                onClick={() => {
                  setAccountMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 ps-1 pe-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded object-cover"
                  />
                ) : (
                  <div className="w-6 h-6 rounded bg-blue-600 text-white text-xs font-semibold flex items-center justify-center">
                    {(user?.displayName || 'U').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <span className="hidden sm:inline text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[120px] truncate">
                  {user?.displayName || 'Account'}
                </span>
              </button>

              {accountMenuOpen && (
                <div className="absolute end-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-2 z-50">
                  <div className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 mb-1">
                    <div className="text-xs font-semibold truncate">{user?.displayName}</div>
                    <div className="text-[11px] text-slate-500 truncate">{user?.email}</div>
                  </div>
                  <button
                    onClick={() => {
                      setAccountMenuOpen(false);
                      navigate('/settings');
                    }}
                    className="w-full text-start px-2.5 py-1.5 text-xs rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {t.nav.settings}
                  </button>
                  <button
                    onClick={() => void signOutUser()}
                    className="w-full text-start px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    {t.auth.signOut}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active Background Operations Bar (visible only while user-initiated operations run) */}
        {activeOperations.length > 0 && (
          <div className="bg-blue-50/90 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-900 px-4 lg:px-6 py-2 flex flex-wrap items-center gap-3">
            {activeOperations.map((op) => (
              <button
                key={op.id}
                type="button"
                onClick={() => navigate(op.route)}
                className="inline-flex items-center gap-2 text-xs font-medium text-blue-800 dark:text-blue-200 hover:underline"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-blue-600 dark:text-blue-400" />
                <span className="truncate max-w-[320px]">{op.label}</span>
                {typeof op.progress === 'number' && (
                  <span className="font-mono tabular-nums text-[11px] text-blue-700 dark:text-blue-300">
                    {op.progress}%
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Page Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      <CreateProjectModal
        open={showCreateProjectModal}
        onClose={() => setShowCreateProjectModal(false)}
        onCreated={() => {
          setMobileMenuOpen(false);
          navigate('/workspace?upload=1');
        }}
      />
    </div>
  );
};
