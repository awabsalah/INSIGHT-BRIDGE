/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './contexts/AppContext';
import { AnalysesPage } from './pages/AnalysesPage';
import { ChatPage } from './pages/ChatPage';
import { DashboardPage } from './pages/DashboardPage';
import { DataWorkspacePage } from './pages/DataWorkspacePage';
import { DecisionsPage } from './pages/DecisionsPage';
import { LoginPage } from './pages/LoginPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { VisualizationsPage } from './pages/VisualizationsPage';

const ProtectedWorkspace: React.FC = () => {
  const { authReady, user, t } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/workspace" element={<DataWorkspacePage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/analyses" element={<AnalysesPage />} />
        <Route path="/visualizations" element={<VisualizationsPage />} />
        <Route path="/decisions" element={<DecisionsPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <HashRouter>
          <ProtectedWorkspace />
        </HashRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
