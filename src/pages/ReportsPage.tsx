import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Info,
  Plus,
  Presentation,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { ChartRenderer, computeChartRenderData } from '../components/ChartRenderer';
import { useApp } from '../contexts/AppContext';
import { isRtlLanguage } from '../i18n/translations';
import { apiDownloadBlob } from '../lib/apiClient';
import {
  deleteReportRecord,
  loadVersionRows,
  updateReportContent,
} from '../services/firestoreService';
import type {
  CustomReportSectionRequest,
  DataRow,
  LanguageCode,
  PredefinedAudienceId,
  ReportCoverPage,
  ReportDetailLevel,
  ReportRecord,
  ReportSection,
} from '../shared/types';

const PREDEFINED_AUDIENCES: Array<{ id: PredefinedAudienceId; label: string }> = [
  { id: 'top_management', label: 'Top Management' },
  { id: 'middle_management', label: 'Middle Management' },
  { id: 'first_line_management', label: 'First-Line Management' },
  { id: 'finance_managers', label: 'Finance Managers' },
  { id: 'marketing_managers', label: 'Marketing Managers' },
  { id: 'hr_managers', label: 'HR Managers' },
  { id: 'engineers', label: 'Engineers' },
  { id: 'investors', label: 'Investors' },
  { id: 'researchers', label: 'Researchers' },
  { id: 'general_audience', label: 'General Audience' },
];

const AVAILABLE_SECTIONS = [
  { id: 'executive_summary', label: 'Executive Summary' },
  { id: 'kpis', label: 'KPIs & Metrics' },
  { id: 'key_findings', label: 'Key Findings' },
  { id: 'comparisons', label: 'Comparisons' },
  { id: 'risks', label: 'Risks' },
  { id: 'opportunities', label: 'Opportunities' },
  { id: 'recommendations', label: 'Recommendations' },
  { id: 'conclusion', label: 'Conclusion' },
];

const AUDIENCE_PRESETS: Record<
  PredefinedAudienceId,
  {
    detailLevel: ReportDetailLevel;
    sections: string[];
    tip: Record<LanguageCode, string>;
  }
