import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ref, uploadBytesResumable } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import type {
  ActivityRecord,
  AiInterpretationResult,
  AnalysisRecord,
  ChatMessageRecord,
  ColumnProfile,
  ConversationRecord,
  DataRow,
  DatasetProfile,
  DatasetRecord,
  DatasetVersionRecord,
  DecisionRecord,
  DeterministicAnalysisResult,
  LanguageCode,
  ProjectRecord,
  RecommendationRecord,
  ReportDetailLevel,
  ReportRecord,
  ReportSection,
  ReportCoverPage,
  SourceType,
  SuggestedChartSpec,
  ThemeMode,
  VerifiedCalculationNote,
  VersionKind,
  VisualizationRecord,
} from '../shared/types';

function makeId(prefix: string): string {
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Math.random().toString(36).slice(2, 8)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${Date.now()}_${uuid}`;
}

const MAX_CHUNK_ROWS = 180;
const MAX_CHUNK_BYTES = 500_000; // Stay safely under Firestore 1 MB document limit

export async function syncUserProfileAndSettings(user: User): Promise<{
  uiLanguage: LanguageCode;
  reportLanguage: LanguageCode;
  theme: ThemeMode;
}> {
  const uid = user.uid;
  const userDocRef = doc(db, 'users', uid);
  const privateDocRef = doc(db, 'users', uid, 'private', 'profile');
  const settingsDocRef = doc(db, 'userSettings', uid);

  try {
    const existingPublic = await getDoc(userDocRef);
    if (!existingPublic.exists()) {
      await setDoc(userDocRef, {
        uid,
        displayName: (user.displayName || 'Workspace User').slice(0, 120),
        photoURL: (user.photoURL || '').slice(0, 512),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userDocRef, {
        displayName: (user.displayName || 'Workspace User').slice(0, 120),
        photoURL: (user.photoURL || '').slice(0, 512),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  try {
    await setDoc(privateDocRef, {
      ownerId: uid,
      email: (user.email || 'unknown@user').slice(0, 254),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/profile`);
  }

  try {
    const settingsSnap = await getDoc(settingsDocRef);
    if (!settingsSnap.exists()) {
      const defaults = {
        ownerId: uid,
        uiLanguage: 'en' as LanguageCode,
        reportLanguage: 'en' as LanguageCode,
        theme: 'light' as ThemeMode,
        updatedAt: serverTimestamp(),
      };
      await setDoc(settingsDocRef, defaults);
      return { uiLanguage: 'en', reportLanguage: 'en', theme: 'light' };
    }
    const data = settingsSnap.data();
    return {
      uiLanguage: (data.uiLanguage as LanguageCode) || 'en',
      reportLanguage: (data.reportLanguage as LanguageCode) || 'en',
      theme: (data.theme as ThemeMode) || 'light',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `userSettings/${uid}`);
  }
}

export async function updateUserSettings(
  uid: string,
  patch: { uiLanguage?: LanguageCode; reportLanguage?: LanguageCode; theme?: ThemeMode },
  current: { uiLanguage: LanguageCode; reportLanguage: LanguageCode; theme: ThemeMode }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'userSettings', uid), {
      uiLanguage: patch.uiLanguage ?? current.uiLanguage,
      reportLanguage: patch.reportLanguage ?? current.reportLanguage,
      theme: patch.theme ?? current.theme,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `userSettings/${uid}`);
  }
}

