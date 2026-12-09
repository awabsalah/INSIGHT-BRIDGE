import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { apiPostForm, apiPostJson, apiUploadAndParseFile } from '../lib/apiClient';
import {
  createDatasetWithOriginalVersion,
  createProject,
  createRecommendationRecord,
  loadProjects,
  loadProjectWorkspace,
  loadVersionRows,
  saveAnalysisAndRecommendations,
  saveAnalysisTranslation,
  saveGeneratedReport,
  syncUserProfileAndSettings,
  updateUserSettings,
  uploadFileToPrivateStorage,
} from '../services/firestoreService';
import { runDeterministicAnalysis } from '../shared/analyticalEngine';
import { profileDataset } from '../shared/profiler';
import { isRtlLanguage, TRANSLATIONS, type TranslationDictionary } from '../i18n/translations';
import type {
  ActivityRecord,
  AiInterpretationResult,
  AiRecommendationDraft,
  AnalysisRecord,
  CleaningSuggestion,
  ConversationRecord,
  CustomReportSectionRequest,
  DataRow,
  DatasetProfile,
  DatasetRecord,
  DatasetVersionRecord,
  DecisionRecord,
  LanguageCode,
  ParsedDatasetPayload,
  ProjectRecord,
  RecommendationRecord,
  ReportCoverPage,
  ReportDetailLevel,
  ReportRecord,
  ReportSection,
  ThemeMode,
  VisualizationRecord,
} from '../shared/types';

const LARGE_PAYLOAD_ROW_THRESHOLD = 1500;

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota/security exceptions in restricted environments
  }
}

export interface ActiveOperationBannerItem {
  id: string;
  label: string;
  route: string;
  progress?: number;
}

export interface WorkspaceTaskState {
  uploadMode: 'file' | 'paste' | null;
  lastFile: File | null;
  selectedSheet: string;
  pastedText: string;
  pasteDatasetName: string;
  pendingPreview: ParsedDatasetPayload | null;
  structureHint: string;
  importTargetMode: 'current' | 'new';
  importNewProjectName: string;
  uploading: boolean;
  uploadProgress: number;
  processingStatus: string | null;
  errorMsg: string | null;
  successMsg: string | null;
}

export interface CleaningTaskState {
  loading: boolean;
  suggestions: CleaningSuggestion[];
  selectedSuggestionIds: string[];
  errorMsg: string | null;
  successMsg: string | null;
}

export interface AnalysisTaskState {
  running: boolean;
  errorMsg: string | null;
  aiWarning: string | null;
  translating: boolean;
  translateError: string | null;
  translatedCache: Record<string, Partial<Record<LanguageCode, AiInterpretationResult>>>;
}

export interface AlternativesTaskState {
  generatingForId: string | null;
  errorMsg: string | null;
}

export interface ReportTaskState {
  generating: boolean;
  errorMsg: string | null;
  statusMsg: string | null;
  lastGeneratedReportId: string | null;
}

export interface GenerateReportsParams {
  audiences: string[];
  customAudienceDesc?: string;
  language: LanguageCode;
  reportTitle: string;
  reportingPeriod: string;
  detailLevel: ReportDetailLevel;
  requestedSections: string[];
  customSections: CustomReportSectionRequest[];
  customInstructions?: string;
  selectedVizIds: string[];
  coverPage?: ReportCoverPage;
}

interface AppContextValue {
  authReady: boolean;
  user: User | null;
  authError: string | null;
  signingIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;

  uiLanguage: LanguageCode;
  reportLanguage: LanguageCode;
  theme: ThemeMode;
  isRtl: boolean;
  t: TranslationDictionary;
  setUiLanguage: (lang: LanguageCode) => Promise<void>;
  setReportLanguage: (lang: LanguageCode) => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;

  projects: ProjectRecord[];
  projectsLoading: boolean;
  activeProject: ProjectRecord | null;
  setActiveProjectById: (projectId: string | null) => void;
  refreshProjects: () => Promise<void>;

  datasets: DatasetRecord[];
  versions: DatasetVersionRecord[];
  analyses: AnalysisRecord[];
  visualizations: VisualizationRecord[];
  recommendations: RecommendationRecord[];
  decisions: DecisionRecord[];
  reports: ReportRecord[];
  conversations: ConversationRecord[];
  activities: ActivityRecord[];
  workspaceLoading: boolean;
  refreshWorkspace: (preferredDatasetId?: string) => Promise<void>;

  activeDataset: DatasetRecord | null;
  activeVersion: DatasetVersionRecord | null;
  activeColumns: string[];
  activeRows: DataRow[];
  activeProfile: DatasetProfile | null;
  rowsLoading: boolean;
  hasUnsavedEdits: boolean;
  selectDataset: (datasetId: string, versionId?: string) => Promise<void>;
  setWorkingData: (columns: string[], rows: DataRow[]) => void;
  markDatasetSaved: () => void;

  activeAnalysis: AnalysisRecord | null;
  setActiveAnalysisId: (id: string | null) => void;
  notifications: Array<{ id: string; message: string; route: string }>;

  // Persistent background workflows across navigation
  workspaceTask: WorkspaceTaskState;
  setWorkspaceField: <K extends keyof WorkspaceTaskState>(key: K, value: WorkspaceTaskState[K]) => void;
  runFileParse: (file: File, sheetName?: string) => Promise<void>;
  runPdfOcr: () => Promise<void>;
  runAiRestructure: () => Promise<void>;
  runPasteParse: () => Promise<void>;
  runCommitImport: () => Promise<boolean>;

