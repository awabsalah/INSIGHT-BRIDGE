import PptxGenJS from 'pptxgenjs';
import { isRtlLanguage } from '../i18n/translations';
import { captureChartSvgs } from './chartCapture';
import type { ReportRecord, ReportSection } from '../shared/types';

interface SlideSectionTheme {
  accentHex: string;
  tintHex: string;
  labelEn: string;
  labelAr: string;
}

function getSlideTheme(type: ReportSection['type']): SlideSectionTheme {
  switch (type) {
    case 'executive_summary':
      return {
        accentHex: '1D4ED8',
        tintHex: 'EFF6FF',
        labelEn: 'EXECUTIVE BRIEF',
        labelAr: 'الملخص التنفيذي',
      };
    case 'kpis':
      return {
        accentHex: '4338CA',
        tintHex: 'EEF2FF',
        labelEn: 'KPIs & METRICS',
        labelAr: 'المؤشرات الرئيسية',
      };
    case 'key_findings':
      return {
        accentHex: '0284C7',
        tintHex: 'F0F9FF',
        labelEn: 'KEY FINDINGS',
        labelAr: 'أبرز النتائج',
      };
    case 'comparisons':
      return {
        accentHex: '6D28D9',
        tintHex: 'F5F3FF',
        labelEn: 'COMPARISONS',
        labelAr: 'المقارنات',
      };
    case 'risks':
      return {
        accentHex: 'E11D48',
        tintHex: 'FFF1F2',
        labelEn: 'RISKS & ALERTS',
        labelAr: 'المخاطر والتنبيهات',
      };
    case 'opportunities':
      return {
        accentHex: '059669',
        tintHex: 'ECFDF5',
        labelEn: 'OPPORTUNITIES',
        labelAr: 'الفرص',
      };
    case 'recommendations':
      return {
        accentHex: '0D9488',
        tintHex: 'F0FDFA',
        labelEn: 'RECOMMENDATIONS',
        labelAr: 'التوصيات',
      };
    case 'chart':
      return {
        accentHex: '2563EB',
        tintHex: 'EFF6FF',
        labelEn: 'VISUAL INSIGHT',
        labelAr: 'الرسم البياني',
      };
    default:
      return {
        accentHex: '334155',
        tintHex: 'F8FAFC',
        labelEn: 'INSIGHT SECTION',
        labelAr: 'ملخص وتحليل',
      };
  }
}

function splitLongTextForSlides(text: string, maxChars = 950): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const paragraphs = clean.split(/\r?\n+/);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if (!para.trim()) continue;
    if ((current + '\n\n' + para).length > maxChars && current) {
      chunks.push(current.trim());
      current = para;
    } else {
      current = current ? `${current}\n\n${para}` : para;
    }
  }
  if (current.trim()) {
    chunks.push(current.trim());
  }

  // Fallback hard wrap if a single paragraph exceeded maxChars
  const finalChunks: string[] = [];
  for (const c of chunks) {
    if (c.length <= maxChars) {
      finalChunks.push(c);
    } else {
      for (let i = 0; i < c.length; i += maxChars) {
        finalChunks.push(c.slice(i, i + maxChars));
      }
    }
  }
  return finalChunks;
}

