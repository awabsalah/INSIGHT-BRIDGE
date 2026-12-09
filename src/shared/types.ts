export type LanguageCode = 'en' | 'ar' | 'hi' | 'ur';
export type ThemeMode = 'light' | 'dark';
export type SourceType = 'xlsx' | 'xls' | 'csv' | 'pdf' | 'image' | 'paste' | 'text' | 'json' | 'docx';
export type VersionKind = 'original' | 'working' | 'cleaned';

export type ColumnDataType =
  | 'number'
  | 'currency'
  | 'percentage'
  | 'date'
  | 'boolean'
  | 'categorical'
  | 'text'
  | 'identifier';

export type DataRow = Record<string, string | number | boolean | null>;

export interface ColumnProfile {
  name: string;
  inferredType: ColumnDataType;
  nonNullCount: number;
  nullCount: number;
  uniqueCount: number;
  isCandidateKey: boolean;
  sampleValues: Array<string | number | boolean | null>;
}

export interface DataQualityIssue {
  id: string;
  issueType:
    | 'missing_values'
    | 'duplicate_records'
    | 'inconsistent_format'
    | 'invalid_value'
    | 'outliers'
    | 'inconsistent_casing'
    | 'type_mismatch';
  severity: 'high' | 'medium' | 'low';
  affectedColumn: string;
  affectedCount: number;
  exampleRecords: Array<{ rowIndex: number; value: unknown }>;
  suggestedCorrection: string;
  confidence: number; // 0 to 1
}

export interface AnalyticalOpportunity {
  category: 'kpi' | 'trend' | 'relationship' | 'comparison' | 'method' | 'visualization' | 'question';
  title: string;
  description: string;
  columns: string[];
}

export interface DatasetProfile {
  rowCount: number;
  columnCount: number;
  columns: ColumnProfile[];
  candidateKeys: string[];
  duplicateRowCount: number;
  missingCellCount: number;
  completenessScore: number; // deterministic 0..100 percentage of non-null cells
  issues: DataQualityIssue[];
  opportunities: AnalyticalOpportunity[];
  warnings: string[];
}

export interface HistogramBin {
  label: string;
  min: number;
  max: number;
  count: number;
}

export interface DescriptiveStats {
  column: string;
  count: number;
  missingCount: number;
  sum: number;
  mean: number;
  median: number;
  mode: number | null;
  min: number;
  max: number;
  range: number;
  variance: number;
  sampleVariance: number;
  standardDeviation: number;
  p10: number;
  q25: number;
  q50: number;
  q75: number;
  p90: number;
  iqr: number;
  histogram: HistogramBin[];
}

export interface CategoricalSummary {
  column: string;
  uniqueCount: number;
  missingCount: number;
  topValues: Array<{ value: string; count: number; percentage: number }>;
}

export interface CorrelationPair {
  columnA: string;
  columnB: string;
  pearsonR: number;
  strength: 'strong' | 'moderate' | 'weak';
  direction: 'positive' | 'negative' | 'none';
  sampleSize: number;
}

export interface AnomalyRecord {
  rowIndex: number;
  column: string;
  value: number;
  method: 'iqr' | 'zscore';
  zScore: number;
  expectedRange: string;
}

export interface GroupAggregation {
  groupColumn: string;
  metricColumn: string;
  groups: Array<{
    groupValue: string;
    count: number;
    sum: number;
    mean: number;
    min: number;
    max: number;
    sharePercent: number;
  }>;
}

export interface PeriodComparison {
  dateColumn: string;
  metricColumn: string;
  periods: Array<{
    period: string;
    count: number;
    sum: number;
    mean: number;
    changeAbs: number | null;
    changePct: number | null;
  }>;
  overallGrowthPct: number | null;
}

export interface FinancialIndicators {
  detected: boolean;
  revenueColumn?: string;
  expenseColumn?: string;
  profitColumn?: string;
  budgetColumn?: string;
  totalRevenue?: number;
  totalExpenses?: number;
  netProfit?: number;
  profitMarginPct?: number;
  budgetVariance?: number;
  budgetVariancePct?: number;
}