  cleaningTask: CleaningTaskState;
  setCleaningSuggestions: React.Dispatch<React.SetStateAction<CleaningSuggestion[]>>;
  setSelectedCleaningSuggestionIds: React.Dispatch<React.SetStateAction<string[]>>;
  runCleaningSuggestions: () => Promise<void>;

  analysisTask: AnalysisTaskState;
  runFullAnalysis: () => Promise<unknown>;
  runAnalysisTranslation: (
    analysisId: string,
    sourceAi: AiInterpretationResult,
    targetLang: LanguageCode,
    existingTranslations?: Partial<Record<LanguageCode, AiInterpretationResult>>
  ) => Promise<void>;
  clearAnalysisErrors: () => void;

  alternativesTask: AlternativesTaskState;
  runGenerateAlternatives: (rec: RecommendationRecord) => Promise<void>;
  clearAlternativesError: () => void;

  reportTask: ReportTaskState;
  runGenerateReports: (params: GenerateReportsParams) => Promise<ReportRecord[] | null>;
  clearReportTaskMessages: () => void;

  activeOperations: ActiveOperationBannerItem[];
}

const AppContext = createContext<AppContextValue | null>(null);

const INITIAL_WORKSPACE_TASK: WorkspaceTaskState = {
  uploadMode: null,
  lastFile: null,
  selectedSheet: '',
  pastedText: '',
  pasteDatasetName: 'Pasted Dataset',
  pendingPreview: null,
  structureHint: '',
  importTargetMode: 'current',
  importNewProjectName: '',
  uploading: false,
  uploadProgress: 0,
  processingStatus: null,
  errorMsg: null,
  successMsg: null,
};

const INITIAL_CLEANING_TASK: CleaningTaskState = {
  loading: false,
  suggestions: [],
  selectedSuggestionIds: [],
  errorMsg: null,
  successMsg: null,
};

const INITIAL_ANALYSIS_TASK: AnalysisTaskState = {
  running: false,
  errorMsg: null,
  aiWarning: null,
  translating: false,
  translateError: null,
  translatedCache: {},
};

const INITIAL_ALTERNATIVES_TASK: AlternativesTaskState = {
  generatingForId: null,
  errorMsg: null,
};