export async function exportReportToPptx(
  report: ReportRecord,
  previewContainerEl: HTMLElement | null
): Promise<void> {
  const safeName =
    report.title
      .replace(/[^a-zA-Z0-9_\-\s\u0600-\u06FF\u0900-\u097F]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'insight_bridge_presentation';

  const isRtl = isRtlLanguage(report.language);
  const align = isRtl ? 'right' : 'left';
  const fontFace =
    report.language === 'ar' || report.language === 'ur'
      ? 'Arial'
      : report.language === 'hi'
      ? 'Nirmala UI'
      : 'Calibri';

  const chartImages = await captureChartSvgs(previewContainerEl);

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9'; // 10 x 5.625 inches
  pptx.rtlMode = isRtl;
  pptx.author = 'INSIGHT BRIDGE';
  pptx.company = 'INSIGHT BRIDGE Decision Intelligence';
  pptx.title = report.title;

  const audienceLabel = report.audienceType.replace(/_/g, ' ');
  const dateLabel = new Date().toLocaleDateString(
    report.language === 'ar' ? 'ar-SA' : report.language === 'ur' ? 'ur-PK' : 'en-US'
  );

  // --- Slide 1: Executive Cover Slide (customized when user enables Cover Page) ---
  const cp = report.coverPage;
  const coverEnabled = Boolean(cp?.enabled);
  const coverTitle = coverEnabled && cp?.title?.trim() ? cp.title.trim() : report.title;
  const coverSubtitle = coverEnabled ? cp?.subtitle?.trim() || '' : '';
  const coverOrg =
    coverEnabled && cp?.organization?.trim()
      ? cp.organization.trim().toUpperCase()
      : 'INSIGHT BRIDGE  ·  DECISION INTELLIGENCE';

  const cover = pptx.addSlide();
  cover.background = { color: '0F172A' };

  // Side Cobalt Accent Stripe (Right edge for RTL, Left edge for LTR)
  cover.addShape(pptx.ShapeType.rect, {
    x: isRtl ? 9.82 : 0,
    y: 0,
    w: 0.18,
    h: 5.625,
    fill: { color: '2563EB' },
    line: { color: '2563EB', width: 0 },
  });

  // Top subtle accent bar
  cover.addShape(pptx.ShapeType.rect, {
    x: 0.65,
    y: 0.58,
    w: 8.7,
    h: 0.04,
    fill: { color: '1E3A8A' },
    line: { color: '1E3A8A', width: 0 },
  });

  cover.addText(coverOrg, {
    x: 0.65,
    y: 0.72,
    w: 8.7,
    h: 0.34,
    fontSize: 11,
    bold: true,
    color: '93C5FD',
    fontFace,
    align,
    rtlMode: isRtl,
  });

  cover.addText(coverTitle, {
    x: 0.65,
    y: coverSubtitle ? 1.15 : 1.45,
    w: 8.7,
    h: coverSubtitle ? 1.45 : 1.85,
    fontSize: 28,
    bold: true,
    color: 'FFFFFF',
    fontFace,
    align,
    valign: 'middle',
    rtlMode: isRtl,
  });

  if (coverSubtitle) {
    cover.addText(coverSubtitle, {
      x: 0.65,
      y: 2.65,
      w: 8.7,
      h: 0.75,
      fontSize: 15,
      color: 'CBD5E1',
      fontFace,
      align,
      valign: 'top',
      rtlMode: isRtl,
    });
  }

  // Metadata card at bottom of cover
  const hasCustomAuthor =
    coverEnabled &&
    Boolean(cp?.authorName?.trim() || cp?.authorRole?.trim() || cp?.preparedFor?.trim() || cp?.notes?.trim());

  cover.addShape(pptx.ShapeType.roundRect, {
    x: 0.65,
    y: hasCustomAuthor ? 3.58 : 3.9,
    w: 8.7,
    h: hasCustomAuthor ? 1.42 : 0.95,
    rectRadius: 0.08,
    fill: { color: '1E293B' },
    line: { color: '334155', width: 1 },
  });

  if (hasCustomAuthor) {
    const line1Parts = [
      cp?.authorName?.trim()
        ? `${cp.authorName.trim()}${cp?.authorRole?.trim() ? ` (${cp.authorRole.trim()})` : ''}`
        : cp?.authorRole?.trim() || '',
      cp?.preparedFor?.trim() ? `For: ${cp.preparedFor.trim()}` : '',
      cp?.dateText?.trim() || report.reportingPeriod || dateLabel,
    ].filter(Boolean);
    const metaText = `${line1Parts.join('   ·   ')}${
      cp?.notes?.trim() ? `\n${cp.notes.trim().slice(0, 180)}` : ''
    }`;

    cover.addText(metaText, {
      x: 0.85,
      y: 3.7,
      w: 8.3,
      h: 1.18,
      fontSize: 12,
      color: 'E2E8F0',
      fontFace,
      align,
      valign: 'middle',
      rtlMode: isRtl,
    });
  } else {
    cover.addText(
      `${audienceLabel}   ·   ${coverEnabled && cp?.dateText?.trim() ? cp.dateText.trim() : report.reportingPeriod || 'Snapshot'}   ·   ${report.detailLevel.toUpperCase()}   ·   ${dateLabel}`,
      {
        x: 0.85,
        y: 4.05,
        w: 8.3,
        h: 0.65,
        fontSize: 13,
        color: 'E2E8F0',
        fontFace,
        align,
        valign: 'middle',
        rtlMode: isRtl,
      }
    );
  }

  // Slide counter tracking
  let slideNumber = 1;

  const createContentSlide = (
    secIdx: number,
    sec: ReportSection,
    subtitleSuffix?: string
  ) => {
    slideNumber++;
    const theme = getSlideTheme(sec.type);
    const slide = pptx.addSlide();
    slide.background = { color: 'FFFFFF' };

    // Top thin accent bar
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 10,
      h: 0.08,
      fill: { color: theme.accentHex },
      line: { color: theme.accentHex, width: 0 },
    });

    // Section header tinted band
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.55,
      y: 0.3,
      w: 8.9,
      h: 0.82,
      rectRadius: 0.06,
      fill: { color: theme.tintHex },
      line: { color: 'E2E8F0', width: 0.75 },
    });

    // Edge accent marker inside header card
    slide.addShape(pptx.ShapeType.rect, {
      x: isRtl ? 9.37 : 0.55,
      y: 0.3,
      w: 0.08,
      h: 0.82,
      fill: { color: theme.accentHex },
      line: { color: theme.accentHex, width: 0 },
    });

    const catText = `${String(secIdx + 1).padStart(2, '0')} · ${
      report.language === 'ar' ? theme.labelAr : theme.labelEn
    }${subtitleSuffix ? ` (${subtitleSuffix})` : ''}`;

    slide.addText(catText, {
      x: 0.78,
      y: 0.34,
      w: 8.44,
      h: 0.24,
      fontSize: 9.5,
      bold: true,
      color: theme.accentHex,
      fontFace,
      align,
      rtlMode: isRtl,
    });

    slide.addText(sec.heading, {
      x: 0.78,
      y: 0.58,
      w: 8.44,
      h: 0.46,
      fontSize: 18,
      bold: true,
      color: '0F172A',
      fontFace,
      align,
      valign: 'middle',
      rtlMode: isRtl,
    });

    // Footer divider & slide number
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.55,
      y: 5.2,
      w: 8.9,
      h: 0.015,
      fill: { color: 'E2E8F0' },
      line: { color: 'E2E8F0', width: 0 },
    });
    slide.addText(`INSIGHT BRIDGE · ${report.title.slice(0, 55)}`, {
      x: 0.55,
      y: 5.25,
      w: 6.5,
      h: 0.25,
      fontSize: 8.5,
      color: '64748B',
      fontFace,
      align: 'left',
    });
    slide.addText(`${slideNumber}`, {
      x: 8.5,
      y: 5.25,
      w: 0.95,
      h: 0.25,
      fontSize: 8.5,
      bold: true,
      color: '64748B',
      fontFace,
      align: 'right',
    });

    return slide;
  };

  // --- Content Slides for Each Report Section ---
  for (let secIdx = 0; secIdx < report.sections.length; secIdx++) {
    const sec = report.sections[secIdx];
    const hasChart = Boolean(sec.chartVisualizationId && chartImages.has(sec.chartVisualizationId));
    const hasTable = Boolean(sec.tableHeaders?.length && sec.tableRows?.length);
    const bodyChunks = splitLongTextForSlides(sec.body || '', hasChart || hasTable ? 480 : 950);

    // Chart + optional short caption on one dedicated clean slide
    if (hasChart) {
      const slide = createContentSlide(secIdx, sec);
      let imgY = 1.3;
      if (bodyChunks[0]) {
        slide.addText(bodyChunks[0], {
          x: 0.6,
          y: 1.24,
          w: 8.8,
          h: 0.72,
          fontSize: 11.5,
          color: '334155',
          fontFace,
          align,
          valign: 'top',
          rtlMode: isRtl,
        });
        imgY = 2.02;
      }

      const imgH = 5.05 - imgY;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.6,
        y: imgY,
        w: 8.8,
        h: imgH,
        rectRadius: 0.05,
        fill: { color: 'FFFFFF' },
        line: { color: 'CBD5E1', width: 1 },
      });
      slide.addImage({
        data: chartImages.get(sec.chartVisualizationId!)!,
        x: 0.72,
        y: imgY + 0.08,
        w: 8.56,
        h: imgH - 0.16,
      });

      // Extra text chunks if body was very long
      for (let cIdx = 1; cIdx < bodyChunks.length; cIdx++) {
        const extra = createContentSlide(secIdx, sec, `${cIdx + 1}`);
        extra.addText(bodyChunks[cIdx], {
          x: 0.65,
          y: 1.32,
          w: 8.7,
          h: 3.7,
          fontSize: 13.5,
          color: '1E293B',
          fontFace,
          align,
          valign: 'top',
          rtlMode: isRtl,
        });
      }
      continue;
    }

    // Body prose slides (if any text exists)
    if (bodyChunks.length > 0 && !hasTable) {
      bodyChunks.forEach((chunk, cIdx) => {
        const slide = createContentSlide(
          secIdx,
          sec,
          bodyChunks.length > 1 ? `${cIdx + 1}/${bodyChunks.length}` : undefined
        );
        slide.addText(chunk, {
          x: 0.65,
          y: 1.32,
          w: 8.7,
          h: 3.72,
          fontSize: 14,
          color: '1E293B',
          fontFace,
          align,
          valign: 'top',
          lineSpacingMultiple: 1.25,
          rtlMode: isRtl,
        });
      });
      continue;
    }

    // Table slide(s) (with optional narrative summary at top of first slide)
    if (hasTable && sec.tableHeaders && sec.tableRows) {
      const rowsPerPage = bodyChunks[0] ? 7 : 9;
      const totalRows = sec.tableRows.length;
      const totalPages = Math.max(1, Math.ceil(totalRows / rowsPerPage));

      for (let p = 0; p < totalPages; p++) {
        const slide = createContentSlide(
          secIdx,
          sec,
          totalPages > 1 ? `${p + 1}/${totalPages}` : undefined
        );
        let tableY = 1.32;

        if (p === 0 && bodyChunks[0]) {
          slide.addText(bodyChunks[0], {
            x: 0.6,
            y: 1.24,
            w: 8.8,
            h: 0.9,
            fontSize: 11.5,
            color: '334155',
            fontFace,
            align,
            valign: 'top',
            rtlMode: isRtl,
          });
          tableY = 2.22;
        }

        const sliceRows = sec.tableRows.slice(p * rowsPerPage, (p + 1) * rowsPerPage);
        const colCount = Math.max(1, sec.tableHeaders.length);
        const tableW = 8.8;
        const colW = Array.from({ length: colCount }, () => Number((tableW / colCount).toFixed(2)));

        const headerCells = sec.tableHeaders.map((h) => ({
          text: String(h ?? ''),
          options: {
            bold: true,
            fill: { color: '1E293B' },
            color: 'FFFFFF',
            align: align as 'left' | 'right',
            valign: 'middle' as const,
            fontSize: 10,
            fontFace,
          },
        }));

        const dataCells = sliceRows.map((row, rIdx) => {
          const arr = Array.isArray(row) ? row : [];
          return sec.tableHeaders!.map((_, cIdx) => ({
            text: String(arr[cIdx] ?? '—'),
            options: {
              fill: { color: rIdx % 2 === 1 ? 'F8FAFC' : 'FFFFFF' },
              color: '1E293B',
              align: align as 'left' | 'right',
              valign: 'middle' as const,
              fontSize: 9.5,
              fontFace,
            },
          }));
        });

        slide.addTable([headerCells, ...dataCells], {
          x: 0.6,
          y: tableY,
          w: tableW,
          colW,
          border: { pt: 0.75, color: 'E2E8F0' },
          autoPage: false,
        });
      }
      continue;
    }

    // Empty body fallback slide
    const slide = createContentSlide(secIdx, sec);
    slide.addText('—', {
      x: 0.65,
      y: 1.4,
      w: 8.7,
      h: 1,
      fontSize: 14,
      color: '64748B',
      fontFace,
      align,
    });
  }

  // --- Final Closing Slide ---
  const closing = pptx.addSlide();
  closing.background = { color: '0F172A' };
  closing.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 5.45,
    w: 10,
    h: 0.175,
    fill: { color: '2563EB' },
    line: { color: '2563EB', width: 0 },
  });
  closing.addText('INSIGHT BRIDGE', {
    x: 1,
    y: 1.9,
    w: 8,
    h: 0.7,
    fontSize: 28,
    bold: true,
    color: 'FFFFFF',
    fontFace,
    align: 'center',
  });
  closing.addText('From Raw Data to Meaningful Insights and Better Decisions.', {
    x: 1,
    y: 2.65,
    w: 8,
    h: 0.5,
    fontSize: 14,
    color: '93C5FD',
    fontFace,
    align: 'center',
  });

  await pptx.writeFile({ fileName: `${safeName}.pptx` });
}