export interface ForecastPoint {
  periodLabel: string;
  predicted: number;
  lowerBound: number;
  upperBound: number;
}

export interface ForecastResult {
  eligible: boolean;
  reason: string;
  dateColumn?: string;
  targetColumn?: string;
  method?: string;
  rSquared?: number;
  slopePerPeriod?: number;
  seasonalityNote?: string;
  assumptions?: string[];
  historicalPoints?: Array<{ periodLabel: string; actual: number }>;
  forecastPoints?: ForecastPoint[];
}

export interface DeterministicAnalysisResult {
  generatedAtIso: string;
  rowCount: number;
  columnCount: number;
  numericStats: DescriptiveStats[];
  categoricalSummaries: CategoricalSummary[];
  correlations: CorrelationPair[];
  anomalies: AnomalyRecord[];
  groupAggregations: GroupAggregation[];
  periodComparisons: PeriodComparison[];
  financialIndicators: FinancialIndicators;
  forecast: ForecastResult;
}

export interface AiEvidenceClaim {
  title: string;
  statement: string;
  category: 'verified_observation' | 'calculated_finding' | 'ai_interpretation' | 'hypothesis';
  evidenceRef: string;
  confidence?: 'high' | 'medium' | 'low';
}

export interface AiRecommendationDraft {
  title: string;
  supportingFinding: string;
  evidence: string;
  potentialBenefit: string;
  potentialRisk: string;
  assumptions: string;
  priority: 'high' | 'medium' | 'low';
  nextSteps: string;
}

export interface AiInterpretationResult {
  executiveSummary: string;
  findings: AiEvidenceClaim[];
  risks: string[];
  opportunities: string[];
  investigationAreas: string[];
  recommendations: AiRecommendationDraft[];
  limitations: string[];
}

export interface CleaningSuggestion {
  id: string;
  rowIndex: number;
  column: string;
  originalValue: string | number | boolean | null;
  suggestedValue: string | number | boolean | null;
  explanation: string;
  reason: string;
  confidence: 'high' | 'medium' | 'low';
  status: 'pending' | 'accepted' | 'rejected';
}

export type ChartType = 'bar' | 'line' | 'pie' | 'donut' | 'area' | 'scatter' | 'histogram';
export type AggregationType = 'sum' | 'avg' | 'count' | 'min' | 'max' | 'none';

export interface SuggestedChartSpec {
  title: string;
  chartType: ChartType;
  xColumn: string;
  yColumn?: string;
  aggregation: AggregationType;
  orientation?: 'columns' | 'rows';
  xColumns?: string[];
  yColumns?: string[];
  rowLabelColumn?: string;
  selectedRowIndices?: number[];
}

export type PredefinedAudienceId =
  | 'top_management'
  | 'middle_management'
  | 'first_line_management'
  | 'finance_managers'
  | 'marketing_managers'
  | 'hr_managers'
  | 'engineers'
  | 'investors'
  | 'researchers'
  | 'general_audience';

export type ReportDetailLevel = 'executive' | 'standard' | 'comprehensive';

export interface ReportSection {
  id: string;
  type:
    | 'executive_summary'
    | 'key_findings'
    | 'kpis'
    | 'table'
    | 'chart'
    | 'comparisons'
    | 'risks'
    | 'opportunities'
    | 'recommendations'
    | 'conclusion'
    | 'custom';
  heading: string;
  body: string;
  tableHeaders?: string[];
  tableRows?: Array<Array<string | number>>;
  chartVisualizationId?: string;
}

export interface ReportCoverPage {
  enabled: boolean;
  title?: string;
  subtitle?: string;
  authorName?: string;
  authorRole?: string;
  organization?: string;
  preparedFor?: string;
  dateText?: string;
  notes?: string;
}

export interface CustomReportSectionRequest {
  id?: string;
  heading: string;
  instructions?: string;
}

export interface ProjectRecord {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  status: 'active' | 'archived';
  activeDatasetId?: string;
  datasetCount: number;
  analysisCount: number;
  reportCount: number;
  createdAt: any;
  updatedAt: any;
}