export async function loadProjects(uid: string): Promise<ProjectRecord[]> {
  try {
    const q = query(
      collection(db, 'projects'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'projects');
  }
}

export async function createProject(
  uid: string,
  name: string,
  description = ''
): Promise<ProjectRecord> {
  const id = makeId('proj');
  const trimmedName = name.trim().slice(0, 140);
  const trimmedDesc = description.trim().slice(0, 1000);
  try {
    await setDoc(doc(db, 'projects', id), {
      ownerId: uid,
      name: trimmedName,
      description: trimmedDesc,
      status: 'active',
      activeDatasetId: '',
      datasetCount: 0,
      analysisCount: 0,
      reportCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(uid, id, 'project_created', 'project', id, `Created project "${trimmedName}"`);
    const snap = await getDoc(doc(db, 'projects', id));
    return { id, ...(snap.data() as Omit<ProjectRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${id}`);
  }
}

export async function renameProject(uid: string, projectId: string, name: string, description = ''): Promise<void> {
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      name: name.trim().slice(0, 140),
      description: description.trim().slice(0, 1000),
      status: 'active',
      updatedAt: serverTimestamp(),
    });
    await logActivity(uid, projectId, 'project_renamed', 'project', projectId, `Renamed project to "${name.trim()}"`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

export async function deleteProject(uid: string, projectId: string): Promise<void> {
  try {
    // Delete owned child collections scoped to this project
    const childCollections = [
      'datasets',
      'datasetVersions',
      'analyses',
      'conversations',
      'messages',
      'visualizations',
      'recommendations',
      'decisions',
      'reports',
      'activities',
    ];
    for (const colName of childCollections) {
      const q = query(
        collection(db, colName),
        where('ownerId', '==', uid),
        where('projectId', '==', projectId),
        limit(200)
      );
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
      }
    }
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${projectId}`);
  }
}

export async function uploadFileToPrivateStorage(
  uid: string,
  projectId: string,
  datasetId: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ storagePath: string; warning?: string }> {
  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  const storagePath = `users/${uid}/projects/${projectId}/originals/${datasetId}_${safeFileName}`;
  const storageRef = ref(storage, storagePath);

  return new Promise((resolve) => {
    try {
      const task = uploadBytesResumable(storageRef, file);
      task.on(
        'state_changed',
        (snapshot) => {
          const pct = Math.round((snapshot.bytesTransferred / Math.max(1, snapshot.totalBytes)) * 100);
          onProgress?.(pct);
        },
        (err) => {
          resolve({
            storagePath: '',
            warning: `Cloud Storage upload unavailable (${err.message}). Dataset version saved safely in Firestore.`,
          });
        },
        () => {
          resolve({ storagePath });
        }
      );
    } catch (err) {
      resolve({
        storagePath: '',
        warning: `Cloud Storage upload skipped (${err instanceof Error ? err.message : 'unconfigured'}). Dataset version saved safely in Firestore.`,
      });
    }
  });
}

function sanitizeRowForFirestore(row: DataRow, columns: string[]): Record<string, string | number | boolean | null> {
  const clean: Record<string, string | number | boolean | null> = {};
  for (const col of columns) {
    const val = row[col];
    if (val === undefined || val === null) {
      clean[col] = null;
    } else if (typeof val === 'number') {
      clean[col] = Number.isFinite(val) ? val : null;
    } else if (typeof val === 'boolean') {
      clean[col] = val;
    } else {
      clean[col] = String(val).slice(0, 2000);
    }
  }
  return clean;
}

function sanitizeColumnsForFirestore(columns: ColumnProfile[]): ColumnProfile[] {
  return columns.slice(0, 180).map((c) => ({
    name: c.name.slice(0, 120),
    inferredType: c.inferredType,
    nonNullCount: c.nonNullCount,
    nullCount: c.nullCount,
    uniqueCount: c.uniqueCount,
    isCandidateKey: c.isCandidateKey,
    sampleValues: c.sampleValues.slice(0, 5).map((v) =>
      typeof v === 'string' ? v.slice(0, 120) : v ?? null
    ),
  }));
}

function buildByteBoundedChunks(
  columns: string[],
  rows: DataRow[]
): Array<Array<Record<string, string | number | boolean | null>>> {
  const chunks: Array<Array<Record<string, string | number | boolean | null>>> = [];
  let currentChunk: Array<Record<string, string | number | boolean | null>> = [];
  let currentBytes = 200; // Base metadata overhead

  for (const row of rows) {
    const cleanRow = sanitizeRowForFirestore(row, columns);
    const rowBytes = JSON.stringify(cleanRow).length + 8;

    if (
      currentChunk.length > 0 &&
      (currentChunk.length >= MAX_CHUNK_ROWS || currentBytes + rowBytes > MAX_CHUNK_BYTES)
    ) {
      chunks.push(currentChunk);
      currentChunk = [];
      currentBytes = 200;
    }

    currentChunk.push(cleanRow);
    currentBytes += rowBytes;
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }
  return chunks;
}

async function writeVersionChunks(
  uid: string,
  projectId: string,
  datasetId: string,
  versionId: string,
  chunks: Array<Array<Record<string, string | number | boolean | null>>>
): Promise<number> {
  for (let i = 0; i < chunks.length; i++) {
    const chunkId = `chunk_${String(i).padStart(4, '0')}`;
    await setDoc(doc(db, 'datasetVersions', versionId, 'chunks', chunkId), {
      ownerId: uid,
      projectId,
      datasetId,
      versionId,
      chunkIndex: i,
      rows: chunks[i],
      createdAt: serverTimestamp(),
    });
  }
  return chunks.length;
}

export async function createDatasetWithOriginalVersion(params: {
  uid: string;
  projectId: string;
  name: string;
  sourceType: SourceType;
  originalFileName: string;
  originalStoragePath: string;
  fileSizeBytes: number;
  selectedSheet?: string;
  sheetNames?: string[];
  columns: string[];
  rows: DataRow[];
  profile: DatasetProfile;
  currentDatasetCount: number;
}): Promise<{ dataset: DatasetRecord; version: DatasetVersionRecord }> {
  const datasetId = makeId('ds');
  const versionId = makeId('ver');
  const chunks = buildByteBoundedChunks(params.columns, params.rows);
  const chunkCount = chunks.length;

  try {
    await setDoc(doc(db, 'datasets', datasetId), {
      ownerId: params.uid,
      projectId: params.projectId,
      name: params.name.slice(0, 180),
      sourceType: params.sourceType,
      originalFileName: params.originalFileName.slice(0, 255),
      originalStoragePath: params.originalStoragePath.slice(0, 512),
      fileSizeBytes: params.fileSizeBytes,
      selectedSheet: (params.selectedSheet || '').slice(0, 120),
      sheetNames: (params.sheetNames || []).slice(0, 50),
      activeVersionId: versionId,
      rowCount: params.rows.length,
      columnCount: params.columns.length,
      isOutdated: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'datasetVersions', versionId), {
      ownerId: params.uid,
      projectId: params.projectId,
      datasetId,
      versionNumber: 1,
      kind: 'original' as VersionKind,
      label: 'Original Import (v1)',
      rowCount: params.rows.length,
      columnCount: params.columns.length,
      columns: sanitizeColumnsForFirestore(params.profile.columns),
      qualitySummary: {
        completenessScore: params.profile.completenessScore,
        duplicateRowCount: params.profile.duplicateRowCount,
        missingCellCount: params.profile.missingCellCount,
        issueCount: params.profile.issues.length,
      },
      storagePath: params.originalStoragePath.slice(0, 512),
      chunkCount,
      changeSummary: `Initial import from ${params.originalFileName}`,
      createdAt: serverTimestamp(),
    });

    await writeVersionChunks(
      params.uid,
      params.projectId,
      datasetId,
      versionId,
      chunks
    );

    await updateDoc(doc(db, 'projects', params.projectId), {
      activeDatasetId: datasetId,
      datasetCount: params.currentDatasetCount + 1,
      analysisCount: 0,
      reportCount: 0,
      updatedAt: serverTimestamp(),
    });

    await logActivity(
      params.uid,
      params.projectId,
      'dataset_imported',
      'dataset',
      datasetId,
      `Imported "${params.name}" (${params.rows.length} rows x ${params.columns.length} columns)`
    );

    const dsSnap = await getDoc(doc(db, 'datasets', datasetId));
    const verSnap = await getDoc(doc(db, 'datasetVersions', versionId));
    return {
      dataset: { id: datasetId, ...(dsSnap.data() as Omit<DatasetRecord, 'id'>) },
      version: { id: versionId, ...(verSnap.data() as Omit<DatasetVersionRecord, 'id'>) },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `datasets/${datasetId}`);
  }
}

export async function saveNewDatasetVersion(params: {
  uid: string;
  projectId: string;
  datasetId: string;
  nextVersionNumber: number;
  kind: VersionKind;
  label: string;
  columns: string[];
  rows: DataRow[];
  profile: DatasetProfile;
  changeSummary: string;
}): Promise<DatasetVersionRecord> {
  const versionId = makeId('ver');
  const chunks = buildByteBoundedChunks(params.columns, params.rows);
  const chunkCount = chunks.length;

  try {
    await setDoc(doc(db, 'datasetVersions', versionId), {
      ownerId: params.uid,
      projectId: params.projectId,
      datasetId: params.datasetId,
      versionNumber: params.nextVersionNumber,
      kind: params.kind,
      label: params.label.slice(0, 140),
      rowCount: params.rows.length,
      columnCount: params.columns.length,
      columns: sanitizeColumnsForFirestore(params.profile.columns),
      qualitySummary: {
        completenessScore: params.profile.completenessScore,
        duplicateRowCount: params.profile.duplicateRowCount,
        missingCellCount: params.profile.missingCellCount,
        issueCount: params.profile.issues.length,
      },
      chunkCount,
      changeSummary: params.changeSummary.slice(0, 500),
      createdAt: serverTimestamp(),
    });

    await writeVersionChunks(
      params.uid,
      params.projectId,
      params.datasetId,
      versionId,
      chunks
    );

    await updateDoc(doc(db, 'datasets', params.datasetId), {
      activeVersionId: versionId,
      rowCount: params.rows.length,
      columnCount: params.columns.length,
      isOutdated: false,
      updatedAt: serverTimestamp(),
    });

    // Mark dependent analyses & reports as outdated when dataset mutates
    const analysesSnap = await getDocs(
      query(
        collection(db, 'analyses'),
        where('ownerId', '==', params.uid),
        where('datasetId', '==', params.datasetId),
        limit(50)
      )
    );
    const reportsSnap = await getDocs(
      query(
        collection(db, 'reports'),
        where('ownerId', '==', params.uid),
        where('projectId', '==', params.projectId),
        limit(50)
      )
    );
    if (!analysesSnap.empty || !reportsSnap.empty) {
      const batch = writeBatch(db);
      analysesSnap.docs.forEach((d) => {
        batch.update(d.ref, { status: 'outdated', isStale: true, updatedAt: serverTimestamp() });
      });
      reportsSnap.docs.forEach((d) => {
        batch.update(d.ref, { isOutdated: true, updatedAt: serverTimestamp() });
      });
      await batch.commit();
    }

    await logActivity(
      params.uid,
      params.projectId,
      'dataset_version_saved',
      'datasetVersion',
      versionId,
      `Saved ${params.kind} version v${params.nextVersionNumber}: ${params.changeSummary}`
    );

    const snap = await getDoc(doc(db, 'datasetVersions', versionId));
    return { id: versionId, ...(snap.data() as Omit<DatasetVersionRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `datasetVersions/${versionId}`);
  }
}

export async function renameDataset(
  uid: string,
  projectId: string,
  datasetId: string,
  newName: string
): Promise<void> {
  const clean = newName.trim().slice(0, 180);
  if (!clean) return;
  try {
    await updateDoc(doc(db, 'datasets', datasetId), {
      name: clean,
      updatedAt: serverTimestamp(),
    });
    await logActivity(uid, projectId, 'dataset_renamed', 'dataset', datasetId, `Renamed dataset to "${clean}"`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `datasets/${datasetId}`);
  }
}

export async function deleteDataset(
  uid: string,
  projectId: string,
  datasetId: string
): Promise<void> {
  try {
    const versionsSnap = await getDocs(
      query(
        collection(db, 'datasetVersions'),
        where('ownerId', '==', uid),
        where('datasetId', '==', datasetId),
        limit(200)
      )
    );
    for (const vDoc of versionsSnap.docs) {
      const chunksSnap = await getDocs(
        query(
          collection(db, 'datasetVersions', vDoc.id, 'chunks'),
          where('ownerId', '==', uid),
          limit(500)
        )
      );
      for (const cDoc of chunksSnap.docs) {
        await deleteDoc(cDoc.ref);
      }
      await deleteDoc(vDoc.ref);
    }
    await deleteDoc(doc(db, 'datasets', datasetId));
    await logActivity(uid, projectId, 'dataset_deleted', 'dataset', datasetId, `Deleted dataset ${datasetId}`);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `datasets/${datasetId}`);
  }
}

export async function loadVersionRows(
  uid: string,
  versionId: string
): Promise<DataRow[]> {
  try {
    const q = query(
      collection(db, 'datasetVersions', versionId, 'chunks'),
      where('ownerId', '==', uid),
      orderBy('chunkIndex', 'asc'),
      limit(5000)
    );
    const snap = await getDocs(q);
    const allRows: DataRow[] = [];
    for (const d of snap.docs) {
      const data = d.data() as { rows?: DataRow[] };
      if (Array.isArray(data.rows)) {
        allRows.push(...data.rows);
      }
    }
    return allRows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `datasetVersions/${versionId}/chunks`);
  }
}

export async function loadProjectWorkspace(uid: string, projectId: string) {
  try {
    const [
      datasetsSnap,
      versionsSnap,
      analysesSnap,
      vizSnap,
      recsSnap,
      decisionsSnap,
      reportsSnap,
      convosSnap,
      activitiesSnap,
    ] = await Promise.all([
      getDocs(
        query(
          collection(db, 'datasets'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          orderBy('createdAt', 'desc'),
          limit(50)
        )
      ),
      getDocs(
        query(
          collection(db, 'datasetVersions'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          orderBy('versionNumber', 'desc'),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, 'analyses'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          orderBy('createdAt', 'desc'),
          limit(50)
        )
      ),
      getDocs(
        query(
          collection(db, 'visualizations'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          orderBy('createdAt', 'desc'),
          limit(50)
        )
      ),
      getDocs(
        query(
          collection(db, 'recommendations'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          orderBy('createdAt', 'desc'),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, 'decisions'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          orderBy('decidedAt', 'desc'),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, 'reports'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          orderBy('createdAt', 'desc'),
          limit(50)
        )
      ),
      getDocs(
        query(
          collection(db, 'conversations'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          orderBy('updatedAt', 'desc'),
          limit(30)
        )
      ),
      getDocs(
        query(
          collection(db, 'activities'),
          where('ownerId', '==', uid),
          where('projectId', '==', projectId),
          orderBy('createdAt', 'desc'),
          limit(40)
        )
      ),
    ]);

    return {
      datasets: datasetsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DatasetRecord, 'id'>) })),
      versions: versionsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DatasetVersionRecord, 'id'>) })),
      analyses: analysesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AnalysisRecord, 'id'>) })),
      visualizations: vizSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisualizationRecord, 'id'>) })),
      recommendations: recsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecommendationRecord, 'id'>) })),
      decisions: decisionsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DecisionRecord, 'id'>) })),
      reports: reportsSnap.docs.map((d) => {
        const raw = d.data() as Omit<ReportRecord, 'id'>;
        return {
          id: d.id,
          ...raw,
          sections: hydrateReportSections(raw.sections),
        };
      }),
      conversations: convosSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationRecord, 'id'>) })),
      activities: activitiesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityRecord, 'id'>) })),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/workspace`);
  }
}

export async function saveAnalysisAndRecommendations(params: {
  uid: string;
  projectId: string;
  datasetId: string;
  datasetVersionId: string;
  datasetVersionNumber: number;
  title: string;
  metricsSummary: DeterministicAnalysisResult;
  aiInterpretation?: AiInterpretationResult;
  language?: LanguageCode;
  currentAnalysisCount: number;
}): Promise<{ analysis: AnalysisRecord; recommendations: RecommendationRecord[] }> {
  const analysisId = makeId('anl');
  try {
    const cleanMetrics = JSON.parse(JSON.stringify(params.metricsSummary)) as DeterministicAnalysisResult;
    const cleanAi = params.aiInterpretation
      ? (JSON.parse(JSON.stringify(params.aiInterpretation)) as AiInterpretationResult)
      : undefined;
    const lang: LanguageCode = params.language || 'en';

    await setDoc(doc(db, 'analyses', analysisId), {
      ownerId: params.uid,
      projectId: params.projectId,
      datasetId: params.datasetId,
      datasetVersionId: params.datasetVersionId,
      datasetVersionNumber: params.datasetVersionNumber,
      title: params.title.slice(0, 200),
      status: 'completed',
      isStale: false,
      metricsSummary: cleanMetrics,
      language: lang,
      ...(cleanAi
        ? {
            aiInterpretation: cleanAi,
            aiTranslations: { [lang]: cleanAi },
          }
        : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const createdRecs: RecommendationRecord[] = [];
    for (const draft of params.aiInterpretation?.recommendations ?? []) {
      const recId = makeId('rec');
      await setDoc(doc(db, 'recommendations', recId), {
        ownerId: params.uid,
        projectId: params.projectId,
        analysisId,
        title: draft.title.slice(0, 200),
        supportingFinding: draft.supportingFinding.slice(0, 1500),
        evidence: draft.evidence.slice(0, 1500),
        potentialBenefit: (draft.potentialBenefit || '').slice(0, 1000),
        potentialRisk: (draft.potentialRisk || '').slice(0, 1000),
        assumptions: (draft.assumptions || '').slice(0, 1000),
        priority: draft.priority,
        nextSteps: (draft.nextSteps || '').slice(0, 1500),
        status: 'suggested',
        userNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const recSnap = await getDoc(doc(db, 'recommendations', recId));
      createdRecs.push({ id: recId, ...(recSnap.data() as Omit<RecommendationRecord, 'id'>) });
    }

    await updateDoc(doc(db, 'projects', params.projectId), {
      activeDatasetId: params.datasetId,
      analysisCount: params.currentAnalysisCount + 1,
      updatedAt: serverTimestamp(),
    });

    await logActivity(
      params.uid,
      params.projectId,
      'analysis_completed',
      'analysis',
      analysisId,
      `Ran analysis "${params.title}" on version v${params.datasetVersionNumber}`
    );

    const snap = await getDoc(doc(db, 'analyses', analysisId));
    return {
      analysis: { id: analysisId, ...(snap.data() as Omit<AnalysisRecord, 'id'>) },
      recommendations: createdRecs,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `analyses/${analysisId}`);
  }
}

export async function saveAnalysisTranslation(
  analysisId: string,
  targetLanguage: LanguageCode,
  translatedAi: AiInterpretationResult,
  existingTranslations?: Partial<Record<LanguageCode, AiInterpretationResult>>
): Promise<void> {
  try {
    const cleanTranslated = JSON.parse(JSON.stringify(translatedAi)) as AiInterpretationResult;
    const merged = {
      ...(existingTranslations || {}),
      [targetLanguage]: cleanTranslated,
    };
    await updateDoc(doc(db, 'analyses', analysisId), {
      aiTranslations: merged,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `analyses/${analysisId}`);
  }
}

export async function createOrLoadConversation(
  uid: string,
  projectId: string,
  datasetId: string,
  title: string
): Promise<ConversationRecord> {
  const id = makeId('conv');
  try {
    await setDoc(doc(db, 'conversations', id), {
      ownerId: uid,
      projectId,
      datasetId,
      title: title.slice(0, 180),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, 'conversations', id));
    return { id, ...(snap.data() as Omit<ConversationRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `conversations/${id}`);
  }
}

export async function loadConversationMessages(
  uid: string,
  conversationId: string
): Promise<ChatMessageRecord[]> {
  try {
    const q = query(
      collection(db, 'messages'),
      where('ownerId', '==', uid),
      where('conversationId', '==', conversationId),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessageRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'messages');
  }
}

export async function saveChatMessage(params: {
  uid: string;
  projectId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  verifiedCalculations?: VerifiedCalculationNote[];
  suggestedChart?: SuggestedChartSpec;
}): Promise<ChatMessageRecord> {
  const id = makeId('msg');
  try {
    await setDoc(doc(db, 'messages', id), {
      ownerId: params.uid,
      projectId: params.projectId,
      conversationId: params.conversationId,
      role: params.role,
      content: params.content.slice(0, 20000),
      ...(params.verifiedCalculations?.length
        ? { verifiedCalculations: params.verifiedCalculations.slice(0, 20) }
        : {}),
      ...(params.suggestedChart ? { suggestedChart: params.suggestedChart } : {}),
      createdAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, 'messages', id));
    return { id, ...(snap.data() as Omit<ChatMessageRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `messages/${id}`);
  }
}

export async function saveVisualization(params: Omit<VisualizationRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<VisualizationRecord> {
  const id = makeId('viz');
  try {
    const xCols = (params.xColumns || []).slice(0, 40).map((c) => String(c).slice(0, 120));
    const yCols = (params.yColumns || []).slice(0, 20).map((c) => String(c).slice(0, 120));
    const rowIndices = (params.selectedRowIndices || [])
      .filter((n) => Number.isInteger(n) && n >= 0)
      .slice(0, 30);

    await setDoc(doc(db, 'visualizations', id), {
      ownerId: params.ownerId,
      projectId: params.projectId,
      datasetId: params.datasetId,
      datasetVersionId: params.datasetVersionId,
      title: params.title.slice(0, 160),
      chartType: params.chartType,
      xColumn: (params.xColumn || '__ROW_INDEX__').slice(0, 120),
      yColumn: (params.yColumn || '').slice(0, 120),
      aggregation: params.aggregation,
      ...(params.orientation ? { orientation: params.orientation } : {}),
      ...(xCols.length > 0 ? { xColumns: xCols } : {}),
      ...(yCols.length > 0 ? { yColumns: yCols } : {}),
      ...(params.rowLabelColumn !== undefined
        ? { rowLabelColumn: params.rowLabelColumn.slice(0, 120) }
        : {}),
      ...(rowIndices.length > 0 ? { selectedRowIndices: rowIndices } : {}),
      filterColumn: (params.filterColumn || '').slice(0, 120),
      filterValue: (params.filterValue || '').slice(0, 120),
      includeInReport: params.includeInReport,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      params.ownerId,
      params.projectId,
      'visualization_saved',
      'visualization',
      id,
      `Saved ${params.chartType} chart "${params.title}"`
    );
    const snap = await getDoc(doc(db, 'visualizations', id));
    return { id, ...(snap.data() as Omit<VisualizationRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `visualizations/${id}`);
  }
}

export async function updateVisualization(
  vizId: string,
  patch: Partial<
    Pick<
      VisualizationRecord,
      | 'title'
      | 'chartType'
      | 'xColumn'
      | 'yColumn'
      | 'aggregation'
      | 'orientation'
      | 'xColumns'
      | 'yColumns'
      | 'rowLabelColumn'
      | 'selectedRowIndices'
      | 'filterColumn'
      | 'filterValue'
      | 'includeInReport'
    >
  >
): Promise<void> {
  try {
    await updateDoc(doc(db, 'visualizations', vizId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `visualizations/${vizId}`);
  }
}

export async function deleteVisualization(vizId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'visualizations', vizId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `visualizations/${vizId}`);
  }
}

export async function updateRecommendationAndLogDecision(params: {
  uid: string;
  projectId: string;
  recommendation: RecommendationRecord;
  action: 'approved' | 'rejected' | 'modified';
  updates?: Partial<
    Pick<
      RecommendationRecord,
      'title' | 'supportingFinding' | 'evidence' | 'potentialBenefit' | 'potentialRisk' | 'assumptions' | 'priority' | 'nextSteps' | 'userNotes'
    >
  >;
}): Promise<DecisionRecord> {
  const decisionId = makeId('dec');
  try {
    await updateDoc(doc(db, 'recommendations', params.recommendation.id), {
      title: (params.updates?.title ?? params.recommendation.title).slice(0, 200),
      supportingFinding: (params.updates?.supportingFinding ?? params.recommendation.supportingFinding).slice(0, 1500),
      evidence: (params.updates?.evidence ?? params.recommendation.evidence).slice(0, 1500),
      potentialBenefit: (params.updates?.potentialBenefit ?? params.recommendation.potentialBenefit ?? '').slice(0, 1000),
      potentialRisk: (params.updates?.potentialRisk ?? params.recommendation.potentialRisk ?? '').slice(0, 1000),
      assumptions: (params.updates?.assumptions ?? params.recommendation.assumptions ?? '').slice(0, 1000),
      priority: params.updates?.priority ?? params.recommendation.priority,
      nextSteps: (params.updates?.nextSteps ?? params.recommendation.nextSteps ?? '').slice(0, 1500),
      userNotes: (params.updates?.userNotes ?? params.recommendation.userNotes ?? '').slice(0, 2000),
      status: params.action,
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'decisions', decisionId), {
      ownerId: params.uid,
      projectId: params.projectId,
      recommendationId: params.recommendation.id,
      title: (params.updates?.title ?? params.recommendation.title).slice(0, 200),
      actionTaken: params.action,
      notes: (params.updates?.userNotes ?? params.recommendation.userNotes ?? '').slice(0, 2000),
      decidedAt: serverTimestamp(),
    });

    await logActivity(
      params.uid,
      params.projectId,
      `decision_${params.action}`,
      'recommendation',
      params.recommendation.id,
      `User ${params.action} recommendation "${params.updates?.title ?? params.recommendation.title}"`
    );

    const snap = await getDoc(doc(db, 'decisions', decisionId));
    return { id: decisionId, ...(snap.data() as Omit<DecisionRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `recommendations/${params.recommendation.id}`);
  }
}

export async function createRecommendationRecord(params: {
  uid: string;
  projectId: string;
  analysisId: string;
  draft: {
    title: string;
    supportingFinding: string;
    evidence: string;
    potentialBenefit?: string;
    potentialRisk?: string;
    assumptions?: string;
    priority: 'high' | 'medium' | 'low';
    nextSteps?: string;
  };
}): Promise<RecommendationRecord> {
  const id = makeId('rec');
  try {
    await setDoc(doc(db, 'recommendations', id), {
      ownerId: params.uid,
      projectId: params.projectId,
      analysisId: params.analysisId,
      title: params.draft.title.slice(0, 200),
      supportingFinding: params.draft.supportingFinding.slice(0, 1500),
      evidence: params.draft.evidence.slice(0, 1500),
      potentialBenefit: (params.draft.potentialBenefit || '').slice(0, 1000),
      potentialRisk: (params.draft.potentialRisk || '').slice(0, 1000),
      assumptions: (params.draft.assumptions || '').slice(0, 1000),
      priority: params.draft.priority,
      nextSteps: (params.draft.nextSteps || '').slice(0, 1500),
      status: 'suggested',
      userNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, 'recommendations', id));
    return { id, ...(snap.data() as Omit<RecommendationRecord, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `recommendations/${id}`);
  }
}

export async function deleteRecommendationRecord(recId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'recommendations', recId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `recommendations/${recId}`);
  }
}

function serializeReportSectionsForFirestore(sections: ReportRecord['sections']) {
  return (sections || []).slice(0, 40).map((sec) => {
    const clean: Record<string, unknown> = {
      id: String(sec.id || `sec_${Date.now()}`),
      type: sec.type || 'custom',
      heading: String(sec.heading || ''),
      body: String(sec.body || ''),
    };
    if (Array.isArray(sec.tableHeaders) && sec.tableHeaders.length > 0) {
      clean.tableHeaders = sec.tableHeaders.map((h) => String(h ?? ''));
    }
    if (Array.isArray(sec.tableRows) && sec.tableRows.length > 0) {
      // Firestore forbids nested arrays (string[][]), so wrap each row as { cells: [...] }
      clean.tableRows = sec.tableRows.map((row) => ({
        cells: Array.isArray(row)
          ? row.map((cell) =>
              cell === undefined || cell === null ? '' : typeof cell === 'number' || typeof cell === 'string' ? cell : String(cell)
            )
          : Array.isArray((row as { cells?: unknown[] })?.cells)
          ? (row as { cells: Array<string | number> }).cells.map((cell) =>
              cell === undefined || cell === null ? '' : cell
            )
          : [],
      }));
    }
    if (sec.chartVisualizationId) {
      clean.chartVisualizationId = String(sec.chartVisualizationId);
    }
    return clean;
  });
}

function hydrateReportSections(rawSections: unknown): ReportRecord['sections'] {
  if (!Array.isArray(rawSections)) return [];
  return rawSections.map((sec: any, idx: number) => {
    const hydrated: ReportRecord['sections'][number] = {
      id: typeof sec?.id === 'string' ? sec.id : `sec_${idx}`,
      type: sec?.type || 'custom',
      heading: typeof sec?.heading === 'string' ? sec.heading : '',
      body: typeof sec?.body === 'string' ? sec.body : '',
    };
    if (Array.isArray(sec?.tableHeaders)) {
      hydrated.tableHeaders = sec.tableHeaders.map((h: unknown) => String(h ?? ''));
    }
    if (Array.isArray(sec?.tableRows)) {
      hydrated.tableRows = sec.tableRows.map((row: any) => {
        if (Array.isArray(row)) return row;
        if (row && Array.isArray(row.cells)) return row.cells;
        return [];
      });
    }
    if (typeof sec?.chartVisualizationId === 'string' && sec.chartVisualizationId) {
      hydrated.chartVisualizationId = sec.chartVisualizationId;
    }
    return hydrated;
  });
}

export function serializeCoverPageForFirestore(coverPage?: ReportCoverPage): ReportCoverPage | undefined {
  if (!coverPage) return undefined;
  return {
    enabled: Boolean(coverPage.enabled),
    title: String(coverPage.title || '').slice(0, 220),
    subtitle: String(coverPage.subtitle || '').slice(0, 300),
    authorName: String(coverPage.authorName || '').slice(0, 140),
    authorRole: String(coverPage.authorRole || '').slice(0, 140),
    organization: String(coverPage.organization || '').slice(0, 180),
    preparedFor: String(coverPage.preparedFor || '').slice(0, 180),
    dateText: String(coverPage.dateText || '').slice(0, 120),
    notes: String(coverPage.notes || '').slice(0, 800),
  };
}

export async function saveGeneratedReport(params: {
  uid: string;
  projectId: string;
  analysisId: string;
  datasetVersionId: string;
  title: string;
  audienceType: string;
  customAudienceDesc?: string;
  language: LanguageCode;
  reportingPeriod?: string;
  detailLevel: ReportDetailLevel;
  coverPage?: ReportCoverPage;
  sections: ReportSection[];
}): Promise<ReportRecord> {
  const id = makeId('rep');
  try {
    const cleanCover = serializeCoverPageForFirestore(params.coverPage);
    await setDoc(doc(db, 'reports', id), {
      ownerId: params.uid,
      projectId: params.projectId,
      analysisId: params.analysisId,
      datasetVersionId: params.datasetVersionId,
      title: params.title.slice(0, 220),
      audienceType: params.audienceType.slice(0, 120),
      customAudienceDesc: (params.customAudienceDesc || '').slice(0, 600),
      language: params.language,
      reportingPeriod: (params.reportingPeriod || '').slice(0, 120),
      detailLevel: params.detailLevel,
      ...(cleanCover ? { coverPage: cleanCover } : {}),
      sections: serializeReportSectionsForFirestore(params.sections),
      isOutdated: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      params.uid,
      params.projectId,
      'report_generated',
      'report',
      id,
      `Generated ${params.language.toUpperCase()} report for ${params.audienceType}: "${params.title}"`
    );
    const snap = await getDoc(doc(db, 'reports', id));
    const raw = snap.data() as Omit<ReportRecord, 'id'>;
    return { id, ...raw, sections: hydrateReportSections(raw.sections) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
  }
}

export async function updateReportContent(
  uid: string,
  projectId: string,
  reportId: string,
  title: string,
  reportingPeriod: string,
  sections: ReportSection[],
  coverPage?: ReportCoverPage
): Promise<void> {
  try {
    const cleanCover = serializeCoverPageForFirestore(coverPage);
    await updateDoc(doc(db, 'reports', reportId), {
      title: title.slice(0, 220),
      reportingPeriod: reportingPeriod.slice(0, 120),
      ...(cleanCover ? { coverPage: cleanCover } : {}),
      sections: serializeReportSectionsForFirestore(sections),
      updatedAt: serverTimestamp(),
    });
    await logActivity(uid, projectId, 'report_edited', 'report', reportId, `Saved edits to "${title}"`);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function deleteReportRecord(reportId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reports', reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reports/${reportId}`);
  }
}

export async function logActivity(
  uid: string,
  projectId: string,
  action: string,
  targetType: string,
  targetId: string,
  details: string
): Promise<void> {
  const id = makeId('act');
  try {
    await setDoc(doc(db, 'activities', id), {
      ownerId: uid,
      projectId,
      action: action.slice(0, 100),
      targetType: targetType.slice(0, 60),
      targetId: targetId.slice(0, 128),
      details: details.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `activities/${id}`);
  }
}
