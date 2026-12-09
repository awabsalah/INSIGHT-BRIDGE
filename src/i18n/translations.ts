import type { LanguageCode } from '../shared/types';

export interface TranslationDictionary {
  brandName: string;
  tagline: string;
  nav: {
    dashboard: string;
    projects: string;
    workspace: string;
    chat: string;
    analyses: string;
    visualizations: string;
    decisions: string;
    reports: string;
    settings: string;
  };
  auth: {
    signInTitle: string;
    signInSubtitle: string;
    signInButton: string;
    signOut: string;
    signingIn: string;
    privateWorkspaceNotice: string;
  };
  common: {
    loading: string;
    save: string;
    cancel: string;
    delete: string;
    confirmDelete: string;
    create: string;
    rename: string;
    open: string;
    search: string;
    filter: string;
    sort: string;
    exportPdf: string;
    exportExcel: string;
    exportPptx: string;
    retry: string;
    refresh: string;
    noProjectSelected: string;
    noDatasetSelected: string;
    selectProjectPrompt: string;
    uploadDatasetPrompt: string;
    outdatedWarning: string;
    rows: string;
    columns: string;
    completeness: string;
    issues: string;
    lightTheme: string;
    darkTheme: string;
    language: string;
    notifications: string;
    noNotifications: string;
    bgWorkingUpload: string;
    bgWorkingClean: string;
    bgWorkingAnalysis: string;
    bgWorkingDecisions: string;
    bgWorkingReport: string;
  };
  projects: {
    title: string;
    subtitle: string;
    newProject: string;
    newProjectSubtitle: string;
    existingProjects: string;
    projectName: string;
    description: string;
    recentActivity: string;
    emptyTitle: string;
    emptyDesc: string;
    datasetsCount: string;
    analysesCount: string;
  };
  workspace: {
    title: string;
    uploadFile: string;
    pasteData: string;
    dragDrop: string;
    supportedFormats: string;
    sheetSelect: string;
    importDestination: string;
    addToCurrentProject: string;
    createNewProjectForFile: string;
    newProjectNameLabel: string;
    profileTab: string;
    qualityTab: string;
    editorTab: string;
    versionsTab: string;
    runAiCleaning: string;
    saveWorkingVersion: string;
    saveCleanedVersion: string;
    undo: string;
    redo: string;
    addRow: string;
    addColumn: string;
    removeDuplicates: string;
    fillMissing: string;
    accept: string;
    reject: string;
    acceptSelected: string;
    rejectSelected: string;
    aiOcrExtract: string;
    autoStructuredBadge: string;
    aiStructureBtn: string;
    aiStructureHintPlaceholder: string;
    parseAnyDataBtn: string;
    pasteAnyPlaceholder: string;
  };
  analyses: {
    title: string;
    runAnalysis: string;
    running: string;
    descriptiveStats: string;
    correlations: string;
    anomalies: string;
    comparisons: string;
    forecast: string;
    aiFindings: string;
    financialIndicators: string;
    limitations: string;
    versionPrefix: string;
    outdatedTag: string;
    noAnalysisTitle: string;
    noAnalysisDesc: string;
    translatingInsights: string;
    aiNotePrefix: string;
    evidenceLabel: string;
    risksLabel: string;
    opportunitiesLabel: string;
    confidenceSuffix: string;
    confidenceLevels: { high: string; medium: string; low: string };
    categories: {
      verified_observation: string;
      calculated_finding: string;
      ai_interpretation: string;
      hypothesis: string;
    };
    totalLabel: string;
    expensesLabel: string;
    netProfitLabel: string;
    profitMarginLabel: string;
    noNumericCols: string;
    colHeader: string;
    countHeader: string;
    sumHeader: string;
    meanHeader: string;
    medianHeader: string;
    minHeader: string;
    maxHeader: string;
    stdDevHeader: string;
    quartilesHeader: string;
    requiresTwoNumeric: string;
    strengths: { strong: string; moderate: string; weak: string };
    directions: { positive: string; negative: string; none: string };
    noAnomalies: string;
    rowLabel: string;
    expectedLabel: string;
    forecastNotGenerated: string;
    forecastRequiresDate: string;
    forecastMinPeriods: string;
    forecastZeroVariance: string;
    methodLabel: string;
    methodOlsName: string;
    slopeLabel: string;
    perPeriodLabel: string;
    actualSeries: string;
    forecastSeries: string;
    seasonalityShort: string;
    seasonalityOscillating: string;
    seasonalityMonotonic: string;
  };
  chat: {
    title: string;
    subtitle: string;
    placeholder: string;
    send: string;
    newConversation: string;
    suggestedQuestions: string;
    verifiedCalculations: string;
    addSuggestedChart: string;
  };
  visualizations: {
    title: string;
    subtitle: string;
    createChart: string;
    chartTitle: string;
    chartType: string;
    xAxis: string;
    yAxis: string;
    aggregation: string;
    includeInReport: string;
    emptyTitle: string;
    orientationLabel: string;
    columnsMode: string;
    rowsMode: string;
    swapAxes: string;
    rowIndexOption: string;
    recordCountOption: string;
    extraYSeries: string;
    rowLabelCol: string;
    xColumnsSelect: string;
    yRowsSelect: string;
    filterRowsOptional: string;
    selectAll: string;
    clearAll: string;
    filterColumnLabel: string;
    filterValueLabel: string;
    savedChartsTitle: string;
    livePreview: string;
    rowsSuffix: string;
    colsSuffix: string;
  };
  decisions: {
    title: string;
    subtitle: string;
    suggestedTab: string;
    decidedTab: string;
    auditLogTab: string;
    approve: string;
    reject: string;
    edit: string;
    alternatives: string;
    notes: string;
    priority: string;
    evidence: string;
    statusLabel: string;
    supportingFindingLabel: string;
    benefitLabel: string;
    riskLabel: string;
    assumptionsLabel: string;
    nextStepsLabel: string;
    notesPlaceholder: string;
    saveModification: string;
    noDecisionsYet: string;
    noPendingTitle: string;
    noReviewedTitle: string;
    emptyDesc: string;
    priorities: { high: string; medium: string; low: string };
    statuses: { suggested: string; approved: string; rejected: string; modified: string };
  };
  reports: {
    title: string;
    generatorTab: string;
    editorTab: string;
    selectAudiences: string;
    customAudience: string;
    reportLanguage: string;
    reportTitle: string;
    reportingPeriod: string;
    detailLevel: string;
    customInstructions: string;
    generateReports: string;
    generating: string;
    addSection: string;
    saveChanges: string;
    savedReports: string;
    autoPresetToggle: string;
    autoPresetHint: string;
    resetPreset: string;
    sectionsToInclude: string;
    customSectionsTitle: string;
    customSectionsHelp: string;
    customSectionHeadingPlaceholder: string;
    customSectionFocusPlaceholder: string;
    addCustomSection: string;
    coverPageToggle: string;
    coverPageOptionalHint: string;
    coverPageTitle: string;
    coverPageSubtitle: string;
    coverAuthorName: string;
    coverAuthorRole: string;
    coverOrganization: string;
    coverPreparedFor: string;
    coverDateText: string;
    coverNotes: string;
    savedChartsCurrentDatasetOnly: string;
    noSavedChartsForDataset: string;
    savedChartsManualSelectHint: string;
  };
  settings: {
    title: string;
    accountInfo: string;
    interfaceLanguage: string;
    defaultReportLanguage: string;
    themePreference: string;
    securityPrivacy: string;
    privacySummary: string;
    sessionManagement: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    brandName: 'INSIGHT BRIDGE',
    tagline: 'From Raw Data to Meaningful Insights and Better Decisions.',
    nav: {
      dashboard: 'Dashboard',
      projects: 'My Projects',
      workspace: 'Data Workspace',
      chat: 'AI Data Chat',
      analyses: 'Analyses',
      visualizations: 'Visualizations',
      decisions: 'Decision Intelligence',
      reports: 'Reports',
      settings: 'Settings',
    },
    auth: {
      signInTitle: 'Sign in to INSIGHT BRIDGE',
      signInSubtitle: 'Universal AI-powered data analysis, reporting, and decision intelligence in a private workspace.',
      signInButton: 'Continue with Google',
      signOut: 'Sign Out',
      signingIn: 'Signing in...',
      privateWorkspaceNotice: 'Every workspace is strictly private to your authenticated Google account.',
    },
    common: {
      loading: 'Loading...',
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      confirmDelete: 'Confirm Delete',
      create: 'Create',
      rename: 'Rename',
      open: 'Open',
      search: 'Search...',
      filter: 'Filter',
      sort: 'Sort',
      exportPdf: 'Export PDF',
      exportExcel: 'Export Excel (.xlsx)',
      exportPptx: 'Export Presentation (.pptx)',
      retry: 'Retry',
      refresh: 'Refresh',
      noProjectSelected: 'No project selected',
      noDatasetSelected: 'No dataset active',
      selectProjectPrompt: 'Select or create a project in My Projects to start working.',
      uploadDatasetPrompt: 'Upload an Excel, CSV, or PDF file or paste tabular data in Data Workspace.',
      outdatedWarning: 'Dataset was updated after this item was generated. Re-run analysis or regenerate report.',
      rows: 'Rows',
      columns: 'Columns',
      completeness: 'Completeness',
      issues: 'Quality Issues',
      lightTheme: 'Light',
      darkTheme: 'Dark',
      language: 'Language',
      notifications: 'Notifications',
      noNotifications: 'All analyses and reports are up to date.',
      bgWorkingUpload: 'Importing & structuring file...',
      bgWorkingClean: 'Generating AI cleaning suggestions...',
      bgWorkingAnalysis: 'Running full analysis in background...',
      bgWorkingDecisions: 'Generating decision alternatives...',
      bgWorkingReport: 'Generating reports in background...',
    },
    projects: {
      title: 'My Projects',
      subtitle: 'Manage your private analytical workspaces, datasets, analyses, and reports.',
      newProject: 'New Project',
      newProjectSubtitle: 'Create a separate workspace to upload and analyze a new file independently.',
      existingProjects: 'Or open an existing project to continue editing',
      projectName: 'Project Name',
      description: 'Description',
      recentActivity: 'Recent Activity',
      emptyTitle: 'No projects yet',
      emptyDesc: 'Create your first analytical project to upload datasets and generate audience-tailored reports.',
      datasetsCount: 'Datasets',
      analysesCount: 'Analyses',
    },
    workspace: {
      title: 'Data Workspace',
      uploadFile: 'Upload File',
      pasteData: 'Copy & Paste Data',
      dragDrop: 'Drag and drop Excel, CSV, PDF, Word (.docx), Images (PNG/JPG/WEBP), Text/Notes, JSON, or XML files here—tabular or unstructured.',
      supportedFormats: 'Max 50 MB · Reads ordinary images, notes & documents and converts them into analyzable tables',
      sheetSelect: 'Worksheet',
      importDestination: 'Where should this dataset be saved?',
      addToCurrentProject: 'Add to current project',
      createNewProjectForFile: 'Create a new project for this file',
      newProjectNameLabel: 'New Project Name',
      profileTab: 'Data Profile',
      qualityTab: 'Quality Review',
      editorTab: 'Spreadsheet Editor',
      versionsTab: 'Version History',
      runAiCleaning: 'Suggest AI Cleaning Fixes',
      saveWorkingVersion: 'Save Working Version',
      saveCleanedVersion: 'Save as Cleaned Dataset',
      undo: 'Undo',
      redo: 'Redo',
      addRow: 'Add Row',
      addColumn: 'Add Column',
      removeDuplicates: 'Remove Duplicates',
      fillMissing: 'Fill Missing Values',
      accept: 'Accept',
      reject: 'Reject',
      acceptSelected: 'Accept Selected',
      rejectSelected: 'Reject Selected',
      aiOcrExtract: 'Run AI OCR Extraction',
      autoStructuredBadge: 'Automatically converted from unstructured/raw content into an analyzable table.',
      aiStructureBtn: 'Auto-Structure with AI',
      aiStructureHintPlaceholder: 'Optional instruction (e.g., Extract date, item, category, and amount)',
      parseAnyDataBtn: 'Parse & Auto-Structure Data',
      pasteAnyPlaceholder: 'Paste tables (CSV/TSV/Markdown), JSON, invoices, notes, logs, or ordinary text—Insight Bridge will convert it automatically...',
    },
    analyses: {
      title: 'Deterministic & AI Analyses',
      runAnalysis: 'Run Full Analysis',
      running: 'Calculating & Interpreting...',
      descriptiveStats: 'Descriptive Statistics',
      correlations: 'Correlations',
      anomalies: 'Anomalies',
      comparisons: 'Comparisons & Grouping',
      forecast: 'Forecasting',
      aiFindings: 'AI Evidence-Based Findings',
      financialIndicators: 'Business & Financial Indicators',
      limitations: 'Analytical Limitations',
      versionPrefix: 'Version v',
      outdatedTag: 'Outdated',
      noAnalysisTitle: 'No analysis run yet for this dataset',
      noAnalysisDesc: 'Click "Run Full Analysis" to execute deterministic descriptive statistics, correlations, anomalies, forecasting checks, and AI interpretation.',
      translatingInsights: 'Translating analytical insights to match your selected language...',
      aiNotePrefix: 'Deterministic calculations completed. AI note:',
      evidenceLabel: 'Evidence',
      risksLabel: 'Risks',
      opportunitiesLabel: 'Opportunities',
      confidenceSuffix: 'confidence',
      confidenceLevels: { high: 'high', medium: 'medium', low: 'low' },
      categories: {
        verified_observation: 'Verified Observation',
        calculated_finding: 'Calculated Finding',
        ai_interpretation: 'AI Interpretation',
        hypothesis: 'Hypothesis',
      },
      totalLabel: 'Total',
      expensesLabel: 'Expenses',
      netProfitLabel: 'Net Profit',
      profitMarginLabel: 'Profit Margin',
      noNumericCols: 'No numeric columns available for statistical calculation.',
      colHeader: 'Column',
      countHeader: 'Count',
      sumHeader: 'Sum',
      meanHeader: 'Mean',
      medianHeader: 'Median',
      minHeader: 'Min',
      maxHeader: 'Max',
      stdDevHeader: 'Std Dev',
      quartilesHeader: 'Q25 / Q75',
      requiresTwoNumeric: 'Requires at least 2 numeric columns with variance.',
      strengths: { strong: 'strong', moderate: 'moderate', weak: 'weak' },
      directions: { positive: 'positive', negative: 'negative', none: 'none' },
      noAnomalies: 'No statistical outliers detected via IQR/Z-score thresholds.',
      rowLabel: 'Row',
      expectedLabel: 'exp',
      forecastNotGenerated: 'Forecast Not Generated',
      forecastRequiresDate: 'Forecasting requires a valid date/time column paired with a numeric metric across multiple periods.',
      forecastMinPeriods: 'Only {n} distinct historical period(s) available; at least 6 ordered historical periods are required for a trend forecast.',
      forecastZeroVariance: 'Target metric has zero variance across historical periods; trend projection is uninformative.',
      methodLabel: 'Method',
      methodOlsName: 'Ordinary Least Squares Linear Trend with 95% Prediction Intervals',
      slopeLabel: 'Slope',
      perPeriodLabel: '/period',
      actualSeries: 'Actual',
      forecastSeries: 'Forecast',
      seasonalityShort: 'Insufficient periods (< 8) to isolate recurring seasonal cycles.',
      seasonalityOscillating: 'Oscillating period-to-period direction detected; monitor cyclical seasonality when interpreting linear trend.',
      seasonalityMonotonic: 'Predominantly monotonic or persistent directional movement observed across historical periods.',
    },
    chat: {
      title: 'AI Data Chat',
      subtitle: 'Ask natural-language questions. Numerical queries execute directly on the deterministic analytical engine.',
      placeholder: 'Ask about findings, anomalies, comparisons, averages, or request a chart...',
      send: 'Send',
      newConversation: 'New Conversation',
      suggestedQuestions: 'Suggested Questions',
      verifiedCalculations: 'Verified Engine Calculations',
      addSuggestedChart: 'Save Chart to Visualizations',
    },
    visualizations: {
      title: 'Interactive Visualizations',
      subtitle: 'Choose any columns or rows freely on X and Y axes from "{name}".',
      createChart: 'Create Visualization',
      chartTitle: 'Chart Title',
      chartType: 'Chart Type',
      xAxis: 'X-Axis / Category',
      yAxis: 'Y-Axis / Value',
      aggregation: 'Aggregation',
      includeInReport: 'Include in Reports',
      emptyTitle: 'No visualizations saved yet',
      orientationLabel: 'Data Orientation',
      columnsMode: 'Columns on Axes',
      rowsMode: 'Rows vs Columns (Transpose)',
      swapAxes: 'Swap X ↔ Y',
      rowIndexOption: '(Every Row #1, #2...)',
      recordCountOption: '(Record Count)',
      extraYSeries: 'Additional Y-Axis Columns (Multi-Series)',
      rowLabelCol: 'Row Label Column',
      xColumnsSelect: 'X-Axis Columns (pick any columns)',
      yRowsSelect: 'Y-Axis Rows (pick any rows)',
      filterRowsOptional: 'Filter Specific Rows (optional)',
      selectAll: 'Select All',
      clearAll: 'Clear',
      filterColumnLabel: 'Filter Column',
      filterValueLabel: 'Filter Value',
      savedChartsTitle: 'Saved Visualizations',
      livePreview: 'Live Preview',
      rowsSuffix: 'rows',
      colsSuffix: 'cols',
    },
    decisions: {
      title: 'Decision Intelligence',
      subtitle: 'Review evidence-backed recommendations. You retain full authority to approve, modify, or reject every action.',
      suggestedTab: 'Suggested Actions',
      decidedTab: 'Reviewed Actions',
      auditLogTab: 'Decision Audit Trail',
      approve: 'Approve',
      reject: 'Reject',
      edit: 'Edit',
      alternatives: 'Generate Alternatives',
      notes: 'Decision Notes',
      priority: 'Priority',
      evidence: 'Supporting Evidence',
      statusLabel: 'Status',
      supportingFindingLabel: 'Supporting Finding',
      benefitLabel: 'Benefit',
      riskLabel: 'Risk',
      assumptionsLabel: 'Assumptions',
      nextStepsLabel: 'Next Steps',
      notesPlaceholder: 'Add personal decision notes...',
      saveModification: 'Save Modification',
      noDecisionsYet: 'No decisions recorded yet.',
      noPendingTitle: 'No pending recommendations',
      noReviewedTitle: 'No reviewed recommendations yet',
      emptyDesc: 'Click "Run Full Analysis" above or below to calculate metrics and generate evidence-backed recommendations directly here.',
      priorities: { high: 'high', medium: 'medium', low: 'low' },
      statuses: { suggested: 'suggested', approved: 'approved', rejected: 'rejected', modified: 'modified' },
    },
    reports: {
      title: 'Audience-Based Reports & Editor',
      generatorTab: 'Generate Reports',
      editorTab: 'Report Editor',
      selectAudiences: 'Select Target Audiences (choose one or multiple)',
      customAudience: 'Custom Audience Description (Optional)',
      reportLanguage: 'Report Language (Independent of UI Language)',
      reportTitle: 'Report Title',
      reportingPeriod: 'Reporting Period',
      detailLevel: 'Detail Level',
      customInstructions: 'Custom Instructions',
      generateReports: 'Generate Audience Reports',
      generating: 'Generating Tailored Reports...',
      addSection: 'Add Section',
      saveChanges: 'Save Report Changes',
      savedReports: 'Saved Reports',
      autoPresetToggle: 'Auto-configure sections & depth for managerial level',
      autoPresetHint: 'Recommended for beginners: selects the best sections & depth automatically when you click a role, and you can freely add or remove anything.',
      resetPreset: 'Apply Role Preset',
      sectionsToInclude: 'Sections to Include',
      customSectionsTitle: 'Add Custom Sections of Your Own',
      customSectionsHelp: 'Want extra topics in the generated report? Add your own headings & notes here so AI builds them directly into your report.',
      customSectionHeadingPlaceholder: 'Section title (e.g., Q4 Branch Expansion Assessment)',
      customSectionFocusPlaceholder: 'Optional notes/questions to cover in this section...',
      addCustomSection: 'Add Custom Section',
      coverPageToggle: 'Include Optional Cover Page',
      coverPageOptionalHint: 'Add a personalized first cover page with your name, role, organization, recipient, and date.',
      coverPageTitle: 'Cover Page Title (optional override)',
      coverPageSubtitle: 'Cover Subtitle',
      coverAuthorName: 'Prepared By (Name)',
      coverAuthorRole: 'Author Role / Title',
      coverOrganization: 'Organization / Company',
      coverPreparedFor: 'Prepared For',
      coverDateText: 'Date',
      coverNotes: 'Cover Notes / Confidentiality Line',
      savedChartsCurrentDatasetOnly: 'Saved Charts from Visualizations',
      noSavedChartsForDataset: 'No saved charts for this dataset yet. Save charts in Visualizations first if you want to include them.',
      savedChartsManualSelectHint: 'Only charts you manually select here are included—never auto-added.',
    },
    settings: {
      title: 'Account & Application Settings',
      accountInfo: 'Account Information',
      interfaceLanguage: 'Interface Language',
      defaultReportLanguage: 'Default Report Language',
      themePreference: 'Theme Preference',
      securityPrivacy: 'Security & Data Privacy',
      privacySummary: 'Your datasets, analyses, conversations, decisions, and reports are isolated under your verified Google UID with private Firestore and Cloud Storage rules.',
      sessionManagement: 'Session Management',
    },
  },
  ar: {
    brandName: 'INSIGHT BRIDGE',
    tagline: 'من البيانات الخام إلى رؤى عميقة وقرارات أفضل.',
    nav: {
      dashboard: 'لوحة التحكم',
      projects: 'مشاريعي',
      workspace: 'مساحة البيانات',
      chat: 'محادثة البيانات الذكية',
      analyses: 'التحليلات',
      visualizations: 'الرسوم البيانية',
      decisions: 'ذكاء القرارات',
      reports: 'التقارير',
      settings: 'الإعدادات',
    },
    auth: {
      signInTitle: 'تسجيل الدخول إلى INSIGHT BRIDGE',
      signInSubtitle: 'منصة شاملة لتحليل البيانات وإعداد التقارير وذكاء القرارات المدعومة بالذكاء الاصطناعي في مساحة عمل خاصة.',
      signInButton: 'المتابعة باستخدام Google',
      signOut: 'تسجيل الخروج',
      signingIn: 'جارٍ تسجيل الدخول...',
      privateWorkspaceNotice: 'تظل مساحة عملك خاصة بالكامل بحساب Google الموثق الخاص بك.',
    },
    common: {
      loading: 'جارٍ التحميل...',
      save: 'حفظ',
      cancel: 'إلغاء',
      delete: 'حذف',
      confirmDelete: 'تأكيد الحذف',
      create: 'إنشاء',
      rename: 'إعادة تسمية',
      open: 'فتح',
      search: 'بحث...',
      filter: 'تصفية',
      sort: 'ترتيب',
      exportPdf: 'تصدير PDF',
      exportExcel: 'تصدير Excel (.xlsx)',
      exportPptx: 'تصدير عرض تقديمي (.pptx)',
      retry: 'إعادة المحاولة',
      refresh: 'تحديث',
      noProjectSelected: 'لم يتم تحديد مشروع',
      noDatasetSelected: 'لا توجد مجموعة بيانات نشطة',
      selectProjectPrompt: 'اختر مشروعاً أو أنشئ مشروعاً جديداً في "مشاريعي" للبدء.',
      uploadDatasetPrompt: 'قم برفع ملف Excel أو CSV أو PDF أو لصق البيانات الجدولية في مساحة البيانات.',
      outdatedWarning: 'تم تحديث مجموعة البيانات بعد إنشاء هذا العنصر. يُنصح بإعادة تشغيل التحليل أو تحديث التقرير.',
      rows: 'الصفوف',
      columns: 'الأعمدة',
      completeness: 'الاكتمال',
      issues: 'مشكلات الجودة',
      lightTheme: 'فاتح',
      darkTheme: 'داكن',
      language: 'اللغة',
      notifications: 'الإشعارات',
      noNotifications: 'جميع التحليلات والتقارير محدثة.',
      bgWorkingUpload: 'جارٍ رفع ومعالجة الملف...',
      bgWorkingClean: 'جارٍ اقتراح إصلاحات التنظيف...',
      bgWorkingAnalysis: 'جارٍ تشغيل التحليل الشامل...',
      bgWorkingDecisions: 'جارٍ توليد بدائل القرارات...',
      bgWorkingReport: 'جارٍ توليد التقارير...',
    },
    projects: {
      title: 'مشاريعي',
      subtitle: 'إدارة مساحات العمل التحليلية الخاصة ومجموعات البيانات والتحليلات والتقارير.',
      newProject: 'مشروع جديد',
      newProjectSubtitle: 'أنشئ مساحة عمل مستقلة لرفع ملف جديد وتحليله بشكل منفصل عن المشاريع السابقة.',
      existingProjects: 'أو اختر مشروعاً سابقاً لمواصلة التعديل عليه',
      projectName: 'اسم المشروع',
      description: 'الوصف',
      recentActivity: 'النشاط الأخير',
      emptyTitle: 'لا توجد مشاريع بعد',
      emptyDesc: 'أنشئ مشروعك التحليلي الأول لرفع البيانات وإنشاء تقارير مخصصة لكل جمهور.',
      datasetsCount: 'مجموعات البيانات',
      analysesCount: 'التحليلات',
    },
    workspace: {
      title: 'مساحة البيانات',
      uploadFile: 'رفع ملف',
      pasteData: 'نسخ ولصق البيانات',
      dragDrop: 'اسحب وأفلت ملفات Excel أو CSV أو PDF أو Word (.docx) أو الصور العادية (PNG/JPG/WEBP) أو النصوص أو JSON هنا — جداول أو بيانات عادية.',
      supportedFormats: 'الحد الأقصى 50 ميجابايت · يقرأ الصور العادية والنصوص والملفات غير الجدولية ويحولها تلقائياً إلى جداول قابلة للتحليل',
      sheetSelect: 'ورقة العمل',
      importDestination: 'أين تريد حفظ هذا الملف؟',
      addToCurrentProject: 'إضافة / تعديل داخل المشروع الحالي',
      createNewProjectForFile: 'إنشاء مشروع جديد لهذا الملف',
      newProjectNameLabel: 'اسم المشروع الجديد',
      profileTab: 'ملف البيانات',
      qualityTab: 'مراجعة الجودة',
      editorTab: 'محرر الجداول',
      versionsTab: 'سجل الإصدارات',
      runAiCleaning: 'اقتراح إصلاحات تنظيف بالذكاء الاصطناعي',
      saveWorkingVersion: 'حفظ كنسخة عمل',
      saveCleanedVersion: 'حفظ كبيانات منظفة',
      undo: 'تراجع',
      redo: 'إعادة',
      addRow: 'إضافة صف',
      addColumn: 'إضافة عمود',
      removeDuplicates: 'إزالة التكرارات',
      fillMissing: 'ملء القيم المفقودة',
      accept: 'قبول',
      reject: 'رفض',
      acceptSelected: 'قبول المحدد',
      rejectSelected: 'رفض المحدد',
      aiOcrExtract: 'استخراج النصوص عبر OCR الذكي',
      autoStructuredBadge: 'تم تحويل هذا الملف تلقائياً من بيانات عادية إلى جدول منظم قابل للتحليل والرسم البياني.',
      aiStructureBtn: 'هيكلة ذكية بالذكاء الاصطناعي',
      aiStructureHintPlaceholder: 'توجيه اختياري (مثال: استخرج التاريخ والعميل والفئة والمبلغ)',
      parseAnyDataBtn: 'قراءة وهيكلة البيانات تلقائياً',
      pasteAnyPlaceholder: 'الصق أي جدول أو JSON أو فواتير أو ملاحظات أو نص عادي غير منظم وسيقوم النظام بتحويله تلقائياً...',
    },
    analyses: {
      title: 'التحليلات الإحصائية والذكية',
      runAnalysis: 'تشغيل التحليل الشامل',
      running: 'جارٍ الحساب والتفسير...',
      descriptiveStats: 'الإحصاءات الوصفية',
      correlations: 'الارتباطات',
      anomalies: 'القيم الشاذة',
      comparisons: 'المقارنات والتجميع',
      forecast: 'التنبؤ الزمني',
      aiFindings: 'النتائج المدعومة بالأدلة',
      financialIndicators: 'المؤشرات المالية والتجارية',
      limitations: 'قيود التحليل',
      versionPrefix: 'الإصدار v',
      outdatedTag: 'قديم',
      noAnalysisTitle: 'لم يتم تشغيل أي تحليل لهذه البيانات بعد',
      noAnalysisDesc: 'اضغط على "تشغيل التحليل الشامل" لحساب الإحصاءات الوصفية والارتباطات والقيم الشاذة والتنبؤ وتفسير الذكاء الاصطناعي.',
      translatingInsights: 'جارٍ ترجمة نتائج التحليل إلى اللغة المختارة...',
      aiNotePrefix: 'تم إكمال الحسابات الإحصائية. ملاحظة الذكاء الاصطناعي:',
      evidenceLabel: 'الدليل',
      risksLabel: 'المخاطر',
      opportunitiesLabel: 'الفرص',
      confidenceSuffix: 'ثقة',
      confidenceLevels: { high: 'عالية', medium: 'متوسطة', low: 'منخفضة' },
      categories: {
        verified_observation: 'ملاحظة موثقة',
        calculated_finding: 'نتيجة محسوبة',
        ai_interpretation: 'تفسير ذكي',
        hypothesis: 'فرضية',
      },
      totalLabel: 'الإجمالي',
      expensesLabel: 'المصروفات',
      netProfitLabel: 'صافي الربح',
      profitMarginLabel: 'هامش الربح',
      noNumericCols: 'لا توجد أعمدة رقمية متاحة لإجراء الحسابات الإحصائية.',
      colHeader: 'العمود',
      countHeader: 'العدد',
      sumHeader: 'المجموع',
      meanHeader: 'المتوسط',
      medianHeader: 'الوسيط',
      minHeader: 'الأدنى',
      maxHeader: 'الأعلى',
      stdDevHeader: 'الانحراف المعياري',
      quartilesHeader: 'الربيع الأول / الثالث',
      requiresTwoNumeric: 'يتطلب وجود عمودين رقميين على الأقل بتباين فعلي.',
      strengths: { strong: 'قوي', moderate: 'متوسط', weak: 'ضعيف' },
      directions: { positive: 'طردي (إيجابي)', negative: 'عكسي (سلبي)', none: 'محايد' },
      noAnomalies: 'لم يتم اكتشاف قيم شاذة إحصائياً وفق عتبات IQR و Z-score.',
      rowLabel: 'صف',
      expectedLabel: 'المتوقع',
      forecastNotGenerated: 'لم يتم توليد التنبؤ الزمني',
      forecastRequiresDate: 'يتطلب التنبؤ وجود عمود تاريخ/وقت صالح مقترن بمقياس رقمي عبر فترات متعددة.',
      forecastMinPeriods: 'يتوفر {n} فترة تاريخية فقط؛ يلزم توفر 6 فترات تاريخية مرتبة على الأقل لبناء تنبؤ موثوق.',
      forecastZeroVariance: 'المقياس المستهدف ثابت بدون تباين عبر الفترات؛ لذا لا يفيد التنبؤ بالاتجاه.',
      methodLabel: 'المنهجية',
      methodOlsName: 'الانحدار الخطي الاعتيادي (OLS) مع مجالات تنبؤ بنسبة ثقة 95%',
      slopeLabel: 'الميل',
      perPeriodLabel: '/فترة',
      actualSeries: 'الفعلي',
      forecastSeries: 'المتوقع',
      seasonalityShort: 'الفترات غير كافية (أقل من 8) لعزل الدورات الموسمية المتكررة.',
      seasonalityOscillating: 'لوحظ تذبذب بين الفترات؛ يُنصح بمراعاة الموسمية عند قراءة الاتجاه الخطي.',
      seasonalityMonotonic: 'لوحظ اتجاه تصاعدي أو تنازلي مستقر غالباً عبر الفترات التاريخية.',
    },
    chat: {
      title: 'محادثة البيانات الذكية',
      subtitle: 'اطرح أسئلة بلغة طبيعية. يتم تنفيذ الحسابات الرقمية مباشرة عبر المحرك الإحصائي الحتمي.',
      placeholder: 'اسأل عن النتائج، الشذوذ، المقارنات، المتوسطات، أو اطلب رسماً بيانياً...',
      send: 'إرسال',
      newConversation: 'محادثة جديدة',
      suggestedQuestions: 'أسئلة مقترحة',
      verifiedCalculations: 'حسابات موثقة من المحرك',
      addSuggestedChart: 'حفظ الرسم في المرئيات',
    },
    visualizations: {
      title: 'الرسوم البيانية التفاعلية',
      subtitle: 'اختر أي أعمدة أو صفوف بحرية على المحور الأفقي (X) والرأسي (Y) من ملف "{name}".',
      createChart: 'إنشاء رسم بياني',
      chartTitle: 'عنوان الرسم',
      chartType: 'نوع الرسم',
      xAxis: 'المحور الأفقي (X)',
      yAxis: 'المحور الرأسي (Y)',
      aggregation: 'التجميع',
      includeInReport: 'تضمين في التقارير',
      emptyTitle: 'لا توجد رسوم بيانية محفوظة بعد',
      orientationLabel: 'اتجاه البيانات على المحاور',
      columnsMode: 'الأعمدة على المحاور',
      rowsMode: 'صفوف مقابل أعمدة (عكس الجدول)',
      swapAxes: 'تبديل المحورين X ↔ Y',
      rowIndexOption: '(كل صف بالترتيب #1، #2...)',
      recordCountOption: '(عدد السجلات)',
      extraYSeries: 'أعمدة إضافية للمقارنة على المحور الرأسي (Y)',
      rowLabelCol: 'عمود تسمية الصفوف',
      xColumnsSelect: 'أعمدة المحور الأفقي X (اختر أي أعمدة)',
      yRowsSelect: 'صفوف المحور الرأسي Y (اختر أي صفوف)',
      filterRowsOptional: 'تحديد صفوف معينة (اختياري)',
      selectAll: 'تحديد الكل',
      clearAll: 'مسح',
      filterColumnLabel: 'تصفية حسب عمود',
      filterValueLabel: 'قيمة التصفية',
      savedChartsTitle: 'الرسوم البيانية المحفوظة',
      livePreview: 'معاينة فورية',
      rowsSuffix: 'صف',
      colsSuffix: 'عمود',
    },
    decisions: {
      title: 'ذكاء القرارات',
      subtitle: 'راجع التوصيات المستندة إلى الأدلة. تحتفظ بالسيطرة الكاملة لاعتماد أو تعديل أو رفض أي إجراء.',
      suggestedTab: 'الإجراءات المقترحة',
      decidedTab: 'الإجراءات المراجعة',
      auditLogTab: 'سجل القرارات',
      approve: 'اعتماد',
      reject: 'رفض',
      edit: 'تعديل',
      alternatives: 'توليد بدائل',
      notes: 'ملاحظات القرار',
      priority: 'الأولوية',
      evidence: 'الدليل الداعم',
      statusLabel: 'الحالة',
      supportingFindingLabel: 'النتيجة الداعمة',
      benefitLabel: 'الفائدة المتوقعة',
      riskLabel: 'المخاطر المحتملة',
      assumptionsLabel: 'الافتراضات',
      nextStepsLabel: 'الخطوات التالية',
      notesPlaceholder: 'أضف ملاحظاتك الشخصية حول القرار...',
      saveModification: 'حفظ التعديل',
      noDecisionsYet: 'لم يتم تسجيل أي قرارات بعد.',
      noPendingTitle: 'لا توجد توصيات معلقة',
      noReviewedTitle: 'لا توجد توصيات مراجعة بعد',
      emptyDesc: 'اضغط على "تشغيل التحليل الشامل" هنا مباشرةً لحساب المؤشرات وتوليد توصيات مدعومة بالأدلة لمراجعتها.',
      priorities: { high: 'عالية', medium: 'متوسطة', low: 'منخفضة' },
      statuses: { suggested: 'مقترح', approved: 'معتمد', rejected: 'مرفوض', modified: 'معدّل' },
    },
    reports: {
      title: 'التقارير المخصصة للجمهور والمحرر',
      generatorTab: 'توليد التقارير',
      editorTab: 'محرر التقرير',
      selectAudiences: 'اختر الفئات المستهدفة (واحدة أو متعددة)',
      customAudience: 'وصف جمهور مخصص (اختياري)',
      reportLanguage: 'لغة التقرير (مستقلة عن لغة الواجهة)',
      reportTitle: 'عنوان التقرير',
      reportingPeriod: 'فترة التقرير',
      detailLevel: 'مستوى التفصيل',
      customInstructions: 'تعليمات مخصصة',
      generateReports: 'توليد التقارير المخصصة',
      generating: 'جارٍ توليد التقارير...',
      addSection: 'إضافة قسم',
      saveChanges: 'حفظ تعديلات التقرير',
      savedReports: 'التقارير المحفوظة',
      autoPresetToggle: 'ضبط الأقسام ومستوى التفصيل تلقائياً حسب المستوى الإداري',
      autoPresetHint: 'مفيد للمستخدمين الجدد: عند اختيار الدور (مثل الإدارة العليا) يتم تحديد الأقسام الأنسب تلقائياً، ويمكنك التعديل أو الإضافة بحرية.',
      resetPreset: 'تطبيق إعداد الدور الموصى به',
      sectionsToInclude: 'الأقسام المضمنة في التقرير',
      customSectionsTitle: 'إضافة أقسام مخصصة من عندك',
      customSectionsHelp: 'هل تريد إظهار مواضيع إضافية في التقرير؟ أضف عناوينك وملاحظاتك هنا وسيتم تضمينها وبناؤها داخل التقرير النهائي.',
      customSectionHeadingPlaceholder: 'عنوان القسم (مثال: تقييم خطة التوسع للربع القادم)',
      customSectionFocusPlaceholder: 'ملاحظات أو نقاط محددة تريد تغطيتها في هذا القسم (اختياري)...',
      addCustomSection: 'إضافة القسم للتقرير',
      coverPageToggle: 'إضافة صفحة غلاف اختيارية (Cover Page)',
      coverPageOptionalHint: 'خيار إضافي لتخصيص الصفحة الأولى باسمك ومسمى وظيفتك والجهة المستلمة والتاريخ.',
      coverPageTitle: 'عنوان صفحة الغلاف (اختياري)',
      coverPageSubtitle: 'عنوان فرعي للغلاف',
      coverAuthorName: 'إعداد (الاسم)',
      coverAuthorRole: 'المسمى الوظيفي / الصفة',
      coverOrganization: 'المؤسسة / الشركة',
      coverPreparedFor: 'مقدم إلى',
      coverDateText: 'التاريخ',
      coverNotes: 'ملاحظات الغلاف / سطر السرية',
      savedChartsCurrentDatasetOnly: 'الرسوم البيانية المحفوظة لهذا الملف',
      noSavedChartsForDataset: 'لا توجد رسوم محفوظة لهذا الملف بعد. أنشئ واحفظ الرسوم من قسم "الرسوم البيانية" أولاً لتظهر هنا.',
      savedChartsManualSelectHint: 'تظهر هنا الرسوم المحفوظة لهذا الملف فقط — ولا يتم تحديد أي رسم تلقائياً إلا باختيارك.',
    },
    settings: {
      title: 'إعدادات الحساب والتطبيق',
      accountInfo: 'معلومات الحساب',
      interfaceLanguage: 'لغة الواجهة',
      defaultReportLanguage: 'لغة التقارير الافتراضية',
      themePreference: 'تفضيل المظهر',
      securityPrivacy: 'الأمان وخصوصية البيانات',
      privacySummary: 'يتم عزل بياناتك وتحليلاتك ومحادثاتك وقراراتك وتقاريرك بالكامل تحت معرف Google الموثق الخاص بك.',
      sessionManagement: 'إدارة الجلسة',
    },
  },
  hi: {
    brandName: 'INSIGHT BRIDGE',
    tagline: 'कच्चे डेटा से सार्थक अंतर्दृष्टि और बेहतर निर्णय तक।',
    nav: {
      dashboard: 'डैशबोर्ड',
      projects: 'मेरे प्रोजेक्ट्स',
      workspace: 'डेटा कार्यक्षेत्र',
      chat: 'AI डेटा चैट',
      analyses: 'विश्लेषण',
      visualizations: 'विज़ुअलाइज़ेशन',
      decisions: 'निर्णय बुद्धिमत्ता',
      reports: 'रिपोर्ट्स',
      settings: 'सेटिंग्स',
    },
    auth: {
      signInTitle: 'INSIGHT BRIDGE में साइन इन करें',
      signInSubtitle: 'एक निजी कार्यक्षेत्र में AI-संचालित डेटा विश्लेषण, रिपोर्टिंग और निर्णय बुद्धिमत्ता प्लेटफ़ॉर्म।',
      signInButton: 'Google से जारी रखें',
      signOut: 'साइन आउट',
      signingIn: 'साइन इन हो रहा है...',
      privateWorkspaceNotice: 'प्रत्येक कार्यक्षेत्र आपके सत्यापित Google खाते के लिए पूरी तरह निजी रहता है।',
    },
    common: {
      loading: 'लोड हो रहा है...',
      save: 'सहेजें',
      cancel: 'रद्द करें',
      delete: 'हटाएं',
      confirmDelete: 'हटाने की पुष्टि करें',
      create: 'बनाएं',
      rename: 'नाम बदलें',
      open: 'खोलें',
      search: 'खोजें...',
      filter: 'फ़िल्टर',
      sort: 'क्रमबद्ध करें',
      exportPdf: 'PDF निर्यात करें',
      exportExcel: 'Excel (.xlsx) निर्यात करें',
      exportPptx: 'प्रेज़ेंटेशन (.pptx) निर्यात करें',
      retry: 'पुनः प्रयास करें',
      refresh: 'रीफ़्रेश करें',
      noProjectSelected: 'कोई प्रोजेक्ट चयनित नहीं',
      noDatasetSelected: 'कोई सक्रिय डेटासेट नहीं',
      selectProjectPrompt: 'शुरू करने के लिए "मेरे प्रोजेक्ट्स" में कोई प्रोजेक्ट चुनें या नया बनाएं।',
      uploadDatasetPrompt: 'डेटा कार्यक्षेत्र में Excel, CSV, या PDF फ़ाइल अपलोड करें या डेटा पेस्ट करें।',
      outdatedWarning: 'इसके बनने के बाद डेटासेट अपडेट हुआ है। विश्लेषण पुनः चलाएं या रिपोर्ट अपडेट करें।',
      rows: 'पंक्तियाँ',
      columns: 'स्तंभ',
      completeness: 'पूर्णता',
      issues: 'गुणवत्ता समस्याएँ',
      lightTheme: 'लाइट',
      darkTheme: 'डार्क',
      language: 'भाषा',
      notifications: 'सूचनाएं',
      noNotifications: 'सभी विश्लेषण और रिपोर्ट्स अद्यतित हैं।',
      bgWorkingUpload: 'फ़ाइल आयात और व्यवस्थित हो रही है...',
      bgWorkingClean: 'AI डेटा सुधार सुझाव तैयार हो रहे हैं...',
      bgWorkingAnalysis: 'पृष्ठभूमि में पूर्ण विश्लेषण चल रहा है...',
      bgWorkingDecisions: 'निर्णय विकल्प तैयार हो रहे हैं...',
      bgWorkingReport: 'पृष्ठभूमि में रिपोर्ट्स तैयार हो रही हैं...',
    },
    projects: {
      title: 'मेरे प्रोजेक्ट्स',
      subtitle: 'अपने निजी विश्लेषणात्मक कार्यक्षेत्र, डेटासेट, विश्लेषण और रिपोर्ट्स प्रबंधित करें।',
      newProject: 'नया प्रोजेक्ट',
      newProjectSubtitle: 'नई फ़ाइल अपलोड करने और उसका स्वतंत्र रूप से विश्लेषण करने के लिए एक अलग कार्यक्षेत्र बनाएं।',
      existingProjects: 'या संपादन जारी रखने के लिए कोई मौजूदा प्रोजेक्ट खोलें',
      projectName: 'प्रोजेक्ट का नाम',
      description: 'विवरण',
      recentActivity: 'हाल की गतिविधि',
      emptyTitle: 'अभी तक कोई प्रोजेक्ट नहीं',
      emptyDesc: 'डेटासेट अपलोड करने और विभिन्न दर्शकों के लिए रिपोर्ट बनाने हेतु अपना पहला प्रोजेक्ट बनाएं।',
      datasetsCount: 'डेटासेट',
      analysesCount: 'विश्लेषण',
    },
    workspace: {
      title: 'डेटा कार्यक्षेत्र',
      uploadFile: 'फ़ाइल अपलोड करें',
      pasteData: 'डेटा कॉपी और पेस्ट करें',
      dragDrop: 'यहाँ Excel, CSV, PDF, Word (.docx), छवियाँ (PNG/JPG/WEBP), टेक्स्ट/नोट्स, JSON या XML फ़ाइलें खींचें और छोड़ें।',
      supportedFormats: 'अधिकतम 50 MB · सामान्य छवियों, नोट्स व दस्तावेज़ों को स्वतः विश्लेषणीय तालिका में बदलता है',
      sheetSelect: 'वर्कशीट',
      importDestination: 'यह डेटासेट कहाँ सहेजा जाना चाहिए?',
      addToCurrentProject: 'वर्तमान प्रोजेक्ट में जोड़ें',
      createNewProjectForFile: 'इस फ़ाइल के लिए नया प्रोजेक्ट बनाएं',
      newProjectNameLabel: 'नए प्रोजेक्ट का नाम',
      profileTab: 'डेटा प्रोफ़ाइल',
      qualityTab: 'गुणवत्ता समीक्षा',
      editorTab: 'स्प्रेडशीट संपादक',
      versionsTab: 'संस्करण इतिहास',
      runAiCleaning: 'AI डेटा सुधार सुझाएं',
      saveWorkingVersion: 'वर्किंग संस्करण सहेजें',
      saveCleanedVersion: 'क्लीन डेटासेट के रूप में सहेजें',
      undo: 'पूर्ववत करें',
      redo: 'फिर से करें',
      addRow: 'पंक्ति जोड़ें',
      addColumn: 'स्तंभ जोड़ें',
      removeDuplicates: 'डुप्लिकेट हटाएं',
      fillMissing: 'रिक्त मान भरें',
      accept: 'स्वीकार करें',
      reject: 'अस्वीकार करें',
      acceptSelected: 'चयनित स्वीकार करें',
      rejectSelected: 'चयनित अस्वीकार करें',
      aiOcrExtract: 'AI OCR निष्कर्षण चलाएं',
      autoStructuredBadge: 'असंगठित सामग्री से स्वतः विश्लेषणीय तालिका में रूपांतरित।',
      aiStructureBtn: 'AI से तालिका बनाएं',
      aiStructureHintPlaceholder: 'वैकल्पिक निर्देश (जैसे: तिथि, श्रेणी और राशि निकालें)',
      parseAnyDataBtn: 'डेटा पढ़ें और स्वतः व्यवस्थित करें',
      pasteAnyPlaceholder: 'तालिका, JSON, नोट्स, लॉग या कोई भी सामान्य टेक्स्ट पेस्ट करें—सिस्टम स्वतः इसे तालिका में बदल देगा...',
    },
    analyses: {
      title: 'सांख्यिकीय और AI विश्लेषण',
      runAnalysis: 'पूर्ण विश्लेषण चलाएं',
      running: 'गणना और व्याख्या हो रही है...',
      descriptiveStats: 'वर्णनात्मक सांख्यिकी',
      correlations: 'सहसंबंध',
      anomalies: 'विसंगतियाँ',
      comparisons: 'तुलना और समूहीकरण',
      forecast: 'पूर्वानुमान',
      aiFindings: 'साक्ष्य-आधारित AI निष्कर्ष',
      financialIndicators: 'व्यावसायिक और वित्तीय संकेतक',
      limitations: 'विश्लेषण सीमाएँ',
      versionPrefix: 'संस्करण v',
      outdatedTag: 'पुराना',
      noAnalysisTitle: 'इस डेटासेट के लिए अभी तक कोई विश्लेषण नहीं चलाया गया',
      noAnalysisDesc: 'सांख्यिकी, सहसंबंध, विसंगतियाँ, पूर्वानुमान और AI व्याख्या चलाने के लिए "पूर्ण विश्लेषण चलाएं" पर क्लिक करें।',
      translatingInsights: 'आपकी चुनी हुई भाषा में विश्लेषण का अनुवाद हो रहा है...',
      aiNotePrefix: 'सांख्यिकीय गणना पूर्ण हुई। AI नोट:',
      evidenceLabel: 'साक्ष्य',
      risksLabel: 'जोखिम',
      opportunitiesLabel: 'अवसर',
      confidenceSuffix: 'विश्वास',
      confidenceLevels: { high: 'उच्च', medium: 'मध्यम', low: 'कम' },
      categories: {
        verified_observation: 'सत्यापित अवलोकन',
        calculated_finding: 'गणना किया गया निष्कर्ष',
        ai_interpretation: 'AI व्याख्या',
        hypothesis: 'परिकल्पना',
      },
      totalLabel: 'कुल',
      expensesLabel: 'व्यय',
      netProfitLabel: 'शुद्ध लाभ',
      profitMarginLabel: 'लाभ मार्जिन',
      noNumericCols: 'सांख्यिकीय गणना के लिए कोई संख्यात्मक स्तंभ उपलब्ध नहीं है।',
      colHeader: 'स्तंभ',
      countHeader: 'संख्या',
      sumHeader: 'योग',
      meanHeader: 'माध्य',
      medianHeader: 'माध्यिका',
      minHeader: 'न्यूनतम',
      maxHeader: 'अधिकतम',
      stdDevHeader: 'मानक विचलन',
      quartilesHeader: 'Q25 / Q75',
      requiresTwoNumeric: 'विचलन वाले कम से कम 2 संख्यात्मक स्तंभ आवश्यक हैं।',
      strengths: { strong: 'मजबूत', moderate: 'मध्यम', weak: 'कमजोर' },
      directions: { positive: 'सकारात्मक', negative: 'नकारात्मक', none: 'तटस्थ' },
      noAnomalies: 'IQR/Z-स्कोर सीमा के आधार पर कोई विसंगति नहीं मिली।',
      rowLabel: 'पंक्ति',
      expectedLabel: 'अपेक्षित',
      forecastNotGenerated: 'पूर्वानुमान तैयार नहीं हुआ',
      forecastRequiresDate: 'पूर्वानुमान के लिए कई अवधियों में एक मान्य दिनांक/समय स्तंभ और संख्यात्मक मान आवश्यक है।',
      forecastMinPeriods: 'केवल {n} ऐतिहासिक अवधि उपलब्ध हैं; पूर्वानुमान के लिए कम से कम 6 क्रमबद्ध अवधियाँ आवश्यक हैं।',
      forecastZeroVariance: 'लक्ष्य मीट्रिक में कोई परिवर्तनशीलता नहीं है; ट्रेंड पूर्वानुमान उपयोगी नहीं है।',
      methodLabel: 'विधि',
      methodOlsName: '95% पूर्वानुमान अंतराल के साथ OLS रैखिक ट्रेंड',
      slopeLabel: 'ढलान',
      perPeriodLabel: '/अवधि',
      actualSeries: 'वास्तविक',
      forecastSeries: 'पूर्वानुमान',
      seasonalityShort: 'मौसमी चक्र अलग करने के लिए पर्याप्त अवधियाँ (< 8) नहीं हैं।',
      seasonalityOscillating: 'अवधियों के बीच उतार-चढ़ाव देखा गया; रैखिक ट्रेंड की व्याख्या करते समय मौसमी प्रभाव देखें।',
      seasonalityMonotonic: 'ऐतिहासिक अवधियों में मुख्य रूप से एकदिश या स्थिर प्रवृत्ति देखी गई।',
    },
    chat: {
      title: 'AI डेटा चैट',
      subtitle: 'प्राकृतिक भाषा में प्रश्न पूछें। संख्यात्मक प्रश्न सीधे सत्यापित गणना इंजन पर चलते हैं।',
      placeholder: 'निष्कर्षों, विसंगतियों, तुलनाओं, औसत के बारे में पूछें या चार्ट बनाएं...',
      send: 'भेजें',
      newConversation: 'नई बातचीत',
      suggestedQuestions: 'सुझाए गए प्रश्न',
      verifiedCalculations: 'सत्यापित इंजन गणनाएँ',
      addSuggestedChart: 'चार्ट विज़ुअलाइज़ेशन में सहेजें',
    },
    visualizations: {
      title: 'इंटरैक्टिव विज़ुअलाइज़ेशन',
      subtitle: '"{name}" से X और Y अक्ष पर कोई भी स्तंभ या पंक्ति स्वतंत्र रूप से चुनें।',
      createChart: 'चार्ट बनाएं',
      chartTitle: 'चार्ट शीर्षक',
      chartType: 'चार्ट प्रकार',
      xAxis: 'X-अक्ष / श्रेणी',
      yAxis: 'Y-अक्ष / मान',
      aggregation: 'एकत्रीकरण',
      includeInReport: 'रिपोर्ट में शामिल करें',
      emptyTitle: 'अभी कोई विज़ुअलाइज़ेशन सहेजा नहीं गया है',
      orientationLabel: 'डेटा अभिविन्यास',
      columnsMode: 'अक्ष पर स्तंभ',
      rowsMode: 'पंक्तियाँ बनाम स्तंभ (ट्रांसपोज़)',
      swapAxes: 'अक्ष बदलें X ↔ Y',
      rowIndexOption: '(प्रत्येक पंक्ति #1, #2...)',
      recordCountOption: '(रिकॉर्ड संख्या)',
      extraYSeries: 'अतिरिक्त Y-अक्ष स्तंभ (मल्टी-सीरीज़)',
      rowLabelCol: 'पंक्ति लेबल स्तंभ',
      xColumnsSelect: 'X-अक्ष स्तंभ (कोई भी स्तंभ चुनें)',
      yRowsSelect: 'Y-अक्ष पंक्तियाँ (कोई भी पंक्ति चुनें)',
      filterRowsOptional: 'विशिष्ट पंक्तियाँ चुनें (वैकल्पिक)',
      selectAll: 'सभी चुनें',
      clearAll: 'साफ़ करें',
      filterColumnLabel: 'फ़िल्टर स्तंभ',
      filterValueLabel: 'फ़िल्टर मान',
      savedChartsTitle: 'सहेजे गए चार्ट',
      livePreview: 'लाइव पूर्वावलोकन',
      rowsSuffix: 'पंक्तियाँ',
      colsSuffix: 'स्तंभ',
    },
    decisions: {
      title: 'निर्णय बुद्धिमत्ता',
      subtitle: 'साक्ष्य-समर्थित अनुशंसाओं की समीक्षा करें। प्रत्येक अनुशंसा को स्वीकृत, संपादित या अस्वीकार करने का पूर्ण नियंत्रण आपके पास है।',
      suggestedTab: 'सुझाए गए कदम',
      decidedTab: 'समीक्षित कदम',
      auditLogTab: 'निर्णय ऑडिट लॉग',
      approve: 'स्वीकृत करें',
      reject: 'अस्वीकार करें',
      edit: 'संपादित करें',
      alternatives: 'विकल्प तैयार करें',
      notes: 'निर्णय नोट्स',
      priority: 'प्राथमिकता',
      evidence: 'सहायक साक्ष्य',
      statusLabel: 'स्थिति',
      supportingFindingLabel: 'सहायक निष्कर्ष',
      benefitLabel: 'लाभ',
      riskLabel: 'जोखिम',
      assumptionsLabel: 'मान्यताएँ',
      nextStepsLabel: 'अगले कदम',
      notesPlaceholder: 'व्यक्तिगत निर्णय नोट्स जोड़ें...',
      saveModification: 'संशोधन सहेजें',
      noDecisionsYet: 'अभी तक कोई निर्णय दर्ज नहीं किया गया।',
      noPendingTitle: 'कोई लंबित अनुशंसा नहीं',
      noReviewedTitle: 'अभी तक कोई समीक्षित अनुशंसा नहीं',
      emptyDesc: 'यहीं से "पूर्ण विश्लेषण चलाएं" पर क्लिक करके आँकड़े और साक्ष्य-आधारित अनुशंसाएँ तैयार करें।',
      priorities: { high: 'उच्च', medium: 'मध्यम', low: 'कम' },
      statuses: { suggested: 'सुझाया गया', approved: 'स्वीकृत', rejected: 'अस्वीकृत', modified: 'संशोधित' },
    },
    reports: {
      title: 'दर्शक-आधारित रिपोर्ट्स और संपादक',
      generatorTab: 'रिपोर्ट तैयार करें',
      editorTab: 'रिपोर्ट संपादक',
      selectAudiences: 'लक्षित दर्शक चुनें (एक या अनेक)',
      customAudience: 'कस्टम दर्शक विवरण (वैकल्पिक)',
      reportLanguage: 'रिपोर्ट भाषा (इंटरफ़ेस भाषा से स्वतंत्र)',
      reportTitle: 'रिपोर्ट शीर्षक',
      reportingPeriod: 'रिपोर्टिंग अवधि',
      detailLevel: 'विस्तार स्तर',
      customInstructions: 'कस्टम निर्देश',
      generateReports: 'रिपोर्ट्स तैयार करें',
      generating: 'अनुकूलित रिपोर्ट्स तैयार हो रही हैं...',
      addSection: 'अनुभाग जोड़ें',
      saveChanges: 'रिपोर्ट परिवर्तन सहेजें',
      savedReports: 'सहेजी गई रिपोर्ट्स',
      autoPresetToggle: 'प्रबंधकीय स्तर के अनुसार अनुभाग व गहराई स्वतः सेट करें',
      autoPresetHint: 'नए उपयोगकर्ताओं के लिए सहायक: भूमिका चुनने पर उपयुक्त अनुभाग और विस्तार स्तर स्वतः चुन लिए जाते हैं, और आप इन्हें बदल भी सकते हैं।',
      resetPreset: 'सुझाया गया प्रीसेट लागू करें',
      sectionsToInclude: 'रिपोर्ट में शामिल अनुभाग',
      customSectionsTitle: 'अपने कस्टम अनुभाग जोड़ें',
      customSectionsHelp: 'रिपोर्ट में अतिरिक्त विषय चाहते हैं? यहाँ अपना शीर्षक और विवरण जोड़ें ताकि AI उन्हें सीधे रिपोर्ट में शामिल करे।',
      customSectionHeadingPlaceholder: 'अनुभाग शीर्षक (उदा., Q4 विस्तार मूल्यांकन)',
      customSectionFocusPlaceholder: 'इस अनुभाग के लिए वैकल्पिक निर्देश या मुख्य बिंदु...',
      addCustomSection: 'कस्टम अनुभाग जोड़ें',
      coverPageToggle: 'वैकल्पिक कवर पेज शामिल करें',
      coverPageOptionalHint: 'अपने नाम, पद, संगठन, प्राप्तकर्ता और दिनांक के साथ पहला कवर पेज जोड़ें।',
      coverPageTitle: 'कवर पेज शीर्षक (वैकल्पिक)',
      coverPageSubtitle: 'कवर उपशीर्षक',
      coverAuthorName: 'तैयारकर्ता (नाम)',
      coverAuthorRole: 'लेखक का पद / भूमिका',
      coverOrganization: 'संगठन / कंपनी',
      coverPreparedFor: 'किसके लिए तैयार',
      coverDateText: 'दिनांक',
      coverNotes: 'कवर नोट्स / गोपनीयता पंक्ति',
      savedChartsCurrentDatasetOnly: 'इस डेटासेट के सहेजे गए चार्ट',
      noSavedChartsForDataset: 'इस डेटासेट के लिए अभी कोई चार्ट सहेजा नहीं गया है। पहले विज़ुअलाइज़ेशन में चार्ट बनाएं।',
      savedChartsManualSelectHint: 'केवल आपके द्वारा यहाँ चुने गए चार्ट ही शामिल किए जाएंगे—कभी स्वतः नहीं जोड़े जाते।',
    },
    settings: {
      title: 'खाता और एप्लिकेशन सेटिंग्स',
      accountInfo: 'खाता जानकारी',
      interfaceLanguage: 'इंटरफ़ेस भाषा',
      defaultReportLanguage: 'डिफ़ॉल्ट रिपोर्ट भाषा',
      themePreference: 'थीम वरीयता',
      securityPrivacy: 'सुरक्षा और डेटा गोपनीयता',
      privacySummary: 'आपके डेटासेट, विश्लेषण, चैट, निर्णय और रिपोर्ट्स आपके सत्यापित Google UID के अंतर्गत पूरी तरह अलग और सुरक्षित हैं।',
      sessionManagement: 'सत्र प्रबंधन',
    },
  },
  ur: {
    brandName: 'INSIGHT BRIDGE',
    tagline: 'خام ڈیٹا سے بامعنی بصیرت اور بہتر فیصلوں تک۔',
    nav: {
      dashboard: 'ڈیش بورڈ',
      projects: 'میرے پروجیکٹس',
      workspace: 'ڈیٹا ورک اسپیس',
      chat: 'AI ڈیٹا چیٹ',
      analyses: 'تجزیات',
      visualizations: 'چارٹس اور گراف',
      decisions: 'فیصلہ سازی کی ذہانت',
      reports: 'رپورٹس',
      settings: 'ترتیبات',
    },
    auth: {
      signInTitle: 'INSIGHT BRIDGE میں سائن ان کریں',
      signInSubtitle: 'ایک نجی ورک اسپیس میں AI سے چلنے والا ڈیٹا تجزیہ، رپورٹنگ اور فیصلہ سازی کا پلیٹ فارم۔',
      signInButton: 'Google کے ساتھ جاری رکھیں',
      signOut: 'سائن آؤٹ',
      signingIn: 'سائن ان ہو رہا ہے...',
      privateWorkspaceNotice: 'ہر ورک اسپیس آپ کے تصدیق شدہ Google اکاؤنٹ کے لیے مکمل طور پر نجی رہتا ہے۔',
    },
    common: {
      loading: 'لوڈ ہو رہا ہے...',
      save: 'محفوظ کریں',
      cancel: 'منسوخ کریں',
      delete: 'حذف کریں',
      confirmDelete: 'حذف کرنے کی تصدیق کریں',
      create: 'بنائیں',
      rename: 'نام تبدیل کریں',
      open: 'کھولیں',
      search: 'تلاش کریں...',
      filter: 'فلٹر',
      sort: 'ترتیب دیں',
      exportPdf: 'PDF برآمد کریں',
      exportExcel: 'Excel (.xlsx) برآمد کریں',
      exportPptx: 'پریزنٹیشن (.pptx) برآمد کریں',
      retry: 'دوبارہ کوشش کریں',
      refresh: 'ریفریش کریں',
      noProjectSelected: 'کوئی پروجیکٹ منتخب نہیں',
      noDatasetSelected: 'کوئی فعال ڈیٹا سیٹ نہیں',
      selectProjectPrompt: 'شروع کرنے کے لیے "میرے پروجیکٹس" میں کوئی پروجیکٹ منتخب کریں یا نیا بنائیں۔',
      uploadDatasetPrompt: 'ڈیٹا ورک اسپیس میں Excel، CSV یا PDF فائل اپ لوڈ کریں یا ڈیٹا پیسٹ کریں۔',
      outdatedWarning: 'اس کے بننے کے بعد ڈیٹا سیٹ اپ ڈیٹ ہوا ہے۔ تجزیہ دوبارہ چلائیں یا رپورٹ اپ ڈیٹ کریں۔',
      rows: 'قطاریں',
      columns: 'کالم',
      completeness: 'مکمل پن',
      issues: 'معیار کے مسائل',
      lightTheme: 'روشن',
      darkTheme: 'تاریک',
      language: 'زبان',
      notifications: 'اطلاعات',
      noNotifications: 'تمام تجزیات اور رپورٹس اپ ٹو ڈیٹ ہیں۔',
      bgWorkingUpload: 'فائل درآمد اور منظم کی جا رہی ہے...',
      bgWorkingClean: 'AI صفائی کی تجاویز تیار ہو رہی ہیں...',
      bgWorkingAnalysis: 'پس منظر میں مکمل تجزیہ چل رہا ہے...',
      bgWorkingDecisions: 'متبادل تجاویز تیار ہو رہی ہیں...',
      bgWorkingReport: 'پس منظر میں رپورٹس تیار ہو رہی ہیں...',
    },
    projects: {
      title: 'میرے پروجیکٹس',
      subtitle: 'اپنے نجی تجزیاتی ورک اسپیس، ڈیٹا سیٹس، تجزیات اور رپورٹس کا انتظام کریں۔',
      newProject: 'نیا پروجیکٹ',
      newProjectSubtitle: 'نئی فائل اپ لوڈ کرنے اور اس کا آزادانہ تجزیہ کرنے کے لیے ایک الگ ورک اسپیس بنائیں۔',
      existingProjects: 'یا ترمیم جاری رکھنے کے لیے کوئی موجودہ پروجیکٹ کھولیں',
      projectName: 'پروجیکٹ کا نام',
      description: 'تفصیل',
      recentActivity: 'حالیہ سرگرمی',
      emptyTitle: 'ابھی تک کوئی پروجیکٹ نہیں',
      emptyDesc: 'ڈیٹا سیٹس اپ لوڈ کرنے اور مختلف سامعین کے لیے رپورٹس تیار کرنے کے لیے اپنا پہلا پروجیکٹ بنائیں۔',
      datasetsCount: 'ڈیٹا سیٹس',
      analysesCount: 'تجزیات',
    },
    workspace: {
      title: 'ڈیٹا ورک اسپیس',
      uploadFile: 'فائل اپ لوڈ کریں',
      pasteData: 'ڈیٹا کاپی اور پیسٹ کریں',
      dragDrop: 'یہاں Excel، CSV، PDF، Word (.docx)، تصاویر (PNG/JPG/WEBP)، ٹیکسٹ/نوٹس، JSON یا XML فائلیں گھسیٹ کر چھوڑیں۔',
      supportedFormats: 'زیادہ سے زیادہ 50 MB · عام تصاویر، نوٹس اور غیر منظم تحریر کو خودکار طور پر قابلِ تجزیہ جدول میں تبدیل کرتا ہے',
      sheetSelect: 'ورک شیٹ',
      importDestination: 'یہ ڈیٹا سیٹ کہاں محفوظ کیا جانا چاہیے؟',
      addToCurrentProject: 'موجودہ پروجیکٹ میں شامل کریں',
      createNewProjectForFile: 'اس فائل کے لیے نیا پروجیکٹ بنائیں',
      newProjectNameLabel: 'نئے پروجیکٹ کا نام',
      profileTab: 'ڈیٹا پروفائل',
      qualityTab: 'معیار کا جائزہ',
      editorTab: 'اسپریڈشیٹ ایڈیٹر',
      versionsTab: 'ورژن ہسٹری',
      runAiCleaning: 'AI صفائی کی تجاویز حاصل کریں',
      saveWorkingVersion: 'ورکنگ ورژن محفوظ کریں',
      saveCleanedVersion: 'صاف شدہ ڈیٹا سیٹ محفوظ کریں',
      undo: 'واپس',
      redo: 'دوبارہ',
      addRow: 'قطار شامل کریں',
      addColumn: 'کالم شامل کریں',
      removeDuplicates: 'نقل حذف کریں',
      fillMissing: 'خالی اقدار پُر کریں',
      accept: 'قبول کریں',
      reject: 'مسترد کریں',
      acceptSelected: 'منتخب شدہ قبول کریں',
      rejectSelected: 'منتخب شدہ مسترد کریں',
      aiOcrExtract: 'AI OCR سے ڈیٹا نکالیں',
      autoStructuredBadge: 'غیر منظم/عام مواد سے خودکار طور پر قابلِ تجزیہ جدول میں تبدیل کیا گیا۔',
      aiStructureBtn: 'AI سے خودکار جدول بنائیں',
      aiStructureHintPlaceholder: 'اختیاری ہدایت (مثلاً: تاریخ، زمرہ اور رقم الگ کریں)',
      parseAnyDataBtn: 'ڈیٹا پڑھیں اور خودکار ترتیب دیں',
      pasteAnyPlaceholder: 'کوئی بھی جدول، JSON، نوٹس، لاگز یا عام عبارت پیسٹ کریں—نظام خودکار طور پر اسے تجزیہ کے قابل بنا دے گا...',
    },
    analyses: {
      title: 'شماریاتی اور AI تجزیات',
      runAnalysis: 'مکمل تجزیہ چلائیں',
      running: 'حساب اور تشریح ہو رہی ہے...',
      descriptiveStats: 'وضاحتی شماریات',
      correlations: 'باہمی ربط',
      anomalies: 'غیر معمولی اقدار',
      comparisons: 'موازنہ اور گروپنگ',
      forecast: 'پیش گوئی',
      aiFindings: 'ثبوت پر مبنی AI نتائج',
      financialIndicators: 'کاروباری اور مالیاتی اشاریے',
      limitations: 'تجزیہ کی حدود',
      versionPrefix: 'ورژن v',
      outdatedTag: 'پرانا',
      noAnalysisTitle: 'اس ڈیٹا سیٹ کے لیے ابھی تک کوئی تجزیہ نہیں چلایا گیا',
      noAnalysisDesc: 'شماریات، باہمی ربط، غیر معمولی اقدار، پیش گوئی اور AI تشریح کے لیے "مکمل تجزیہ چلائیں" پر کلک کریں۔',
      translatingInsights: 'آپ کی منتخب کردہ زبان میں تجزیہ کے نتائج کا ترجمہ ہو رہا ہے...',
      aiNotePrefix: 'شماریاتی حساب مکمل ہو گیا۔ AI نوٹ:',
      evidenceLabel: 'ثبوت',
      risksLabel: 'خطرات',
      opportunitiesLabel: 'مواقع',
      confidenceSuffix: 'اعتماد',
      confidenceLevels: { high: 'اعلیٰ', medium: 'درمیانہ', low: 'کم' },
      categories: {
        verified_observation: 'تصدیق شدہ مشاہدہ',
        calculated_finding: 'حسابی نتیجہ',
        ai_interpretation: 'AI تشریح',
        hypothesis: 'مفروضہ',
      },
      totalLabel: 'کل',
      expensesLabel: 'اخراجات',
      netProfitLabel: 'خالص منافع',
      profitMarginLabel: 'منافع کا مارجن',
      noNumericCols: 'شماریاتی حساب کے لیے کوئی عددی کالم دستیاب نہیں ہے۔',
      colHeader: 'کالم',
      countHeader: 'تعداد',
      sumHeader: 'مجموعہ',
      meanHeader: 'اوسط',
      medianHeader: 'وسطانیہ',
      minHeader: 'کم از کم',
      maxHeader: 'زیادہ سے زیادہ',
      stdDevHeader: 'معیاری انحراف',
      quartilesHeader: 'Q25 / Q75',
      requiresTwoNumeric: 'تغیرات کے ساتھ کم از کم 2 عددی کالم درکار ہیں۔',
      strengths: { strong: 'مضبوط', moderate: 'معتدل', weak: 'کمزور' },
      directions: { positive: 'مثبت', negative: 'منفی', none: 'غیر جانبدار' },
      noAnomalies: 'IQR/Z-اسکور کی حدود کے مطابق کوئی غیر معمولی قدر نہیں ملی۔',
      rowLabel: 'قطار',
      expectedLabel: 'متوقع',
      forecastNotGenerated: 'پیش گوئی تیار نہیں کی گئی',
      forecastRequiresDate: 'پیش گوئی کے لیے متعدد ادوار میں ایک درست تاریخ/وقت کالم اور عددی قدر درکار ہے۔',
      forecastMinPeriods: 'صرف {n} تاریخی ادوار دستیاب ہیں؛ قابل اعتماد پیش گوئی کے لیے کم از کم 6 ترتیب وار ادوار درکار ہیں۔',
      forecastZeroVariance: 'ہدف کی قدر میں کوئی تغیر نہیں ہے؛ رجحان کی پیش گوئی مفید نہیں ہے۔',
      methodLabel: 'طریقہ',
      methodOlsName: '95% پیش گوئی کے وقفوں کے ساتھ OLS لکیری رجحان',
      slopeLabel: 'ڈھلوان',
      perPeriodLabel: '/دور',
      actualSeries: 'حقیقی',
      forecastSeries: 'پیش گوئی',
      seasonalityShort: 'موسمی چکروں کو الگ کرنے کے لیے ادوار ناکافی (< 8) ہیں۔',
      seasonalityOscillating: 'ادوار کے درمیان اتار چڑھاؤ پایا گیا؛ لکیری رجحان کی تشریح کرتے وقت موسمی اثرات دیکھیں۔',
      seasonalityMonotonic: 'تاریخی ادوار میں بنیادی طور پر مسلسل یک طرفہ رجحان دیکھا گیا۔',
    },
    chat: {
      title: 'AI ڈیٹا چیٹ',
      subtitle: 'قدرتی زبان میں سوالات پوچھیں۔ عددی سوالات براہِ راست تصدیق شدہ حسابی انجن سے حل ہوتے ہیں۔',
      placeholder: 'نتائج، غیر معمولی اقدار، موازنہ، اوسط کے بارے میں پوچھیں یا چارٹ مانگیں...',
      send: 'بھیجیں',
      newConversation: 'نئی گفتگو',
      suggestedQuestions: 'تجویز کردہ سوالات',
      verifiedCalculations: 'انجن کے تصدیق شدہ حسابات',
      addSuggestedChart: 'چارٹ کو گراف سیکشن میں محفوظ کریں',
    },
    visualizations: {
      title: 'انٹرایکٹو چارٹس اور گراف',
      subtitle: '"{name}" میں سے X اور Y محور پر کوئی بھی کالم یا قطار آزادانہ منتخب کریں۔',
      createChart: 'چارٹ بنائیں',
      chartTitle: 'چارٹ کا عنوان',
      chartType: 'چارٹ کی قسم',
      xAxis: 'X-محور / زمرہ',
      yAxis: 'Y-محور / قدر',
      aggregation: 'مجموعہ',
      includeInReport: 'رپورٹس میں شامل کریں',
      emptyTitle: 'ابھی کوئی چارٹ محفوظ نہیں ہے',
      orientationLabel: 'ڈیٹا کی سمت',
      columnsMode: 'محور پر کالم',
      rowsMode: 'قطاریں بمقابلہ کالم (ٹرانسپوز)',
      swapAxes: 'محور بدلیں X ↔ Y',
      rowIndexOption: '(ہر قطار #1، #2...)',
      recordCountOption: '(ریکارڈ کی تعداد)',
      extraYSeries: 'اضافی Y-محور کالم (ملٹی سیریز)',
      rowLabelCol: 'قطار لیبل کالم',
      xColumnsSelect: 'X-محور کالم (کوئی بھی کالم منتخب کریں)',
      yRowsSelect: 'Y-محور قطاریں (کوئی بھی قطار منتخب کریں)',
      filterRowsOptional: 'مخصوص قطاریں منتخب کریں (اختیاری)',
      selectAll: 'سب منتخب کریں',
      clearAll: 'صاف کریں',
      filterColumnLabel: 'فلٹر کالم',
      filterValueLabel: 'فلٹر قدر',
      savedChartsTitle: 'محفوظ شدہ چارٹس',
      livePreview: 'لائیو پیش منظر',
      rowsSuffix: 'قطاریں',
      colsSuffix: 'کالم',
    },
    decisions: {
      title: 'فیصلہ سازی کی ذہانت',
      subtitle: 'ثبوت پر مبنی سفارشات کا جائزہ لیں۔ ہر سفارش کو منظور، ترمیم یا مسترد کرنے کا مکمل اختیار آپ کے پاس ہے۔',
      suggestedTab: 'تجویز کردہ اقدامات',
      decidedTab: 'جائزہ شدہ اقدامات',
      auditLogTab: 'فیصلوں کا ریکارڈ',
      approve: 'منظور کریں',
      reject: 'مسترد کریں',
      edit: 'ترمیم کریں',
      alternatives: 'متبادل تجاویز بنائیں',
      notes: 'فیصلے کے نوٹس',
      priority: 'ترجیح',
      evidence: 'حمایتی ثبوت',
      statusLabel: 'حالت',
      supportingFindingLabel: 'حمایتی نتیجہ',
      benefitLabel: 'فائدہ',
      riskLabel: 'خطرہ',
      assumptionsLabel: 'مفروضے',
      nextStepsLabel: 'اگلے اقدامات',
      notesPlaceholder: 'ذاتی فیصلے کے نوٹس شامل کریں...',
      saveModification: 'ترمیم محفوظ کریں',
      noDecisionsYet: 'ابھی تک کوئی فیصلہ ریکارڈ نہیں ہوا۔',
      noPendingTitle: 'کوئی زیر التوا سفارش نہیں',
      noReviewedTitle: 'ابھی تک کوئی جائزہ شدہ سفارش نہیں',
      emptyDesc: 'ثبوت پر مبنی سفارشات حاصل کرنے کے لیے یہیں "مکمل تجزیہ چلائیں" پر کلک کریں۔',
      priorities: { high: 'اعلیٰ', medium: 'درمیانہ', low: 'کم' },
      statuses: { suggested: 'تجویز کردہ', approved: 'منظور شدہ', rejected: 'مسترد شدہ', modified: 'ترمیم شدہ' },
    },
    reports: {
      title: 'سامعین پر مبنی رپورٹس اور ایڈیٹر',
      generatorTab: 'رپورٹس تیار کریں',
      editorTab: 'رپورٹ ایڈیٹر',
      selectAudiences: 'ہدف سامعین منتخب کریں (ایک یا متعدد)',
      customAudience: 'اپنی مرضی کے سامعین کی تفصیل (اختیاری)',
      reportLanguage: 'رپورٹ کی زبان (انٹرفیس کی زبان سے الگ)',
      reportTitle: 'رپورٹ کا عنوان',
      reportingPeriod: 'رپورٹنگ کی مدت',
      detailLevel: 'تفصیل کی سطح',
      customInstructions: 'خصوصی ہدایات',
      generateReports: 'مخصوص رپورٹس تیار کریں',
      generating: 'رپورٹس تیار ہو رہی ہیں...',
      addSection: 'سیکشن شامل کریں',
      saveChanges: 'رپورٹ کی تبدیلیاں محفوظ کریں',
      savedReports: 'محفوظ شدہ رپورٹس',
      autoPresetToggle: 'مینجیریل لیول کے مطابق سیکشنز اور تفصیل خودکار سیٹ کریں',
      autoPresetHint: 'نئے صارفین کے لیے مددگار: کوئی کردار منتخب کرنے پر مناسب سیکشنز اور تفصیل خود بخود منتخب ہو جاتے ہیں، اور آپ اپنی مرضی سے ترمیم بھی کر سکتے ہیں۔',
      resetPreset: 'تجویز کردہ سیٹنگ لاگو کریں',
      sectionsToInclude: 'رپورٹ میں شامل سیکشنز',
      customSectionsTitle: 'اپنے مخصوص سیکشنز شامل کریں',
      customSectionsHelp: 'رپورٹ میں اضافی موضوعات شامل کرنا چاہتے ہیں؟ یہاں اپنا عنوان اور ہدایات لکھیں تاکہ AI انہیں براہ راست رپورٹ میں شامل کرے۔',
      customSectionHeadingPlaceholder: 'سیکشن کا عنوان (مثلاً اگلی سہ ماہی کی توسیع کا جائزہ)',
      customSectionFocusPlaceholder: 'اس سیکشن میں شامل کرنے کے لیے اختیاری نکات...',
      addCustomSection: 'مخصوص سیکشن شامل کریں',
      coverPageToggle: 'اختیاری کور پیج شامل کریں',
      coverPageOptionalHint: 'اپنا نام، عہدہ، ادارہ، وصول کنندہ اور تاریخ کے ساتھ ذاتی نوعیت کا پہلا صفحہ شامل کریں۔',
      coverPageTitle: 'کور پیج کا عنوان (اختیاری)',
      coverPageSubtitle: 'ذیلی عنوان',
      coverAuthorName: 'تیار کنندہ (نام)',
      coverAuthorRole: 'عہدہ / کردار',
      coverOrganization: 'ادارہ / کمپنی',
      coverPreparedFor: 'کس کے لیے تیار کیا گیا',
      coverDateText: 'تاریخ',
      coverNotes: 'کور نوٹس / رازداری کی سطر',
      savedChartsCurrentDatasetOnly: 'اس ڈیٹا سیٹ کے محفوظ شدہ چارٹس',
      noSavedChartsForDataset: 'اس ڈیٹا سیٹ کے لیے ابھی کوئی چارٹ محفوظ نہیں ہے۔ پہلے گراف سیکشن میں چارٹس محفوظ کریں۔',
      savedChartsManualSelectHint: 'صرف آپ کے منتخب کردہ چارٹس شامل ہوں گے—خودکار طور پر کبھی شامل نہیں کیے جاتے۔',
    },
    settings: {
      title: 'اکاؤنٹ اور ایپلیکیشن کی ترتیبات',
      accountInfo: 'اکاؤنٹ کی معلومات',
      interfaceLanguage: 'انٹرفیس کی زبان',
      defaultReportLanguage: 'رپورٹ کی بنیادی زبان',
      themePreference: 'تھیم کی ترجیح',
      securityPrivacy: 'سیکیورٹی اور ڈیٹا رازداری',
      privacySummary: 'آپ کے ڈیٹا سیٹس، تجزیات، گفتگو، فیصلے اور رپورٹس آپ کے تصدیق شدہ Google UID کے تحت مکمل طور پر نجی اور محفوظ ہیں۔',
      sessionManagement: 'سیشن کا انتظام',
    },
  },
};

export function isRtlLanguage(lang: LanguageCode): boolean {
  return lang === 'ar' || lang === 'ur';
}