export interface DatasetRecord {
  id: string;
  ownerId: string;
  projectId: string;
  name: string;
  sourceType: SourceType;
  originalFileName?: string;
  originalStoragePath?: string;
  fileSizeBytes?: number;
  selectedSheet?: string;
  sheetNames?: string[];
  activeVersionId: string;
  rowCount: number;
  columnCount: number;
  isOutdated: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface DatasetVersionRecord {
  id: string;
  ownerId: string;
  projectId: string;
  datasetId: string;
  versionNumber: number;
  kind: VersionKind;
  label: string;
  rowCount: number;
  columnCount: number;
  columns: ColumnProfile[];
  qualitySummary?: {
    completenessScore: number;
    duplicateRowCount: number;
    missingCellCount: number;
    issueCount: number;
  };
  storagePath?: string;
  chunkCount: number;
  changeSummary?: string;
  createdAt: any;
}

export interface AnalysisRecord {
  id: string;
  ownerId: string;
  projectId: string;
  datasetId: string;
  datasetVersionId: string;
  datasetVersionNumber: number;
  title: string;
  status: 'completed' | 'outdated';
  isStale: boolean;
  metricsSummary: DeterministicAnalysisResult;
  aiInterpretation?: AiInterpretationResult;
  language?: LanguageCode;
  aiTranslations?: Partial<Record<LanguageCode, AiInterpretationResult>>;
  createdAt: any;
  updatedAt: any;
}

export interface ConversationRecord {
  id: string;
  ownerId: string;
  projectId: string;
  datasetId: string;
  title: string;
  createdAt: any;
  updatedAt: any;
}

export interface VerifiedCalculationNote {
  operation: string;
  parameters: Record<string, unknown>;
  resultSummary: string;
}

export interface ChatMessageRecord {
  id: string;
  ownerId: string;
  projectId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  verifiedCalculations?: VerifiedCalculationNote[];
  suggestedChart?: SuggestedChartSpec;
  createdAt: any;
}

export interface VisualizationRecord {
  id: string;
  ownerId: string;
  projectId: string;
  datasetId: string;
  datasetVersionId: string;
  title: string;
  chartType: ChartType;
  xColumn: string;
  yColumn?: string;
  aggregation: AggregationType;
  orientation?: 'columns' | 'rows';
  xColumns?: string[];
  yColumns?: string[];
  rowLabelColumn?: string;
  selectedRowIndices?: number[];
  filterColumn?: string;
  filterValue?: string;
  includeInReport: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface RecommendationRecord {
  id: string;
  ownerId: string;
  projectId: string;
  analysisId: string;
  title: string;
  supportingFinding: string;
  evidence: string;
  potentialBenefit?: string;
  potentialRisk?: string;
  assumptions?: string;
  priority: 'high' | 'medium' | 'low';
  nextSteps?: string;
  status: 'suggested' | 'approved' | 'rejected' | 'modified';
  userNotes?: string;
  createdAt: any;
  updatedAt: any;
}

export interface DecisionRecord {
  id: string;
  ownerId: string;
  projectId: string;
  recommendationId: string;
  title: string;
  actionTaken: 'approved' | 'rejected' | 'modified';
  notes?: string;
  decidedAt: any;
}

export interface ReportRecord {
  id: string;
  ownerId: string;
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
  isOutdated: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface ActivityRecord {
  id: string;
  ownerId: string;
  projectId: string;
  action: string;
  targetType: string;
  targetId?: string;
  details: string;
  createdAt: any;
}

export interface ParsedDatasetPayload {
  fileName: string;
  sourceType: SourceType;
  fileSizeBytes: number;
  sheetNames: string[];
  selectedSheet?: string;
  columns: string[];
  rows: DataRow[];
  profile: DatasetProfile;
  extractionNotes: string[];
  isScannedPdf?: boolean;
  needsAiStructuring?: boolean;
  wasAutoStructured?: boolean;
  rawExtractedText?: string;
  aiStructuringError?: string;
}
