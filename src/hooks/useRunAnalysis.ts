import { useApp } from '../contexts/AppContext';

export function useRunAnalysis() {
  const {
    user,
    activeProject,
    activeDataset,
    activeVersion,
    activeRows,
    analysisTask,
    runFullAnalysis,
    clearAnalysisErrors,
  } = useApp();

  const canRun = Boolean(
    user && activeProject && activeDataset && activeVersion && activeRows.length > 0
  );

  return {
    runFullAnalysis,
    running: analysisTask.running,
    canRun,
    errorMsg: analysisTask.errorMsg,
    aiWarning: analysisTask.aiWarning,
    clearAnalysisErrors,
  };
}