> = {
  top_management: {
    detailLevel: 'executive',
    sections: ['executive_summary', 'kpis', 'risks', 'opportunities', 'recommendations', 'conclusion'],
    tip: {
      en: 'Top Management focus: Executive brief highlighting strategic KPIs, major risks, growth opportunities, and final decisions.',
      ar: 'إعداد الإدارة العليا: ملخص تنفيذي يركز على مؤشرات الأداء الاستراتيجية والمخاطر الكبرى والفرص والقرارات الحاسمة.',
      hi: 'शीर्ष प्रबंधन फोकस: रणनीतिक KPI, प्रमुख जोखिम, अवसर और निर्णायक सिफारिशें।',
      ur: 'اعلیٰ انتظامیہ: اسٹریٹجک KPIs، بڑے خطرات، مواقع اور حتمی فیصلوں کا مختصر خلاصہ۔',
    },
  },
  middle_management: {
    detailLevel: 'standard',
    sections: ['executive_summary', 'kpis', 'key_findings', 'comparisons', 'risks', 'recommendations', 'conclusion'],
    tip: {
      en: 'Middle Management focus: Departmental KPIs, segment comparisons, key findings, operational risks, and execution priorities.',
      ar: 'إعداد الإدارة الوسطى: مؤشرات الأقسام، المقارنات التفصيلية، أبرز النتائج، المخاطر التشغيلية، وأولويات التنفيذ.',
      hi: 'मध्य प्रबंधन फोकस: विभागीय KPI, तुलना, मुख्य निष्कर्ष, जोखिम और निष्पादन योजना।',
      ur: 'درمیانی انتظامیہ: محکموں کے KPIs، تقابلی تجزیہ، اہم نتائج، خطرات اور عملی ترجیحات۔',
    },
  },
  first_line_management: {
    detailLevel: 'standard',
    sections: ['kpis', 'key_findings', 'comparisons', 'risks', 'recommendations'],
    tip: {
      en: 'First-Line Management focus: Day-to-day operational KPIs, anomalies/findings, comparisons, immediate risks, and practical steps.',
      ar: 'إعداد الإدارة الإشرافية المباشرة: المؤشرات اليومية، الملاحظات الفورية والشذوذ، المقارنات، وإجراءات المعالجة السريعة.',
      hi: 'प्रथम-पंक्ति प्रबंधन फोकस: दैनिक KPI, विसंगतियाँ, तुलना और त्वरित सुधारात्मक कदम।',
      ur: 'فرنٹ لائن انتظامیہ: روزمرہ کے KPIs، فوری مسائل، موازنہ اور عملی اقدامات۔',
    },
  },
  finance_managers: {
    detailLevel: 'comprehensive',
    sections: ['executive_summary', 'kpis', 'key_findings', 'comparisons', 'risks', 'recommendations'],
    tip: {
      en: 'Finance Managers focus: Comprehensive financial KPIs, margins/variances, period comparisons, audit/downside risks.',
      ar: 'إعداد مدراء المالية: مؤشرات مالية شاملة، هوامش وانحرافات، مقارنات فترات، ومخاطر مالية وتدقيقية.',
      hi: 'वित्त प्रबंधक फोकस: विस्तृत वित्तीय KPI, तुलना, मार्जिन/विचलन और वित्तीय जोखिम।',
      ur: 'فنانس منیجرز: جامع مالیاتی KPIs، ادوار کا موازنہ اور مالی خطرات۔',
    },
  },
  marketing_managers: {
    detailLevel: 'standard',
    sections: ['executive_summary', 'kpis', 'key_findings', 'comparisons', 'opportunities', 'recommendations'],
    tip: {
      en: 'Marketing Managers focus: Segment performance, growth opportunities, comparative metrics, and optimization actions.',
      ar: 'إعداد مدراء التسويق: أداء الشرائح، فرص النمو، المقارنات بين الفئات، وتوصيات تحسين الحملات.',
      hi: 'मार्केटिंग प्रबंधक फोकस: सेगमेंट प्रदर्शन, तुलना, विकास के अवसर और अभियान सुधार।',
      ur: 'مارکیٹنگ منیجرز: سیگمنٹ کارکردگی، موازنہ، ترقی کے مواقع اور بہتری کے اقدامات۔',
    },
  },
  hr_managers: {
    detailLevel: 'standard',
    sections: ['executive_summary', 'kpis', 'key_findings', 'risks', 'opportunities', 'recommendations'],
    tip: {
      en: 'HR Managers focus: Workforce/capacity metrics, distribution findings, retention/equity risks, and capability opportunities.',
      ar: 'إعداد مدراء الموارد البشرية: مؤشرات القوى العاملة والأعباء، المخاطر التنظيمية، وفرص تطوير الكفاءات.',
      hi: 'HR प्रबंधक फोकस: कार्यबल मेट्रिक्स, वितरण निष्कर्ष, जोखिम और क्षमता विकास के अवसर।',
      ur: 'ایچ آر منیجرز: افرادی قوت کے اشاریے، تنظیمی خطرات اور صلاحیت میں بہتری کے مواقع۔',
    },
  },
  engineers: {
    detailLevel: 'comprehensive',
    sections: ['kpis', 'key_findings', 'comparisons', 'risks', 'recommendations', 'conclusion'],
    tip: {
      en: 'Engineers focus: Comprehensive statistical evidence, correlations, anomalies, variance comparisons, and root-cause risks.',
      ar: 'إعداد المهندسين: تفصيل إحصائي شامل، الارتباطات والقيم الشاذة، المقارنات، وتحليل الأسباب الجذرية.',
      hi: 'इंजीनियर फोकस: विस्तृत सांख्यिकी, सहसंबंध, विसंगतियाँ, तुलना और मूल-कारण जोखिम।',
      ur: 'انجینئرز: تفصیلی شماریاتی نتائج، باہمی ربط، غیر معمولی اقدار اور بنیادی وجوہات۔',
    },
  },
  investors: {
    detailLevel: 'executive',
    sections: ['executive_summary', 'kpis', 'opportunities', 'risks', 'conclusion'],
    tip: {
      en: 'Investors focus: Executive growth story, core KPIs, upside opportunities, downside risks, and outlook.',
      ar: 'إعداد المستثمرين: ملخص النمو والعوائد، المؤشرات الأساسية، الفرص التوسعية، والمخاطر المحتملة.',
      hi: 'निवेशक फोकस: कार्यकारी सारांश, मुख्य KPI, विकास के अवसर और जोखिम मूल्यांकन।',
      ur: 'سرمایہ کار: ترقی کا خلاصہ، اہم KPIs، مواقع اور خطرات کا جائزہ۔',
    },
  },
  researchers: {
    detailLevel: 'comprehensive',
    sections: ['executive_summary', 'kpis', 'key_findings', 'comparisons', 'risks', 'conclusion'],
    tip: {
      en: 'Researchers focus: Comprehensive empirical findings, statistical metrics, cross-group comparisons, and methodological limitations.',
      ar: 'إعداد الباحثين: نتائج تحليلية معمقة، مؤشرات إحصائية دقيقة، مقارنات المجموعات، والقيود المنهجية.',
      hi: 'शोधकर्ता फोकस: गहन निष्कर्ष, सांख्यिकीय मेट्रिक्स, समूह तुलना और सीमाएँ।',
      ur: 'محققین: گہرے تجزیاتی نتائج، شماریاتی اشاریے، گروپ موازنہ اور تحقیقی حدود۔',
    },
  },
  general_audience: {
    detailLevel: 'executive',
    sections: ['executive_summary', 'key_findings', 'opportunities', 'conclusion'],
    tip: {
      en: 'General Audience focus: Plain-language overview, main takeaways, positive opportunities, and concise summary.',
      ar: 'إعداد الجمهور العام: نظرة عامة مبسطة بلغة واضحة، أهم النقاط المستخلصة، والفرص والخلاصة.',
      hi: 'सामान्य दर्शक फोकस: सरल भाषा में सारांश, मुख्य बातें, अवसर और निष्कर्ष।',
      ur: 'عام قارئین: سادہ زبان میں خلاصہ، اہم نکات، مواقع اور نتیجہ۔',
    },
  },
};

function computePresetForAudiences(audienceIds: string[]): {
  sections: string[];
  detailLevel: ReportDetailLevel;
  matchedIds: PredefinedAudienceId[];
} {
  const matchedIds = audienceIds.filter(
    (id): id is PredefinedAudienceId => id in AUDIENCE_PRESETS
  );
  if (matchedIds.length === 0) {
    return {
      sections: AVAILABLE_SECTIONS.map((s) => s.id),
      detailLevel: 'standard',
      matchedIds: [],
    };
  }
  if (matchedIds.length === 1) {
    const preset = AUDIENCE_PRESETS[matchedIds[0]];
    return {
      sections: [...preset.sections],
      detailLevel: preset.detailLevel,
      matchedIds,
    };
  }
  const combinedSections = new Set<string>();
  matchedIds.forEach((id) => {
    AUDIENCE_PRESETS[id].sections.forEach((s) => combinedSections.add(s));
  });
  const ordered = AVAILABLE_SECTIONS.map((s) => s.id).filter((id) =>
    combinedSections.has(id)
  );
  const latestPreset = AUDIENCE_PRESETS[matchedIds[matchedIds.length - 1]];
  return {
    sections: ordered,
    detailLevel: latestPreset.detailLevel,
    matchedIds,
  };
}