const INITIAL_REPORT_TASK: ReportTaskState = {
  generating: false,
  errorMsg: null,
  statusMsg: null,
  lastGeneratedReportId: null,
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [uiLanguage, setUiLanguageState] = useState<LanguageCode>(() => {
    const saved = safeStorageGet('ib_ui_lang');
    return saved && ['en', 'ar', 'hi', 'ur'].includes(saved) ? (saved as LanguageCode) : 'en';
  });
  const [reportLanguage, setReportLanguageState] = useState<LanguageCode>(() => {
    const saved = safeStorageGet('ib_rep_lang');
    return saved && ['en', 'ar', 'hi', 'ur'].includes(saved) ? (saved as LanguageCode) : 'en';
  });
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = safeStorageGet('ib_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() =>
    safeStorageGet('ib_active_project')
  );

  const [datasets, setDatasets] = useState<DatasetRecord[]>([]);
  const [versions, setVersions] = useState<DatasetVersionRecord[]>([]);
  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [visualizations, setVisualizations] = useState<VisualizationRecord[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationRecord[]>([]);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);

  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const [activeColumns, setActiveColumns] = useState<string[]>([]);
  const [activeRows, setActiveRows] = useState<DataRow[]>([]);
  const [activeProfile, setActiveProfile] = useState<DatasetProfile | null>(null);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [activeAnalysisId, setActiveAnalysisId] = useState<string | null>(null);
  const profileTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Persistent operation states
  const [workspaceTask, setWorkspaceTask] = useState<WorkspaceTaskState>(INITIAL_WORKSPACE_TASK);
  const [cleaningTask, setCleaningTask] = useState<CleaningTaskState>(INITIAL_CLEANING_TASK);
  const [analysisTask, setAnalysisTask] = useState<AnalysisTaskState>(INITIAL_ANALYSIS_TASK);
  const [alternativesTask, setAlternativesTask] =
    useState<AlternativesTaskState>(INITIAL_ALTERNATIVES_TASK);
  const [reportTask, setReportTask] = useState<ReportTaskState>(INITIAL_REPORT_TASK);

  const workspaceTaskRef = useRef(workspaceTask);
  workspaceTaskRef.current = workspaceTask;
  const activeProjectIdRef = useRef(activeProjectId);
  activeProjectIdRef.current = activeProjectId;
  const inFlightTranslationsRef = useRef<Set<string>>(new Set());

  // Sync HTML dir/lang and .dark class
  useEffect(() => {
    const root = document.documentElement;
    root.lang = uiLanguage;
    root.dir = isRtlLanguage(uiLanguage) ? 'rtl' : 'ltr';
    safeStorageSet('ib_ui_lang', uiLanguage);
  }, [uiLanguage]);

  useEffect(() => {
    safeStorageSet('ib_rep_lang', reportLanguage);
  }, [reportLanguage]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    safeStorageSet('ib_theme', theme);
  }, [theme]);

  // Firebase Auth listener with timeout/error fallback so static hosts never hang on Loading...
  useEffect(() => {
    const readyTimeout = setTimeout(() => {
      setAuthReady(true);
    }, 3500);

    const unsub = onAuthStateChanged(
      auth,
      async (nextUser) => {
        clearTimeout(readyTimeout);
        setUser(nextUser);
        setAuthReady(true);
        if (nextUser) {
          try {
            const prefs = await syncUserProfileAndSettings(nextUser);
            setUiLanguageState(prefs.uiLanguage);
            setReportLanguageState(prefs.reportLanguage);
            setThemeState(prefs.theme);
            setProjectsLoading(true);
            const projList = await loadProjects(nextUser.uid);
            setProjects(projList);
            setProjectsLoading(false);
            if (projList.length > 0) {
              const savedProj = safeStorageGet('ib_active_project');
              const match = projList.find((p) => p.id === savedProj);
              setActiveProjectId(match ? match.id : projList[0].id);
            }
          } catch (err) {
            setAuthError(err instanceof Error ? err.message : 'Failed to initialize workspace');
            setProjectsLoading(false);
          }
        } else {
          setProjects([]);
          setActiveProjectId(null);
          setDatasets([]);
          setVersions([]);
          setAnalyses([]);
          setVisualizations([]);
          setRecommendations([]);
          setDecisions([]);
          setReports([]);
          setConversations([]);
          setActivities([]);
          setActiveColumns([]);
          setActiveRows([]);
          setActiveProfile(null);
          setWorkspaceTask(INITIAL_WORKSPACE_TASK);
          setCleaningTask(INITIAL_CLEANING_TASK);
          setAnalysisTask(INITIAL_ANALYSIS_TASK);
          setAlternativesTask(INITIAL_ALTERNATIVES_TASK);
          setReportTask(INITIAL_REPORT_TASK);
        }
      },
      (err) => {
        clearTimeout(readyTimeout);
        setAuthError(err instanceof Error ? err.message : 'Authentication initialization failed.');
        setAuthReady(true);
      }
    );
    return () => {
      clearTimeout(readyTimeout);
      unsub();
    };
  }, []);

  const refreshProjects = useCallback(async () => {
    if (!user) return;
    setProjectsLoading(true);
    try {
      const list = await loadProjects(user.uid);
      setProjects(list);
    } finally {
      setProjectsLoading(false);
    }
  }, [user]);

  const selectDataset = useCallback(
    async (datasetId: string, versionId?: string) => {
      if (!user) return;
      const ds = datasets.find((d) => d.id === datasetId);
      const targetVersionId = versionId || ds?.activeVersionId;
      setActiveDatasetId(datasetId);
      setHasUnsavedEdits(false);
      if (!targetVersionId) {
        setActiveVersionId(null);
        setActiveColumns([]);
        setActiveRows([]);
        setActiveProfile(null);
        return;
      }
      setActiveVersionId(targetVersionId);
      setRowsLoading(true);
      try {
        const ver = versions.find((v) => v.id === targetVersionId);
        const loadedRows = await loadVersionRows(user.uid, targetVersionId);
        const verCols = ver?.columns && ver.columns.length > 0 ? ver.columns.map((c) => c.name) : null;
        const cols = verCols ?? (loadedRows[0] ? Object.keys(loadedRows[0]) : []);
        setActiveColumns(cols);
        setActiveRows(loadedRows);
        setActiveProfile(profileDataset(cols, loadedRows));
      } finally {
        setRowsLoading(false);
      }
    },
    [user, datasets, versions]
  );

  const refreshWorkspace = useCallback(
    async (preferredDatasetId?: string) => {
      const targetProjId = activeProjectIdRef.current;
      if (!user || !targetProjId) return;
      setWorkspaceLoading(true);
      try {
        const data = await loadProjectWorkspace(user.uid, targetProjId);
        setDatasets(data.datasets);
        setVersions(data.versions);
        setAnalyses(data.analyses);
        setVisualizations(data.visualizations);
        setRecommendations(data.recommendations);
        setDecisions(data.decisions);
        setReports(data.reports);
        setConversations(data.conversations);
        setActivities(data.activities);

        const firstDataset = data.datasets[0] || null;
        if (firstDataset) {
          const desiredId = preferredDatasetId ?? activeDatasetId;
          const targetDs =
            (desiredId ? data.datasets.find((d) => d.id === desiredId) : undefined) || firstDataset;
          setActiveDatasetId(targetDs.id);
          const verId = targetDs.activeVersionId;
          setActiveVersionId(verId);
          setRowsLoading(true);
          try {
            const loadedRows = await loadVersionRows(user.uid, verId);
            const ver = data.versions.find((v) => v.id === verId);
            const verCols =
              ver?.columns && ver.columns.length > 0 ? ver.columns.map((c) => c.name) : null;
            const cols = verCols ?? (loadedRows[0] ? Object.keys(loadedRows[0]) : []);
            setActiveColumns(cols);
            setActiveRows(loadedRows);
            setActiveProfile(profileDataset(cols, loadedRows));
            setHasUnsavedEdits(false);
          } finally {
            setRowsLoading(false);
          }
        } else {
          setActiveDatasetId(null);
          setActiveVersionId(null);
          setActiveColumns([]);
          setActiveRows([]);
          setActiveProfile(null);
          setHasUnsavedEdits(false);
        }

        if (data.analyses.length > 0) {
          setActiveAnalysisId((prev) =>
            prev && data.analyses.some((a) => a.id === prev) ? prev : data.analyses[0].id
          );
        } else {
          setActiveAnalysisId(null);
        }
      } finally {
        setWorkspaceLoading(false);
      }
    },
    [user, activeDatasetId]
  );

  useEffect(() => {
    if (user && activeProjectId) {
      safeStorageSet('ib_active_project', activeProjectId);
      void refreshWorkspace();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, activeProjectId]);

  const setActiveProjectById = useCallback(
    (projectId: string | null) => {
      if (projectId && projectId === activeProjectId) {
        if (!activeDatasetId) {
          void refreshWorkspace();
        }
        return;
      }
      setActiveDatasetId(null);
      setActiveVersionId(null);
      setActiveAnalysisId(null);
      setHasUnsavedEdits(false);
      setActiveProjectId(projectId);
      activeProjectIdRef.current = projectId;
    },
    [activeProjectId, activeDatasetId, refreshWorkspace]
  );

  const setWorkingData = useCallback((columns: string[], rows: DataRow[]) => {
    setActiveColumns(columns);
    setActiveRows(rows);
    setHasUnsavedEdits(true);
    if (profileTimerRef.current) {
      clearTimeout(profileTimerRef.current);
    }
    profileTimerRef.current = setTimeout(() => {
      setActiveProfile(profileDataset(columns, rows));
    }, 220);
  }, []);

  const markDatasetSaved = useCallback(() => {
    setHasUnsavedEdits(false);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Google Sign-In failed or was cancelled.';
      if (/unauthorized-domain/i.test(raw) && typeof window !== 'undefined') {
        setAuthError(
          `Domain "${window.location.hostname}" is not yet authorized for Google Sign-In in Firebase Console (Authentication → Settings → Authorized domains).`
        );
      } else {
        setAuthError(raw);
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const setUiLanguage = useCallback(
    async (lang: LanguageCode) => {
      setUiLanguageState(lang);
      if (user) {
        await updateUserSettings(
          user.uid,
          { uiLanguage: lang },
          { uiLanguage: lang, reportLanguage, theme }
        );
      }
    },
    [user, reportLanguage, theme]
  );

  const setReportLanguage = useCallback(
    async (lang: LanguageCode) => {
      setReportLanguageState(lang);
      if (user) {
        await updateUserSettings(
          user.uid,
          { reportLanguage: lang },
          { uiLanguage, reportLanguage: lang, theme }
        );
      }
    },
    [user, uiLanguage, theme]
  );

  const setTheme = useCallback(
    async (nextTheme: ThemeMode) => {
      setThemeState(nextTheme);
      if (user) {
        await updateUserSettings(
          user.uid,
          { theme: nextTheme },
          { uiLanguage, reportLanguage, theme: nextTheme }
        );
      }
    },
    [user, uiLanguage, reportLanguage]
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );
  const activeDataset = useMemo(
    () => datasets.find((d) => d.id === activeDatasetId) || null,
    [datasets, activeDatasetId]
  );
  const activeVersion = useMemo(
    () => versions.find((v) => v.id === activeVersionId) || null,
    [versions, activeVersionId]
  );
  const activeAnalysis = useMemo(
    () => analyses.find((a) => a.id === activeAnalysisId) || analyses[0] || null,
    [analyses, activeAnalysisId]
  );

  // ---------------- Persistent Workspace Upload & Import Runners ----------------
  const setWorkspaceField = useCallback(
    <K extends keyof WorkspaceTaskState>(key: K, value: WorkspaceTaskState[K]) => {
      setWorkspaceTask((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const runFileParse = useCallback(
    async (file: File, sheetName?: string) => {
      if (file.size > 50 * 1024 * 1024) {
        setWorkspaceTask((prev) => ({
          ...prev,
          lastFile: file,
          errorMsg: 'File exceeds 50 MB limit.',
          successMsg: null,
        }));
        return;
      }

      setWorkspaceTask((prev) => ({
        ...prev,
        lastFile: file,
        errorMsg: null,
        successMsg: null,
        uploading: true,
        uploadProgress: 10,
        processingStatus: `Uploading, parsing & auto-structuring "${file.name}"...`,
      }));

      try {
        const parsed = await apiUploadAndParseFile<ParsedDatasetPayload>(
          file,
          sheetName,
          (pct) => setWorkspaceTask((prev) => ({ ...prev, uploadProgress: pct })),
          uiLanguage
        );
        const hasProject = Boolean(activeProjectIdRef.current);
        setWorkspaceTask((prev) => ({
          ...prev,
          uploading: false,
          uploadProgress: 100,
          pendingPreview: parsed,
          structureHint: '',
          importTargetMode: hasProject ? 'current' : 'new',
          importNewProjectName: parsed.fileName.replace(/\.[^.]+$/, ''),
          selectedSheet: parsed.selectedSheet || '',
          processingStatus: null,
        }));
      } catch (err) {
        setWorkspaceTask((prev) => ({
          ...prev,
          uploading: false,
          errorMsg: err instanceof Error ? err.message : 'File parsing failed.',
          processingStatus: null,
        }));
      }
    },
    [uiLanguage]
  );

  const runPdfOcr = useCallback(async () => {
    const currentFile = workspaceTaskRef.current.lastFile;
    if (!currentFile) return;
    setWorkspaceTask((prev) => ({
      ...prev,
      uploading: true,
      errorMsg: null,
      processingStatus: 'Running AI OCR extraction on scanned PDF...',
    }));
    try {
      const formData = new FormData();
      formData.append('file', currentFile);
      const parsed = await apiPostForm<ParsedDatasetPayload>('/api/ingest/parse-pdf-ocr', formData);
      const hasProject = Boolean(activeProjectIdRef.current);
      setWorkspaceTask((prev) => ({
        ...prev,
        uploading: false,
        pendingPreview: parsed,
        importTargetMode: hasProject ? 'current' : 'new',
        importNewProjectName: parsed.fileName.replace(/\.[^.]+$/, ''),
        processingStatus: null,
      }));
    } catch (err) {
      setWorkspaceTask((prev) => ({
        ...prev,
        uploading: false,
        errorMsg: err instanceof Error ? err.message : 'AI OCR extraction failed.',
        processingStatus: null,
      }));
    }
  }, []);

  const runAiRestructure = useCallback(async () => {
    const snap = workspaceTaskRef.current;
    if (!snap.pendingPreview?.rawExtractedText) return;
    setWorkspaceTask((prev) => ({
      ...prev,
      uploading: true,
      errorMsg: null,
      processingStatus: 'Converting content into structured columns & rows with AI...',
    }));
    try {
      const structured = await apiPostJson<ParsedDatasetPayload>('/api/ingest/ai-structure', {
        rawText: snap.pendingPreview.rawExtractedText,
        fileName: snap.pendingPreview.fileName,
        sourceType: snap.pendingPreview.sourceType,
        structureHint: snap.structureHint.trim() || undefined,
        language: uiLanguage,
      });
      setWorkspaceTask((prev) => ({
        ...prev,
        uploading: false,
        pendingPreview: structured,
        processingStatus: null,
      }));
    } catch (err) {
      setWorkspaceTask((prev) => ({
        ...prev,
        uploading: false,
        errorMsg: err instanceof Error ? err.message : 'AI auto-structuring failed.',
        processingStatus: null,
      }));
    }
  }, [uiLanguage]);

  const runPasteParse = useCallback(async () => {
    const snap = workspaceTaskRef.current;
    if (!snap.pastedText.trim()) {
      setWorkspaceTask((prev) => ({
        ...prev,
        errorMsg: 'Paste data or text before parsing.',
        successMsg: null,
      }));
      return;
    }
    setWorkspaceTask((prev) => ({
      ...prev,
      uploading: true,
      errorMsg: null,
      successMsg: null,
      processingStatus: 'Reading & auto-structuring content...',
    }));
    try {
      const parsed = await apiPostJson<ParsedDatasetPayload>('/api/ingest/parse-paste', {
        rawText: snap.pastedText,
        datasetName: snap.pasteDatasetName || 'Pasted Dataset',
        language: uiLanguage,
      });
      const hasProject = Boolean(activeProjectIdRef.current);
      setWorkspaceTask((prev) => ({
        ...prev,
        uploading: false,
        pendingPreview: parsed,
        structureHint: '',
        importTargetMode: hasProject ? 'current' : 'new',
        importNewProjectName: parsed.fileName.replace(/\.[^.]+$/, ''),
        processingStatus: null,
      }));
    } catch (err) {
      setWorkspaceTask((prev) => ({
        ...prev,
        uploading: false,
        errorMsg: err instanceof Error ? err.message : 'Failed to parse pasted text.',
        processingStatus: null,
      }));
    }
  }, [uiLanguage]);

  const runCommitImport = useCallback(async (): Promise<boolean> => {
    const snap = workspaceTaskRef.current;
    const preview = snap.pendingPreview;
    if (!user || !preview) return false;
    const creatingNewProject = snap.importTargetMode === 'new' || !activeProjectIdRef.current;
    const cleanFileName = preview.fileName.replace(/\.[^.]+$/, '') || 'New Dataset';
    const targetProjectName = snap.importNewProjectName.trim() || cleanFileName;
    if (!creatingNewProject && !activeProjectIdRef.current) return false;

    setWorkspaceTask((prev) => ({
      ...prev,
      uploading: true,
      errorMsg: null,
      uploadProgress: 10,
      processingStatus: creatingNewProject
        ? `Creating project "${targetProjectName}" & saving dataset...`
        : 'Saving original dataset and profiling...',
    }));

    try {
      let targetProjectId = activeProjectIdRef.current || '';
      let targetDatasetCount = datasets.length;

      if (creatingNewProject) {
        const createdProj = await createProject(user.uid, targetProjectName);
        targetProjectId = createdProj.id;
        targetDatasetCount = 0;
      }

      let storagePath = '';
      let storageWarning = '';
      if (snap.lastFile && preview.sourceType !== 'paste') {
        const up = await uploadFileToPrivateStorage(
          user.uid,
          targetProjectId,
          `ds_${Date.now()}`,
          snap.lastFile,
          (pct) => setWorkspaceTask((prev) => ({ ...prev, uploadProgress: pct }))
        );
        storagePath = up.storagePath;
        storageWarning = up.warning || '';
      }

      const created = await createDatasetWithOriginalVersion({
        uid: user.uid,
        projectId: targetProjectId,
        name: cleanFileName,
        sourceType: preview.sourceType,
        originalFileName: preview.fileName,
        originalStoragePath: storagePath,
        fileSizeBytes: preview.fileSizeBytes,
        selectedSheet: preview.selectedSheet,
        sheetNames: preview.sheetNames,
        columns: preview.columns,
        rows: preview.rows,
        profile: preview.profile,
        currentDatasetCount: targetDatasetCount,
      });

      const importedRowCount = preview.rows.length;
      if (creatingNewProject) {
        await refreshProjects();
        setActiveProjectById(targetProjectId);
      } else {
        await refreshWorkspace(created.dataset.id);
      }

      setWorkspaceTask((prev) => ({
        ...prev,
        uploading: false,
        pendingPreview: null,
        uploadMode: null,
        pastedText: '',
        lastFile: null,
        processingStatus: null,
        successMsg: storageWarning
          ? `Dataset imported (${importedRowCount} rows). Note: ${storageWarning}`
          : `Dataset imported successfully (${importedRowCount} rows). Original preserved.`,
      }));
      return true;
    } catch (err) {
      setWorkspaceTask((prev) => ({
        ...prev,
        uploading: false,
        errorMsg: err instanceof Error ? err.message : 'Failed to save dataset.',
        processingStatus: null,
      }));
      return false;
    }
  }, [user, datasets.length, refreshProjects, setActiveProjectById, refreshWorkspace]);

  // ---------------- Persistent AI Cleaning Runner ----------------
  const setCleaningSuggestions: React.Dispatch<React.SetStateAction<CleaningSuggestion[]>> =
    useCallback((updater) => {
      setCleaningTask((prev) => ({
        ...prev,
        suggestions: typeof updater === 'function' ? updater(prev.suggestions) : updater,
      }));
    }, []);

  const setSelectedCleaningSuggestionIds: React.Dispatch<React.SetStateAction<string[]>> =
    useCallback((updater) => {
      setCleaningTask((prev) => ({
        ...prev,
        selectedSuggestionIds:
          typeof updater === 'function' ? updater(prev.selectedSuggestionIds) : updater,
      }));
    }, []);

  const runCleaningSuggestions = useCallback(async () => {
    const colsSnapshot = [...activeColumns];
    const rowsSnapshot = activeRows;
    if (colsSnapshot.length === 0 || rowsSnapshot.length === 0) return;

    setCleaningTask((prev) => ({
      ...prev,
      loading: true,
      errorMsg: null,
      successMsg: null,
    }));
    try {
      const res = await apiPostJson<{ suggestions: CleaningSuggestion[] }>(
        '/api/clean/suggest',
        { columns: colsSnapshot, rows: rowsSnapshot.slice(0, 2000) }
      );
      setCleaningTask({
        loading: false,
        suggestions: res.suggestions,
        selectedSuggestionIds: res.suggestions.map((s) => s.id),
        errorMsg: null,
        successMsg:
          res.suggestions.length === 0
            ? 'No AI cleaning fixes needed for this dataset.'
            : null,
      });
    } catch (err) {
      setCleaningTask((prev) => ({
        ...prev,
        loading: false,
        errorMsg: err instanceof Error ? err.message : 'AI cleaning suggestion failed.',
      }));
    }
  }, [activeColumns, activeRows]);

  // ---------------- Persistent Analysis & Translation Runners ----------------
  const runFullAnalysis = useCallback(async () => {
    if (!user || !activeProject || !activeDataset || !activeVersion || activeRows.length === 0) {
      return null;
    }
    const targetUid = user.uid;
    const targetProjectId = activeProject.id;
    const targetDatasetId = activeDataset.id;
    const targetDatasetName = activeDataset.name;
    const targetVersionId = activeVersion.id;
    const targetVersionNum = activeVersion.versionNumber;
    const cols = [...activeColumns];
    const rows = activeRows;
    const lang = uiLanguage;
    const currentCount = analyses.length;

    setAnalysisTask((prev) => ({
      ...prev,
      running: true,
      errorMsg: null,
      aiWarning: null,
    }));

    try {
      const requestBody =
        rows.length > LARGE_PAYLOAD_ROW_THRESHOLD
          ? (() => {
              const computedProfile = profileDataset(cols, rows);
              const computedDeterministic = runDeterministicAnalysis(computedProfile.columns, rows);
              return {
                datasetName: targetDatasetName,
                profile: computedProfile,
                deterministic: computedDeterministic,
                sampleRows: rows.slice(0, 12),
                includeAi: true,
                language: lang,
              };
            })()
          : {
              datasetName: targetDatasetName,
              columns: cols,
              rows,
              includeAi: true,
              language: lang,
            };

      const result = await apiPostJson<{
        profile: DatasetProfile;
        deterministic: ReturnType<typeof runDeterministicAnalysis>;
        aiInterpretation?: AiInterpretationResult;
        aiError?: string;
        language?: LanguageCode;
      }>('/api/analyze/run', requestBody);

      const warning = result.aiError
        ? `${TRANSLATIONS[lang].analyses.aiNotePrefix} ${result.aiError}`
        : null;

      const saved = await saveAnalysisAndRecommendations({
        uid: targetUid,
        projectId: targetProjectId,
        datasetId: targetDatasetId,
        datasetVersionId: targetVersionId,
        datasetVersionNumber: targetVersionNum,
        title: `${targetDatasetName} Analysis`,
        metricsSummary: result.deterministic,
        aiInterpretation: result.aiInterpretation,
        language: result.language || lang,
        currentAnalysisCount: currentCount,
      });

      if (activeProjectIdRef.current === targetProjectId) {
        await refreshWorkspace(targetDatasetId);
        setActiveAnalysisId(saved.analysis.id);
      }

      setAnalysisTask((prev) => ({
        ...prev,
        running: false,
        aiWarning: warning,
      }));
      return saved;
    } catch (err) {
      setAnalysisTask((prev) => ({
        ...prev,
        running: false,
        errorMsg: err instanceof Error ? err.message : 'Failed to run analysis.',
      }));
      return null;
    }
  }, [
    user,
    activeProject,
    activeDataset,
    activeVersion,
    activeColumns,
    activeRows,
    uiLanguage,
    analyses.length,
    refreshWorkspace,
  ]);

  const runAnalysisTranslation = useCallback(
    async (
      analysisId: string,
      sourceAi: AiInterpretationResult,
      targetLang: LanguageCode,
      existingTranslations?: Partial<Record<LanguageCode, AiInterpretationResult>>
    ) => {
      const flightKey = `${analysisId}:${targetLang}`;
      if (inFlightTranslationsRef.current.has(flightKey)) return;
      inFlightTranslationsRef.current.add(flightKey);

      setAnalysisTask((prev) => ({
        ...prev,
        translating: true,
        translateError: null,
      }));

      try {
        const res = await apiPostJson<{
          aiInterpretation: AiInterpretationResult;
          language: LanguageCode;
        }>('/api/analyze/translate', {
          aiInterpretation: sourceAi,
          targetLanguage: targetLang,
        });

        setAnalysisTask((prev) => ({
          ...prev,
          translatedCache: {
            ...prev.translatedCache,
            [analysisId]: {
              ...(prev.translatedCache[analysisId] || {}),
              [targetLang]: res.aiInterpretation,
            },
          },
        }));

        await saveAnalysisTranslation(
          analysisId,
          targetLang,
          res.aiInterpretation,
          existingTranslations
        );
      } catch (err) {
        setAnalysisTask((prev) => ({
          ...prev,
          translateError: err instanceof Error ? err.message : 'Translation failed.',
        }));
      } finally {
        inFlightTranslationsRef.current.delete(flightKey);
        setAnalysisTask((prev) => ({
          ...prev,
          translating: inFlightTranslationsRef.current.size > 0,
        }));
      }
    },
    []
  );

  const clearAnalysisErrors = useCallback(() => {
    setAnalysisTask((prev) => ({ ...prev, errorMsg: null, aiWarning: null }));
  }, []);

  // ---------------- Persistent Alternatives Runner ----------------
  const runGenerateAlternatives = useCallback(
    async (rec: RecommendationRecord) => {
      if (!user || !activeProject || !activeAnalysis) return;
      const targetUid = user.uid;
      const targetProjectId = activeProject.id;
      const targetAnalysisId = activeAnalysis.id;
      const cols = [...activeColumns];
      const rows = activeRows;

      setAlternativesTask({ generatingForId: rec.id, errorMsg: null });
      try {
        const res = await apiPostJson<{ alternatives: AiRecommendationDraft[] }>(
          '/api/decisions/alternatives',
          {
            recommendation: {
              title: rec.title,
              supportingFinding: rec.supportingFinding,
              evidence: rec.evidence,
            },
            columns: cols,
            rows: rows.slice(0, 1500),
            analysis: activeAnalysis.metricsSummary,
            language: uiLanguage,
          }
        );

        for (const alt of res.alternatives) {
          await createRecommendationRecord({
            uid: targetUid,
            projectId: targetProjectId,
            analysisId: targetAnalysisId,
            draft: alt,
          });
        }
        if (activeProjectIdRef.current === targetProjectId) {
          await refreshWorkspace();
        }
        setAlternativesTask({ generatingForId: null, errorMsg: null });
      } catch (err) {
        setAlternativesTask({
          generatingForId: null,
          errorMsg: err instanceof Error ? err.message : 'Failed to generate alternatives.',
        });
      }
    },
    [user, activeProject, activeAnalysis, activeColumns, activeRows, uiLanguage, refreshWorkspace]
  );

  const clearAlternativesError = useCallback(() => {
    setAlternativesTask((prev) => ({ ...prev, errorMsg: null }));
  }, []);

  // ---------------- Persistent Report Generation Runner ----------------
  const runGenerateReports = useCallback(
    async (params: GenerateReportsParams): Promise<ReportRecord[] | null> => {
      if (!user || !activeProject || !activeDataset || !activeVersion) return null;
      const targetUid = user.uid;
      const targetProjectId = activeProject.id;
      const targetDatasetId = activeDataset.id;
      const targetDatasetName = activeDataset.name;
      const targetVersionId = activeVersion.id;
      const targetAnalysisId = activeAnalysis?.id || 'direct_snapshot';
      const cols = [...activeColumns];
      const rows = activeRows;
      const snapshotVizs = visualizations;
      const approvedOrModifiedRecs = recommendations.filter(
        (r) => r.status === 'approved' || r.status === 'modified'
      );

      setReportTask((prev) => ({
        ...prev,
        generating: true,
        errorMsg: null,
        statusMsg: null,
      }));

      try {
        const computedProfile =
          rows.length > LARGE_PAYLOAD_ROW_THRESHOLD ? profileDataset(cols, rows) : undefined;
        const computedAnalysis =
          rows.length > LARGE_PAYLOAD_ROW_THRESHOLD && computedProfile
            ? activeAnalysis?.metricsSummary ?? runDeterministicAnalysis(computedProfile.columns, rows)
            : activeAnalysis?.metricsSummary;

        const payload =
          rows.length > LARGE_PAYLOAD_ROW_THRESHOLD && computedProfile
            ? {
                datasetName: targetDatasetName,
                audiences: params.audiences,
                customAudienceDesc: params.customAudienceDesc,
                language: params.language,
                reportTitle: params.reportTitle,
                reportingPeriod: params.reportingPeriod,
                detailLevel: params.detailLevel,
                requestedSections: params.requestedSections,
                customSections: params.customSections,
                customInstructions: params.customInstructions,
                profile: computedProfile,
                analysis: computedAnalysis,
                aiInterpretation: activeAnalysis?.aiInterpretation,
                approvedRecommendations: approvedOrModifiedRecs,
              }
            : {
                datasetName: targetDatasetName,
                audiences: params.audiences,
                customAudienceDesc: params.customAudienceDesc,
                language: params.language,
                reportTitle: params.reportTitle,
                reportingPeriod: params.reportingPeriod,
                detailLevel: params.detailLevel,
                requestedSections: params.requestedSections,
                customSections: params.customSections,
                customInstructions: params.customInstructions,
                columns: cols,
                rows,
                analysis: computedAnalysis,
                aiInterpretation: activeAnalysis?.aiInterpretation,
                approvedRecommendations: approvedOrModifiedRecs,
              };

        const res = await apiPostJson<{
          reports: Array<{
            audienceType: string;
            title: string;
            sections: ReportSection[];
          }>;
        }>('/api/reports/generate', payload);

        const createdReports: ReportRecord[] = [];
        for (const item of res.reports) {
          const sectionsWithCharts = [...item.sections];
          if (params.selectedVizIds.length > 0) {
            params.selectedVizIds.forEach((vizId) => {
              // Strictly scope charts to the active dataset so another dataset's chart is never attached
              const viz = snapshotVizs.find((v) => v.id === vizId && v.datasetId === targetDatasetId);
              if (viz) {
                sectionsWithCharts.push({
                  id: `sec_chart_${vizId}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                  type: 'chart',
                  heading: viz.title,
                  body: `Visual breakdown (${viz.chartType}) across ${viz.xColumn}${viz.yColumn ? ` and ${viz.yColumn}` : ''}.`,
                  chartVisualizationId: viz.id,
                });
              }
            });
          }

          const saved = await saveGeneratedReport({
            uid: targetUid,
            projectId: targetProjectId,
            analysisId: targetAnalysisId,
            datasetVersionId: targetVersionId,
            title: item.title,
            audienceType: item.audienceType,
            customAudienceDesc: params.customAudienceDesc,
            language: params.language,
            reportingPeriod: params.reportingPeriod,
            detailLevel: params.detailLevel,
            coverPage: params.coverPage,
            sections: sectionsWithCharts,
          });
          createdReports.push(saved);
        }

        if (activeProjectIdRef.current === targetProjectId) {
          await refreshWorkspace();
        }

        setReportTask({
          generating: false,
          errorMsg: null,
          statusMsg: `Generated ${createdReports.length} audience-specific report(s).`,
          lastGeneratedReportId: createdReports[0]?.id ?? null,
        });
        return createdReports;
      } catch (err) {
        setReportTask((prev) => ({
          ...prev,
          generating: false,
          errorMsg: err instanceof Error ? err.message : 'Report generation failed.',
        }));
        return null;
      }
    },
    [
      user,
      activeProject,
      activeDataset,
      activeVersion,
      activeAnalysis,
      activeColumns,
      activeRows,
      visualizations,
      recommendations,
      refreshWorkspace,
    ]
  );

  const clearReportTaskMessages = useCallback(() => {
    setReportTask((prev) => ({
      ...prev,
      errorMsg: null,
      statusMsg: null,
      lastGeneratedReportId: null,
    }));
  }, []);

  const currentDict = TRANSLATIONS[uiLanguage];

  const activeOperations = useMemo(() => {
    const ops: ActiveOperationBannerItem[] = [];
    if (workspaceTask.uploading) {
      ops.push({
        id: 'workspace_upload',
        label: workspaceTask.processingStatus || currentDict.common.bgWorkingUpload,
        route: '/workspace',
        progress: workspaceTask.uploadProgress > 0 ? workspaceTask.uploadProgress : undefined,
      });
    }
    if (cleaningTask.loading) {
      ops.push({
        id: 'workspace_clean',
        label: currentDict.common.bgWorkingClean,
        route: '/workspace',
      });
    }
    if (analysisTask.running) {
      ops.push({
        id: 'analysis_run',
        label: currentDict.common.bgWorkingAnalysis,
        route: '/analyses',
      });
    }
    if (analysisTask.translating) {
      ops.push({
        id: 'analysis_translate',
        label: currentDict.analyses.translatingInsights,
        route: '/analyses',
      });
    }
    if (alternativesTask.generatingForId) {
      ops.push({
        id: 'decisions_alt',
        label: currentDict.common.bgWorkingDecisions,
        route: '/decisions',
      });
    }
    if (reportTask.generating) {
      ops.push({
        id: 'report_gen',
        label: currentDict.common.bgWorkingReport,
        route: '/reports',
      });
    }
    return ops;
  }, [
    workspaceTask.uploading,
    workspaceTask.processingStatus,
    workspaceTask.uploadProgress,
    cleaningTask.loading,
    analysisTask.running,
    analysisTask.translating,
    alternativesTask.generatingForId,
    reportTask.generating,
    currentDict,
  ]);

  const notifications = useMemo(() => {
    const items: Array<{ id: string; message: string; route: string }> = [];
    const staleAnalyses = analyses.filter((a) => a.isStale).length;
    if (staleAnalyses > 0) {
      items.push({
        id: 'stale_analyses',
        message: `${staleAnalyses} analysis snapshot(s) outdated after dataset edit.`,
        route: '/analyses',
      });
    }
    const staleReports = reports.filter((r) => r.isOutdated).length;
    if (staleReports > 0) {
      items.push({
        id: 'stale_reports',
        message: `${staleReports} saved report(s) reference an older dataset version.`,
        route: '/reports',
      });
    }
    const pendingRecs = recommendations.filter((r) => r.status === 'suggested').length;
    if (pendingRecs > 0) {
      items.push({
        id: 'pending_recs',
        message: `${pendingRecs} decision recommendation(s) awaiting your review.`,
        route: '/decisions',
      });
    }
    return items;
  }, [analyses, reports, recommendations]);

  const value: AppContextValue = {
    authReady,
    user,
    authError,
    signingIn,
    signInWithGoogle,
    signOutUser,
    uiLanguage,
    reportLanguage,
    theme,
    isRtl: isRtlLanguage(uiLanguage),
    t: currentDict,
    setUiLanguage,
    setReportLanguage,
    setTheme,
    projects,
    projectsLoading,
    activeProject,
    setActiveProjectById,
    refreshProjects,
    datasets,
    versions,
    analyses,
    visualizations,
    recommendations,
    decisions,
    reports,
    conversations,
    activities,
    workspaceLoading,
    refreshWorkspace,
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
    activeAnalysis,
    setActiveAnalysisId,
    notifications,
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
    analysisTask,
    runFullAnalysis,
    runAnalysisTranslation,
    clearAnalysisErrors,
    alternativesTask,
    runGenerateAlternatives,
    clearAlternativesError,
    reportTask,
    runGenerateReports,
    clearReportTaskMessages,
    activeOperations,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