export const ReportsPage: React.FC = () => {
  const {
    user,
    t,
    uiLanguage,
    reportLanguage: defaultReportLanguage,
    activeProject,
    activeDataset,
    versions,
    activeVersion,
    activeColumns,
    activeRows,
    rowsLoading,
    activeAnalysis,
    visualizations,
    reports,
    refreshWorkspace,
    reportTask,
    runGenerateReports,
    clearReportTaskMessages,
  } = useApp();

  const [tab, setTab] = useState<'generate' | 'editor'>('generate');

  // Generator Configuration
  const [selectedAudiences, setSelectedAudiences] = useState<string[]>(['top_management']);
  const [autoPresetEnabled, setAutoPresetEnabled] = useState(true);
  const [customAudienceName, setCustomAudienceName] = useState('');
  const [customAudienceDesc, setCustomAudienceDesc] = useState('');
  const [repLang, setRepLang] = useState<LanguageCode>(defaultReportLanguage);
  const [reportTitle, setReportTitle] = useState('');
  const [reportingPeriod, setReportingPeriod] = useState('Current Period');
  const [detailLevel, setDetailLevel] = useState<ReportDetailLevel>(
    AUDIENCE_PRESETS.top_management.detailLevel
  );
  const [requestedSections, setRequestedSections] = useState<string[]>(
    AUDIENCE_PRESETS.top_management.sections
  );
  const [customGenSections, setCustomGenSections] = useState<CustomReportSectionRequest[]>([]);
  const [newCustomHeading, setNewCustomHeading] = useState('');
  const [newCustomFocus, setNewCustomFocus] = useState('');
  // Never auto-check charts behind the user's back: user explicitly chooses which saved charts to include.
  const [selectedVizIds, setSelectedVizIds] = useState<string[]>([]);
  const [customInstructions, setCustomInstructions] = useState('');
  const [coverPage, setCoverPage] = useState<ReportCoverPage>(() => ({
    enabled: false,
    title: '',
    subtitle: '',
    authorName: '',
    authorRole: '',
    organization: '',
    preparedFor: '',
    dateText: new Date().toLocaleDateString(),
    notes: '',
  }));

  // Editor State
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<'preview' | 'edit'>('preview');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftPeriod, setDraftPeriod] = useState('');
  const [draftCoverPage, setDraftCoverPage] = useState<ReportCoverPage>({ enabled: false });
  const [draftSections, setDraftSections] = useState<ReportSection[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [exportingPptx, setExportingPptx] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [versionRowsCache, setVersionRowsCache] = useState<Record<string, DataRow[]>>({});

  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  // Only show visualizations saved for the active dataset whose chart data actually renders cleanly
  const datasetVisualizations = useMemo(() => {
    if (!activeDataset) return [];
    const scoped = visualizations.filter((v) => v.datasetId === activeDataset.id);
    if (rowsLoading || activeRows.length === 0) return scoped;
    return scoped.filter((v) => computeChartRenderData(v, activeRows, activeColumns).hasData);
  }, [visualizations, activeDataset, rowsLoading, activeRows, activeColumns]);

  const getSectionAccent = (type: ReportSection['type']) => {
    switch (type) {
      case 'executive_summary':
        return {
          border: 'border-s-4 border-s-blue-600',
          headerBg: 'bg-blue-50/80 dark:bg-blue-950/30',
          badge: 'bg-blue-600 text-white',
        };
      case 'kpis':
        return {
          border: 'border-s-4 border-s-indigo-600',
          headerBg: 'bg-indigo-50/80 dark:bg-indigo-950/30',
          badge: 'bg-indigo-600 text-white',
        };
      case 'key_findings':
        return {
          border: 'border-s-4 border-s-sky-600',
          headerBg: 'bg-sky-50/80 dark:bg-sky-950/30',
          badge: 'bg-sky-600 text-white',
        };
      case 'comparisons':
        return {
          border: 'border-s-4 border-s-violet-600',
          headerBg: 'bg-violet-50/80 dark:bg-violet-950/30',
          badge: 'bg-violet-600 text-white',
        };
      case 'risks':
        return {
          border: 'border-s-4 border-s-rose-600',
          headerBg: 'bg-rose-50/80 dark:bg-rose-950/30',
          badge: 'bg-rose-600 text-white',
        };
      case 'opportunities':
        return {
          border: 'border-s-4 border-s-emerald-600',
          headerBg: 'bg-emerald-50/80 dark:bg-emerald-950/30',
          badge: 'bg-emerald-600 text-white',
        };
      case 'recommendations':
        return {
          border: 'border-s-4 border-s-teal-600',
          headerBg: 'bg-teal-50/80 dark:bg-teal-950/30',
          badge: 'bg-teal-600 text-white',
        };
      case 'chart':
        return {
          border: 'border-s-4 border-s-blue-500',
          headerBg: 'bg-blue-50/60 dark:bg-blue-950/20',
          badge: 'bg-blue-500 text-white',
        };
      case 'custom':
        return {
          border: 'border-s-4 border-s-amber-500',
          headerBg: 'bg-amber-50/80 dark:bg-amber-950/30',
          badge: 'bg-amber-600 text-white',
        };
      default:
        return {
          border: 'border-s-4 border-s-slate-500',
          headerBg: 'bg-slate-50 dark:bg-slate-800/50',
          badge: 'bg-slate-700 text-white',
        };
    }
  };

  useEffect(() => {
    setRepLang(defaultReportLanguage);
  }, [defaultReportLanguage]);

  // Seed default author name cleanly once user loads
  useEffect(() => {
    if (user?.displayName) {
      setCoverPage((prev) => (prev.authorName ? prev : { ...prev, authorName: user.displayName || '' }));
    }
  }, [user?.displayName]);

  // Reset manual chart selection when switching datasets so charts from other files are never carried over
  useEffect(() => {
    setSelectedVizIds([]);
  }, [activeDataset?.id]);

  // Prune removed/unrenderable charts from manual selection without auto-adding anything
  useEffect(() => {
    if (rowsLoading) return;
    const validIds = new Set(datasetVisualizations.map((v) => v.id));
    setSelectedVizIds((prev) => {
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [datasetVisualizations, rowsLoading]);

  // Sync completion of persistent background report generation back into Editor view
  useEffect(() => {
    if (reportTask.lastGeneratedReportId) {
      setActiveReportId(reportTask.lastGeneratedReportId);
      setTab('editor');
      setEditorMode('preview');
      if (reportTask.statusMsg) {
        setStatusMsg(reportTask.statusMsg);
      }
      clearReportTaskMessages();
    }
  }, [reportTask.lastGeneratedReportId, reportTask.statusMsg, clearReportTaskMessages]);

  useEffect(() => {
    if (reports.length > 0 && !activeReportId) {
      setActiveReportId(reports[0].id);
    }
  }, [reports, activeReportId]);

  const activeReport: ReportRecord | null =
    reports.find((r) => r.id === activeReportId) || reports[0] || null;

  useEffect(() => {
    if (activeReport) {
      setDraftTitle(activeReport.title);
      setDraftPeriod(activeReport.reportingPeriod || '');
      setDraftCoverPage(
        activeReport.coverPage
          ? { ...activeReport.coverPage }
          : {
              enabled: false,
              title: '',
              subtitle: '',
              authorName: user?.displayName || '',
              authorRole: '',
              organization: '',
              preparedFor: '',
              dateText: new Date().toLocaleDateString(),
              notes: '',
            }
      );
      setDraftSections(activeReport.sections.map((s) => ({ ...s })));
    }
  }, [activeReport, user?.displayName]);

  // Load rows for older dataset versions referenced by a historical report so charts render cleanly
  useEffect(() => {
    if (!user || !activeReport?.datasetVersionId) return;
    const verId = activeReport.datasetVersionId;
    if (verId === activeVersion?.id) return;
    if (versionRowsCache[verId]) return;
    let cancelled = false;
    void loadVersionRows(user.uid, verId)
      .then((rows) => {
        if (!cancelled) {
          setVersionRowsCache((prev) => ({ ...prev, [verId]: rows }));
        }
      })
      .catch(() => {
        // Ignore version lookup failures; activeRows fallback applies
      });
    return () => {
      cancelled = true;
    };
  }, [user, activeReport?.datasetVersionId, activeVersion?.id, versionRowsCache]);

  const activeReportChartContext = useMemo(() => {
    if (!activeReport) {
      return { rows: activeRows, columns: activeColumns };
    }
    const matchingVer = versions.find((v) => v.id === activeReport.datasetVersionId);
    if (matchingVer && matchingVer.id !== activeVersion?.id && versionRowsCache[matchingVer.id]) {
      return {
        rows: versionRowsCache[matchingVer.id],
        columns: matchingVer.columns.map((c) => c.name),
      };
    }
    if (matchingVer && matchingVer.datasetId !== activeDataset?.id) {
      return {
        rows: versionRowsCache[matchingVer.id] || [],
        columns: matchingVer.columns.map((c) => c.name),
      };
    }
    return { rows: activeRows, columns: activeColumns };
  }, [activeReport, versions, activeVersion?.id, activeDataset?.id, versionRowsCache, activeRows, activeColumns]);

  const applyPresetForAudiences = (audienceIds: string[]) => {
    const preset = computePresetForAudiences(audienceIds);
    setRequestedSections(preset.sections);
    setDetailLevel(preset.detailLevel);
  };

  const toggleAudience = (id: string) => {
    setSelectedAudiences((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      if (autoPresetEnabled && next.length > 0) {
        applyPresetForAudiences(next);
      }
      return next;
    });
  };

  const handleAddCustomGenSection = () => {
    const heading = newCustomHeading.trim();
    if (!heading) return;
    setCustomGenSections((prev) => [
      ...prev,
      {
        id: `csec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        heading,
        instructions: newCustomFocus.trim() || undefined,
      },
    ]);
    setNewCustomHeading('');
    setNewCustomFocus('');
  };

  const handleGenerateReports = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeProject || !activeDataset || !activeVersion) return;
    const audiencesToGen = [...selectedAudiences];
    if (customAudienceName.trim()) {
      audiencesToGen.push(customAudienceName.trim());
    }
    if (audiencesToGen.length === 0) {
      setErrorMsg('Select at least one audience or provide a custom audience.');
      return;
    }

    setErrorMsg(null);
    setStatusMsg(null);

    const finalCustomSections: CustomReportSectionRequest[] = [...customGenSections];
    if (newCustomHeading.trim()) {
      finalCustomSections.push({
        heading: newCustomHeading.trim(),
        instructions: newCustomFocus.trim() || undefined,
      });
    }

    await runGenerateReports({
      audiences: audiencesToGen,
      customAudienceDesc: customAudienceDesc.trim() || undefined,
      language: repLang,
      reportTitle: reportTitle.trim() || activeDataset.name,
      reportingPeriod,
      detailLevel,
      requestedSections,
      customSections: finalCustomSections,
      customInstructions: customInstructions.trim() || undefined,
      selectedVizIds: selectedVizIds.filter((id) =>
        datasetVisualizations.some((v) => v.id === id)
      ),
      coverPage: coverPage.enabled ? coverPage : { enabled: false },
    });
  };

  const handleSaveReportEdits = async () => {
    if (!user || !activeProject || !activeReport) return;
    setSavingEdit(true);
    setErrorMsg(null);
    try {
      await updateReportContent(
        user.uid,
        activeProject.id,
        activeReport.id,
        draftTitle,
        draftPeriod,
        draftSections,
        draftCoverPage
      );
      await refreshWorkspace();
      setStatusMsg('Report changes saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save report.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleExportPdf = async () => {
    if (!activeReport) return;
    setExportingPdf(true);
    setErrorMsg(null);
    try {
      const currentSnapshot: ReportRecord = {
        ...activeReport,
        title: draftTitle,
        reportingPeriod: draftPeriod,
        coverPage: draftCoverPage,
        sections: draftSections,
      };
      const { exportReportToPdf } = await import('../lib/pdfExport');
      await exportReportToPdf(currentSnapshot, previewContainerRef.current);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportPptx = async () => {
    if (!activeReport) return;
    setExportingPptx(true);
    setErrorMsg(null);
    try {
      const currentSnapshot: ReportRecord = {
        ...activeReport,
        title: draftTitle,
        reportingPeriod: draftPeriod,
        coverPage: draftCoverPage,
        sections: draftSections,
      };
      const { exportReportToPptx } = await import('../lib/pptxExport');
      await exportReportToPptx(currentSnapshot, previewContainerRef.current);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Presentation export failed.');
    } finally {
      setExportingPptx(false);
    }
  };

  const handleExportExcel = async () => {
    if (!user || !activeDataset || !activeReport) return;
    setExportingExcel(true);
    setErrorMsg(null);
    try {
      const origVersion =
        versions.find(
          (v) => v.datasetId === activeDataset.id && v.kind === 'original'
        ) || versions.find((v) => v.datasetId === activeDataset.id);
      const origRows = origVersion
        ? await loadVersionRows(user.uid, origVersion.id)
        : activeRows;
      const origCols = origVersion
        ? origVersion.columns.map((c) => c.name)
        : activeColumns;

      const blob = await apiDownloadBlob('/api/export/excel', {
        report: {
          ...activeReport,
          title: draftTitle,
          reportingPeriod: draftPeriod,
          coverPage: draftCoverPage,
          sections: draftSections,
        },
        originalColumns: origCols,
        originalRows: origRows,
        cleanedColumns: activeColumns,
        cleanedRows: activeRows,
        analysis: activeAnalysis?.metricsSummary,
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${draftTitle.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 50) || 'insight_bridge'}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Excel export failed.');
    } finally {
      setExportingExcel(false);
    }
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draftSections.length) return;
    const copy = [...draftSections];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setDraftSections(copy);
  };

  const addCustomSection = () => {
    setDraftSections((prev) => [
      ...prev,
      {
        id: `sec_custom_${Date.now()}`,
        type: 'custom',
        heading: 'Custom Section',
        body: 'Enter your commentary, annotations, or supporting notes here.',
      },
    ]);
  };

  if (!activeProject || !activeDataset) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500">
        {!activeProject ? t.common.selectProjectPrompt : t.common.uploadDatasetPrompt}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.reports.title}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Generate distinct audience-adapted reports and export formatted PDF, multi-sheet Excel &amp; PowerPoint (.pptx) files.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg w-fit">
          <button
            onClick={() => setTab('generate')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md ${
              tab === 'generate'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.reports.generatorTab}
          </button>
          <button
            onClick={() => setTab('editor')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md ${
              tab === 'editor'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.reports.editorTab} ({reports.length})
          </button>
        </div>
      </div>

      {(errorMsg || reportTask.errorMsg) && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg || reportTask.errorMsg}
        </div>
      )}
      {(statusMsg || reportTask.statusMsg) && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2">
          <span>{statusMsg || reportTask.statusMsg}</span>
          {activeReport && tab === 'editor' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => void handleExportPdf()}
                disabled={exportingPdf}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-semibold whitespace-nowrap"
              >
                <Download className="w-3 h-3" />
                <span>{t.common.exportPdf}</span>
              </button>
              <button
                onClick={() => void handleExportExcel()}
                disabled={exportingExcel}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-white font-semibold whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span>{t.common.exportExcel}</span>
              </button>
              <button
                onClick={() => void handleExportPptx()}
                disabled={exportingPptx}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-700 text-white font-semibold whitespace-nowrap"
              >
                <Presentation className="w-3 h-3" />
                <span>{t.common.exportPptx}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'generate' ? (
        <form
          onSubmit={(e) => void handleGenerateReports(e)}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6"
        >
          {/* Multi-Audience Selection */}
          <div className="space-y-2.5">
            <label className="block text-sm font-semibold">{t.reports.selectAudiences}</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {PREDEFINED_AUDIENCES.map((aud) => {
                const active = selectedAudiences.includes(aud.id);
                return (
                  <button
                    type="button"
                    key={aud.id}
                    onClick={() => toggleAudience(aud.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-start transition-colors ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {aud.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Custom Audience Name (Optional)</label>
              <input
                type="text"
                value={customAudienceName}
                onChange={(e) => setCustomAudienceName(e.target.value)}
                placeholder="e.g., Clinical Compliance Board"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t.reports.customAudience}</label>
              <input
                type="text"
                value={customAudienceDesc}
                onChange={(e) => setCustomAudienceDesc(e.target.value)}
                placeholder="Describe their priorities, technical depth, and decisions..."
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">{t.reports.reportLanguage}</label>
              <select
                value={repLang}
                onChange={(e) => setRepLang(e.target.value as LanguageCode)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <option value="en">English (LTR)</option>
                <option value="ar">العربية — Arabic (RTL)</option>
                <option value="hi">हिन्दी — Hindi (LTR)</option>
                <option value="ur">اردو — Urdu (RTL)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t.reports.reportTitle}</label>
              <input
                type="text"
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder={activeDataset.name}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t.reports.reportingPeriod}</label>
              <input
                type="text"
                value={reportingPeriod}
                onChange={(e) => setReportingPeriod(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t.reports.detailLevel}</label>
              <select
                value={detailLevel}
                onChange={(e) => setDetailLevel(e.target.value as ReportDetailLevel)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <option value="executive">Executive Brief</option>
                <option value="standard">Standard Analytical</option>
                <option value="comprehensive">Comprehensive Dossier</option>
              </select>
            </div>
          </div>

          {/* Auto-Preset Bar & Guidance for New Users */}
          <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-blue-950 dark:text-blue-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoPresetEnabled}
                  onChange={(e) => {
                    const enabled = e.target.checked;
                    setAutoPresetEnabled(enabled);
                    if (enabled && selectedAudiences.length > 0) {
                      applyPresetForAudiences(selectedAudiences);
                    }
                  }}
                />
                <Wand2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>{t.reports.autoPresetToggle}</span>
              </label>

              <button
                type="button"
                onClick={() => applyPresetForAudiences(selectedAudiences)}
                disabled={selectedAudiences.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100/60 disabled:opacity-50"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t.reports.resetPreset}</span>
              </button>
            </div>

            <p className="text-[11px] text-blue-800/90 dark:text-blue-300/90 flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{t.reports.autoPresetHint}</span>
            </p>

            {selectedAudiences.some((id) => id in AUDIENCE_PRESETS) && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {selectedAudiences
                  .filter((id): id is PredefinedAudienceId => id in AUDIENCE_PRESETS)
                  .slice(0, 3)
                  .map((audId) => (
                    <div
                      key={audId}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-white/80 dark:bg-slate-900/80 border border-blue-200/80 dark:border-blue-800/80 text-slate-700 dark:text-slate-200"
                    >
                      {AUDIENCE_PRESETS[audId].tip[uiLanguage] || AUDIENCE_PRESETS[audId].tip.en}
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Sections & Visualizations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-semibold">{t.reports.sectionsToInclude}</div>
                <span className="text-[11px] text-slate-500">
                  {requestedSections.length} / {AVAILABLE_SECTIONS.length}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                {AVAILABLE_SECTIONS.map((s) => (
                  <label key={s.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requestedSections.includes(s.id)}
                      onChange={(e) =>
                        setRequestedSections((prev) =>
                          e.target.checked
                            ? [...prev, s.id]
                            : prev.filter((x) => x !== s.id)
                        )
                      }
                    />
                    <span>{s.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5 gap-2">
                <div className="text-xs font-semibold">
                  {t.reports.savedChartsCurrentDatasetOnly} ({datasetVisualizations.length})
                </div>
                {datasetVisualizations.length > 0 && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSelectedVizIds(datasetVisualizations.map((v) => v.id))}
                      className="text-blue-600 hover:underline font-medium"
                    >
                      {t.visualizations.selectAll}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedVizIds([])}
                      className="text-slate-500 hover:underline"
                    >
                      {t.visualizations.clearAll}
                    </button>
                  </div>
                )}
              </div>
              {datasetVisualizations.length === 0 ? (
                <p className="text-xs text-slate-500 p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  {t.reports.noSavedChartsForDataset}
                </p>
              ) : (
                <div className="space-y-1.5 text-xs p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500 pb-1 border-b border-slate-200/70 dark:border-slate-800">
                    {t.reports.savedChartsManualSelectHint}
                  </p>
                  {datasetVisualizations.map((v) => (
                    <label key={v.id} className="flex items-center gap-2 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={selectedVizIds.includes(v.id)}
                        onChange={(e) =>
                          setSelectedVizIds((prev) =>
                            e.target.checked
                              ? [...prev, v.id]
                              : prev.filter((x) => x !== v.id)
                          )
                        }
                      />
                      <span>
                        {v.title} ({v.chartType})
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Optional Customizable Cover Page Builder */}
          <div className="p-4 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={coverPage.enabled}
                  onChange={(e) =>
                    setCoverPage((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                />
                <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>{t.reports.coverPageToggle}</span>
              </label>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.reports.coverPageOptionalHint}
            </p>

            {coverPage.enabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-medium mb-1">{t.reports.coverPageTitle}</label>
                  <input
                    type="text"
                    value={coverPage.title || ''}
                    onChange={(e) => setCoverPage((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder={reportTitle || activeDataset.name}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">{t.reports.coverPageSubtitle}</label>
                  <input
                    type="text"
                    value={coverPage.subtitle || ''}
                    onChange={(e) => setCoverPage((prev) => ({ ...prev, subtitle: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">{t.reports.coverOrganization}</label>
                  <input
                    type="text"
                    value={coverPage.organization || ''}
                    onChange={(e) => setCoverPage((prev) => ({ ...prev, organization: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">{t.reports.coverAuthorName}</label>
                  <input
                    type="text"
                    value={coverPage.authorName || ''}
                    onChange={(e) => setCoverPage((prev) => ({ ...prev, authorName: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">{t.reports.coverAuthorRole}</label>
                  <input
                    type="text"
                    value={coverPage.authorRole || ''}
                    onChange={(e) => setCoverPage((prev) => ({ ...prev, authorRole: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">{t.reports.coverPreparedFor}</label>
                  <input
                    type="text"
                    value={coverPage.preparedFor || ''}
                    onChange={(e) => setCoverPage((prev) => ({ ...prev, preparedFor: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">{t.reports.coverDateText}</label>
                  <input
                    type="text"
                    value={coverPage.dateText || ''}
                    onChange={(e) => setCoverPage((prev) => ({ ...prev, dateText: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium mb-1">{t.reports.coverNotes}</label>
                  <input
                    type="text"
                    value={coverPage.notes || ''}
                    onChange={(e) => setCoverPage((prev) => ({ ...prev, notes: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                  />
                </div>
              </div>
            )}
          </div>

          {/* User Custom Sections Builder (Included & AI-Generated Inside the Report) */}
          <div className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/60 space-y-3">
            <div>
              <div className="text-xs font-semibold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-amber-600" />
                <span>{t.reports.customSectionsTitle}</span>
              </div>
              <p className="text-[11px] text-amber-900/80 dark:text-amber-300/80 mt-0.5">
                {t.reports.customSectionsHelp}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={newCustomHeading}
                onChange={(e) => setNewCustomHeading(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomGenSection();
                  }
                }}
                placeholder={t.reports.customSectionHeadingPlaceholder}
                className="sm:col-span-5 px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              />
              <input
                type="text"
                value={newCustomFocus}
                onChange={(e) => setNewCustomFocus(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomGenSection();
                  }
                }}
                placeholder={t.reports.customSectionFocusPlaceholder}
                className="sm:col-span-5 px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
              />
              <button
                type="button"
                onClick={handleAddCustomGenSection}
                disabled={!newCustomHeading.trim()}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.reports.addCustomSection}</span>
              </button>
            </div>

            {customGenSections.length > 0 && (
              <div className="space-y-1.5">
                {customGenSections.map((c, idx) => (
                  <div
                    key={c.id || idx}
                    className="flex items-start justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {c.heading}
                      </div>
                      {c.instructions && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {c.instructions}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomGenSections((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">{t.reports.customInstructions}</label>
            <textarea
              rows={2}
              value={customInstructions}
              onChange={(e) => setCustomInstructions(e.target.value)}
              placeholder="Optional constraints, emphasis areas, or terminology preferences..."
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={reportTask.generating}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            <span>{reportTask.generating ? t.reports.generating : t.reports.generateReports}</span>
          </button>
        </form>
      ) : reports.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold">No saved reports yet</div>
          <p className="text-xs text-slate-500">
            Generate one or more audience-specific reports in the Generator tab to open them in the editor.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Saved Reports List */}
          <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 h-fit">
            <div className="text-xs font-semibold text-slate-500">{t.reports.savedReports}</div>
            {reports.map((r) => (
              <div
                key={r.id}
                className={`p-2.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                  activeReport?.id === r.id
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
                onClick={() => setActiveReportId(r.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold truncate">{r.title}</div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteReportRecord(r.id).then(() => refreshWorkspace());
                    }}
                    className="text-slate-400 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {r.audienceType.replace(/_/g, ' ')} · {r.language.toUpperCase()}
                  {r.isOutdated ? ' · Outdated' : ''}
                </div>
              </div>
            ))}
          </div>

          {/* Complete Editable Report Canvas */}
          {activeReport && (
            <div className="lg:col-span-9 space-y-4">
              {activeReport.isOutdated && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{t.common.outdatedWarning}</span>
                </div>
              )}

              {/* Editor Toolbar */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setEditorMode('preview')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        editorMode === 'preview'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorMode('edit')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        editorMode === 'edit'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{t.decisions.edit}</span>
                    </button>
                  </div>

                  {editorMode === 'edit' && (
                    <button
                      onClick={addCustomSection}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t.reports.addSection}</span>
                    </button>
                  )}
                  <button
                    onClick={() => void handleSaveReportEdits()}
                    disabled={savingEdit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingEdit ? t.common.loading : t.reports.saveChanges}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => void handleExportPdf()}
                    disabled={exportingPdf}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{exportingPdf ? t.common.loading : t.common.exportPdf}</span>
                  </button>
                  <button
                    onClick={() => void handleExportExcel()}
                    disabled={exportingExcel}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-emerald-600/40 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{exportingExcel ? t.common.loading : t.common.exportExcel}</span>
                  </button>
                  <button
                    onClick={() => void handleExportPptx()}
                    disabled={exportingPptx}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-indigo-600/40 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 whitespace-nowrap"
                  >
                    <Presentation className="w-3.5 h-3.5" />
                    <span>{exportingPptx ? t.common.loading : t.common.exportPptx}</span>
                  </button>
                </div>
              </div>

              {/* Optional Cover Page Editor Panel */}
              {editorMode === 'edit' && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(draftCoverPage.enabled)}
                      onChange={(e) =>
                        setDraftCoverPage((prev) => ({ ...prev, enabled: e.target.checked }))
                      }
                    />
                    <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>{t.reports.coverPageToggle}</span>
                  </label>
                  {draftCoverPage.enabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{t.reports.coverPageTitle}</label>
                        <input
                          type="text"
                          value={draftCoverPage.title || ''}
                          onChange={(e) =>
                            setDraftCoverPage((prev) => ({ ...prev, title: e.target.value }))
                          }
                          placeholder={draftTitle}
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{t.reports.coverPageSubtitle}</label>
                        <input
                          type="text"
                          value={draftCoverPage.subtitle || ''}
                          onChange={(e) =>
                            setDraftCoverPage((prev) => ({ ...prev, subtitle: e.target.value }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{t.reports.coverOrganization}</label>
                        <input
                          type="text"
                          value={draftCoverPage.organization || ''}
                          onChange={(e) =>
                            setDraftCoverPage((prev) => ({ ...prev, organization: e.target.value }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{t.reports.coverAuthorName}</label>
                        <input
                          type="text"
                          value={draftCoverPage.authorName || ''}
                          onChange={(e) =>
                            setDraftCoverPage((prev) => ({ ...prev, authorName: e.target.value }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{t.reports.coverAuthorRole}</label>
                        <input
                          type="text"
                          value={draftCoverPage.authorRole || ''}
                          onChange={(e) =>
                            setDraftCoverPage((prev) => ({ ...prev, authorRole: e.target.value }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{t.reports.coverPreparedFor}</label>
                        <input
                          type="text"
                          value={draftCoverPage.preparedFor || ''}
                          onChange={(e) =>
                            setDraftCoverPage((prev) => ({ ...prev, preparedFor: e.target.value }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{t.reports.coverDateText}</label>
                        <input
                          type="text"
                          value={draftCoverPage.dateText || ''}
                          onChange={(e) =>
                            setDraftCoverPage((prev) => ({ ...prev, dateText: e.target.value }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium mb-1">{t.reports.coverNotes}</label>
                        <input
                          type="text"
                          value={draftCoverPage.notes || ''}
                          onChange={(e) =>
                            setDraftCoverPage((prev) => ({ ...prev, notes: e.target.value }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Branded Executive Document Canvas respecting Report Language RTL/LTR */}
              <div
                ref={previewContainerRef}
                dir={isRtlLanguage(activeReport.language) ? 'rtl' : 'ltr'}
                lang={activeReport.language}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm"
              >
                {/* Dedicated Personalized Cover Page Sheet (when enabled) */}
                {draftCoverPage.enabled && (
                  <div className="bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 text-white p-8 sm:p-10 border-b-4 border-blue-500 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-blue-300 font-semibold uppercase tracking-wider">
                      <span>{draftCoverPage.organization || 'INSIGHT BRIDGE'}</span>
                      <span>{draftCoverPage.dateText || draftPeriod}</span>
                    </div>
                    <div className="space-y-2 py-4 border-s-4 border-blue-400 ps-5">
                      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                        {draftCoverPage.title?.trim() || draftTitle}
                      </h2>
                      {draftCoverPage.subtitle?.trim() && (
                        <p className="text-sm sm:text-base text-slate-300">
                          {draftCoverPage.subtitle}
                        </p>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/15 text-xs">
                      {(draftCoverPage.authorName || draftCoverPage.authorRole) && (
                        <div>
                          <div className="text-slate-400 uppercase tracking-wider text-[10px] font-semibold">
                            {t.reports.coverAuthorName}
                          </div>
                          <div className="font-semibold text-white mt-0.5">
                            {draftCoverPage.authorName}
                          </div>
                          {draftCoverPage.authorRole && (
                            <div className="text-slate-300">{draftCoverPage.authorRole}</div>
                          )}
                        </div>
                      )}
                      {draftCoverPage.preparedFor && (
                        <div>
                          <div className="text-slate-400 uppercase tracking-wider text-[10px] font-semibold">
                            {t.reports.coverPreparedFor}
                          </div>
                          <div className="font-semibold text-white mt-0.5">
                            {draftCoverPage.preparedFor}
                          </div>
                        </div>
                      )}
                      <div>
                        <div className="text-slate-400 uppercase tracking-wider text-[10px] font-semibold">
                          {t.reports.reportingPeriod}
                        </div>
                        <div className="font-semibold text-white mt-0.5">
                          {draftPeriod || 'Snapshot'} · {activeReport.audienceType.replace(/_/g, ' ')}
                        </div>
                      </div>
                    </div>
                    {draftCoverPage.notes?.trim() && (
                      <div className="text-xs text-slate-300 pt-2 border-t border-white/10">
                        {draftCoverPage.notes}
                      </div>
                    )}
                  </div>
                )}

                {/* Hero Navy & Indigo Executive Cover Header */}
                <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 text-white p-6 sm:p-8 space-y-3 border-b-4 border-blue-500">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-blue-500/20 text-blue-200 border border-blue-400/30">
                      INSIGHT BRIDGE · DECISION INTELLIGENCE
                    </span>
                    <span className="text-[11px] font-mono text-slate-300 uppercase">
                      {activeReport.detailLevel} · {activeReport.language.toUpperCase()}
                    </span>
                  </div>

                  {editorMode === 'edit' ? (
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      className="w-full text-xl sm:text-2xl font-bold bg-white/10 text-white placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-400 rounded-lg px-3 py-1.5"
                    />
                  ) : (
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                      {draftTitle}
                    </h2>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200 pt-1">
                    <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15 font-medium capitalize">
                      {activeReport.audienceType.replace(/_/g, ' ')}
                    </span>
                    {editorMode === 'edit' ? (
                      <input
                        type="text"
                        value={draftPeriod}
                        onChange={(e) => setDraftPeriod(e.target.value)}
                        placeholder="Reporting period"
                        className="px-2.5 py-1 rounded-md bg-white/10 border border-white/20 text-white placeholder-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-400"
                      />
                    ) : (
                      <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15">
                        {draftPeriod || 'Snapshot'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Color-Coded Sections */}
                <div className="p-6 space-y-5">
                  {draftSections.map((sec, idx) => {
                    const viz = sec.chartVisualizationId
                      ? visualizations.find((v) => v.id === sec.chartVisualizationId)
                      : null;
                    const vizRender = viz
                      ? computeChartRenderData(
                          viz,
                          activeReportChartContext.rows,
                          activeReportChartContext.columns
                        )
                      : null;
                    const hasRenderableChart = Boolean(viz && vizRender?.hasData);
                    const accent = getSectionAccent(sec.type);

                    return (
                      <div
                        key={sec.id}
                        className={`rounded-xl border border-slate-200 dark:border-slate-800 ${accent.border} overflow-hidden bg-white dark:bg-slate-900`}
                      >
                        <div className={`px-4 py-3 ${accent.headerBg} flex items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-800`}>
                          <div className="flex items-center gap-2.5 flex-1 min-w-0">
                            <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold shrink-0 ${accent.badge}`}>
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            {editorMode === 'edit' ? (
                              <input
                                type="text"
                                value={sec.heading}
                                onChange={(e) =>
                                  setDraftSections((prev) =>
                                    prev.map((s, i) =>
                                      i === idx ? { ...s, heading: e.target.value } : s
                                    )
                                  )
                                }
                                className="flex-1 text-base font-bold bg-white/80 dark:bg-slate-900/80 focus:outline-none focus:ring-1 focus:ring-blue-600 rounded px-2 py-0.5"
                              />
                            ) : (
                              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                                {sec.heading}
                              </h3>
                            )}
                          </div>

                          {editorMode === 'edit' && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => moveSection(idx, -1)}
                                disabled={idx === 0}
                                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => moveSection(idx, 1)}
                                disabled={idx === draftSections.length - 1}
                                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() =>
                                  setDraftSections((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="p-1 text-slate-500 hover:text-rose-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="p-4 space-y-4">
                          {editorMode === 'edit' ? (
                            <textarea
                              rows={4}
                              value={sec.body}
                              onChange={(e) =>
                                setDraftSections((prev) =>
                                  prev.map((s, i) =>
                                    i === idx ? { ...s, body: e.target.value } : s
                                  )
                                )
                              }
                              className="w-full text-sm leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 focus:outline-none focus:ring-1 focus:ring-blue-600"
                            />
                          ) : (
                            sec.body && (
                              <div className="text-sm leading-7 text-slate-700 dark:text-slate-200 whitespace-pre-line">
                                {sec.body}
                              </div>
                            )
                          )}

                          {sec.tableHeaders && sec.tableHeaders.length > 0 && sec.tableRows && sec.tableRows.length > 0 && (
                            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                              <table className="w-full text-xs">
                                <thead className="bg-slate-800 text-white">
                                  <tr>
                                    {sec.tableHeaders.map((h, hIdx) => (
                                      <th key={hIdx} className="px-3.5 py-2.5 text-start font-semibold whitespace-nowrap">
                                        {h}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                                  {sec.tableRows.map((row, rIdx) => (
                                    <tr
                                      key={rIdx}
                                      className="even:bg-slate-50/90 dark:even:bg-slate-800/40 hover:bg-blue-50/40 dark:hover:bg-blue-950/20"
                                    >
                                      {(Array.isArray(row) ? row : []).map((cell, cIdx) => (
                                        <td key={cIdx} className="px-3 py-2 text-slate-700 dark:text-slate-200">
                                          {editorMode === 'edit' ? (
                                            <input
                                              value={String(cell ?? '')}
                                              onChange={(e) => {
                                                const nextVal = e.target.value;
                                                setDraftSections((prev) =>
                                                  prev.map((s, sIdx) => {
                                                    if (sIdx !== idx || !s.tableRows) return s;
                                                    const nextRows = s.tableRows.map((tr, trIdx) =>
                                                      trIdx === rIdx
                                                        ? tr.map((td, tdIdx) =>
                                                            tdIdx === cIdx ? nextVal : td
                                                          )
                                                        : tr
                                                    );
                                                    return { ...s, tableRows: nextRows };
                                                  })
                                                );
                                              }}
                                              className="w-full bg-transparent px-1 py-0.5 focus:outline-none focus:ring-1 focus:ring-blue-600 rounded"
                                            />
                                          ) : (
                                            <span>{String(cell ?? '—')}</span>
                                          )}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {hasRenderableChart && viz && (
                            <div
                              data-report-chart-id={viz.id}
                              className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                            >
                              <ChartRenderer
                                spec={viz}
                                rows={activeReportChartContext.rows}
                                columns={activeReportChartContext.columns}
                                height={220}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
