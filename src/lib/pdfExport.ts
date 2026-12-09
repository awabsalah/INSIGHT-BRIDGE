import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { isRtlLanguage } from '../i18n/translations';
import { captureChartSvgs } from './chartCapture';
import type { ReportRecord, ReportSection } from '../shared/types';

interface SectionTheme {
  accentHex: string;
  accentRgb: [number, number, number];
  tintHex: string;
  tintRgb: [number, number, number];
  labelEn: string;
  labelAr: string;
}

function getSectionTheme(type: ReportSection['type']): SectionTheme {
  switch (type) {
    case 'executive_summary':
      return {
        accentHex: '#1D4ED8',
        accentRgb: [29, 78, 216],
        tintHex: '#EFF6FF',
        tintRgb: [239, 246, 255],
        labelEn: 'EXECUTIVE BRIEF',
        labelAr: 'الملخص التنفيذي',
      };
    case 'kpis':
      return {
        accentHex: '#4338CA',
        accentRgb: [67, 56, 202],
        tintHex: '#EEF2FF',
        tintRgb: [238, 242, 255],
        labelEn: 'KPIs & METRICS',
        labelAr: 'المؤشرات الرئيسية',
      };
    case 'key_findings':
      return {
        accentHex: '#0284C7',
        accentRgb: [2, 132, 199],
        tintHex: '#F0F9FF',
        tintRgb: [240, 249, 255],
        labelEn: 'KEY FINDINGS',
        labelAr: 'أبرز النتائج',
      };
    case 'comparisons':
      return {
        accentHex: '#6D28D9',
        accentRgb: [109, 40, 217],
        tintHex: '#F5F3FF',
        tintRgb: [245, 243, 255],
        labelEn: 'COMPARISONS',
        labelAr: 'المقارنات',
      };
    case 'risks':
      return {
        accentHex: '#E11D48',
        accentRgb: [225, 29, 72],
        tintHex: '#FFF1F2',
        tintRgb: [255, 241, 242],
        labelEn: 'RISKS & ALERTS',
        labelAr: 'المخاطر والتنبيهات',
      };
    case 'opportunities':
      return {
        accentHex: '#059669',
        accentRgb: [5, 150, 105],
        tintHex: '#ECFDF5',
        tintRgb: [236, 253, 245],
        labelEn: 'OPPORTUNITIES',
        labelAr: 'الفرص',
      };
    case 'recommendations':
      return {
        accentHex: '#0D9488',
        accentRgb: [13, 148, 136],
        tintHex: '#F0FDFA',
        tintRgb: [240, 253, 250],
        labelEn: 'RECOMMENDATIONS',
        labelAr: 'التوصيات',
      };
    case 'chart':
      return {
        accentHex: '#2563EB',
        accentRgb: [37, 99, 235],
        tintHex: '#EFF6FF',
        tintRgb: [239, 246, 255],
        labelEn: 'VISUAL INSIGHT',
        labelAr: 'الرسم البياني',
      };
    default:
      return {
        accentHex: '#334155',
        accentRgb: [51, 65, 85],
        tintHex: '#F8FAFC',
        tintRgb: [248, 250, 252],
        labelEn: 'INSIGHT SECTION',
        labelAr: 'تحليل ختامي',
      };
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}



function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Renders non-Latin (Arabic RTL, Urdu RTL, Hindi Devanagari) reports onto high-DPI A4 canvases
 * with rich executive styling, gradient cover header, color-coded section cards, and wrapped tables.
 */
async function exportShapedScriptPdf(
  report: ReportRecord,
  chartImages: Map<string, string>,
  safeFileName: string
): Promise<void> {
  const isRtl = isRtlLanguage(report.language);
  const pageW = 1240; // A4 @ 150 DPI
  const pageH = 1754;
  const margin = 80;
  const contentW = pageW - margin * 2;
  const fontFamily =
    report.language === 'hi'
      ? '"Noto Sans Devanagari", "DM Sans", sans-serif'
      : '"Noto Sans Arabic", "DM Sans", sans-serif';

  const pages: HTMLCanvasElement[] = [];

  const createPage = (isFirst: boolean) => {
    const canvas = document.createElement('canvas');
    canvas.width = pageW;
    canvas.height = pageH;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageW, pageH);

    // Subtle top accent strip on all pages
    const barGrad = ctx.createLinearGradient(0, 0, pageW, 0);
    barGrad.addColorStop(0, '#0F172A');
    barGrad.addColorStop(0.5, '#1D4ED8');
    barGrad.addColorStop(1, '#4338CA');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, 0, pageW, 10);

    if (!isFirst) {
      ctx.save();
      ctx.fillStyle = '#64748B';
      ctx.font = `600 15px ${fontFamily}`;
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = isRtl ? 'right' : 'left';
      ctx.fillText(report.title.slice(0, 65), isRtl ? pageW - margin : margin, 48);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(margin, 62);
      ctx.lineTo(pageW - margin, 62);
      ctx.stroke();
      ctx.restore();
    }

    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = isRtl ? 'right' : 'left';
    pages.push(canvas);
    return ctx;
  };

  let ctx = createPage(true);
  let y = 52;
  const xAnchor = isRtl ? pageW - margin : margin;

  // Optional Full Cover Page (Page 1) when enabled by user
  const cp = report.coverPage;
  if (cp?.enabled) {
    // Deep navy full-height editorial accent band on side
    const sideGrad = ctx.createLinearGradient(0, 0, 0, pageH);
    sideGrad.addColorStop(0, '#0F172A');
    sideGrad.addColorStop(0.55, '#1E3A8A');
    sideGrad.addColorStop(1, '#312E81');
    ctx.fillStyle = sideGrad;
    if (isRtl) {
      ctx.fillRect(pageW - 36, 0, 36, pageH);
    } else {
      ctx.fillRect(0, 0, 36, pageH);
    }

    const coverAnchor = isRtl ? pageW - margin - 20 : margin + 20;
    const coverMaxW = contentW - 40;
    let cy = 170;

    if (cp.organization?.trim()) {
      ctx.fillStyle = '#1D4ED8';
      ctx.font = `700 22px ${fontFamily}`;
      ctx.fillText(cp.organization.trim().toUpperCase(), coverAnchor, cy);
      cy += 48;
    } else {
      ctx.fillStyle = '#1D4ED8';
      ctx.font = `700 20px ${fontFamily}`;
      ctx.fillText('INSIGHT BRIDGE  ·  DECISION INTELLIGENCE', coverAnchor, cy);
      cy += 48;
    }

    // Accent bar
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(isRtl ? coverAnchor - 120 : coverAnchor, cy - 12, 120, 6);
    cy += 58;

    // Cover Title
    const coverTitleText = (cp.title?.trim() || report.title).trim();
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 44px ${fontFamily}`;
    const cTitleLines = wrapCanvasText(ctx, coverTitleText, coverMaxW);
    for (const ln of cTitleLines) {
      ctx.fillText(ln, coverAnchor, cy);
      cy += 58;
    }
    cy += 16;

    // Subtitle
    if (cp.subtitle?.trim()) {
      ctx.fillStyle = '#475569';
      ctx.font = `400 24px ${fontFamily}`;
      const subLines = wrapCanvasText(ctx, cp.subtitle.trim(), coverMaxW);
      for (const ln of subLines) {
        ctx.fillText(ln, coverAnchor, cy);
        cy += 36;
      }
      cy += 24;
    }

    // Metadata Card on Cover Page
    const cardY = Math.max(cy + 60, 860);
    const metaRows: Array<{ label: string; val: string }> = [];
    if (cp.authorName?.trim() || cp.authorRole?.trim()) {
      const lbl = report.language === 'ar' ? 'إعداد' : report.language === 'ur' ? 'تیار کردہ' : report.language === 'hi' ? 'तैयारकर्ता' : 'Prepared By';
      const val = [cp.authorName?.trim(), cp.authorRole?.trim()].filter(Boolean).join(' — ');
      metaRows.push({ label: lbl, val });
    }
    if (cp.preparedFor?.trim()) {
      const lbl = report.language === 'ar' ? 'مُقدَّم إلى' : report.language === 'ur' ? 'پیش کردہ برائے' : report.language === 'hi' ? 'प्रस्तुत' : 'Prepared For';
      metaRows.push({ label: lbl, val: cp.preparedFor.trim() });
    }
    if (cp.dateText?.trim() || report.reportingPeriod?.trim()) {
      const lbl = report.language === 'ar' ? 'التاريخ / الفترة' : report.language === 'ur' ? 'تاریخ / مدت' : report.language === 'hi' ? 'तिथि / अवधि' : 'Date / Period';
      metaRows.push({ label: lbl, val: (cp.dateText?.trim() || report.reportingPeriod || '').trim() });
    }

    if (metaRows.length > 0) {
      const cardH = 44 + metaRows.length * 64;
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, margin, cardY, contentW, cardH, 14);
      ctx.fill();
      ctx.stroke();

      let my = cardY + 52;
      for (const mr of metaRows) {
        ctx.fillStyle = '#64748B';
        ctx.font = `700 15px ${fontFamily}`;
        ctx.fillText(mr.label, isRtl ? pageW - margin - 28 : margin + 28, my);
        ctx.fillStyle = '#0F172A';
        ctx.font = `600 20px ${fontFamily}`;
        ctx.fillText(mr.val, isRtl ? pageW - margin - 28 : margin + 28, my + 28);
        my += 62;
      }

      if (cp.notes?.trim()) {
        let ny = cardY + cardH + 36;
        ctx.fillStyle = '#475569';
        ctx.font = `400 18px ${fontFamily}`;
        const nLines = wrapCanvasText(ctx, cp.notes.trim(), contentW - 40);
        for (const nl of nLines.slice(0, 6)) {
          if (ny < pageH - 120) {
            ctx.fillText(nl, coverAnchor, ny);
            ny += 28;
          }
        }
      }
    } else if (cp.notes?.trim()) {
      let ny = cardY;
      ctx.fillStyle = '#475569';
      ctx.font = `400 18px ${fontFamily}`;
      const nLines = wrapCanvasText(ctx, cp.notes.trim(), contentW - 40);
      for (const nl of nLines.slice(0, 6)) {
        if (ny < pageH - 120) {
          ctx.fillText(nl, coverAnchor, ny);
          ny += 28;
        }
      }
    }

    ctx = createPage(false);
    y = 98;
  }

  const ensureSpace = (neededH: number) => {
    if (y + neededH > pageH - 92) {
      ctx = createPage(false);
      y = 98;
    }
  };

  // --- Executive Navy & Cobalt Hero Cover Banner ---
  ctx.font = `700 32px ${fontFamily}`;
  const titleLines = wrapCanvasText(ctx, report.title, contentW - 64);
  const bannerH = 128 + titleLines.length * 44;

  const heroGrad = ctx.createLinearGradient(margin, y, pageW - margin, y + bannerH);
  heroGrad.addColorStop(0, '#0F172A');
  heroGrad.addColorStop(0.6, '#1E3A8A');
  heroGrad.addColorStop(1, '#312E81');
  ctx.fillStyle = heroGrad;
  drawRoundedRect(ctx, margin, y, contentW, bannerH, 18);
  ctx.fill();

  // Brand tag inside banner
  const innerAnchor = isRtl ? pageW - margin - 32 : margin + 32;
  ctx.fillStyle = '#93C5FD';
  ctx.font = `700 16px ${fontFamily}`;
  ctx.fillText('INSIGHT BRIDGE  ·  DECISION INTELLIGENCE', innerAnchor, y + 40);

  // Report Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 32px ${fontFamily}`;
  let titleY = y + 86;
  for (const tl of titleLines) {
    ctx.fillText(tl, innerAnchor, titleY);
    titleY += 44;
  }

  // Metadata strip inside banner bottom
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `400 18px ${fontFamily}`;
  const audienceLabel = report.audienceType.replace(/_/g, ' ');
  const dateLabel = new Date().toLocaleDateString(report.language === 'en' ? 'en-US' : 'ar-SA');
  ctx.fillText(
    `${audienceLabel}  ·  ${report.reportingPeriod || 'Snapshot'}  ·  ${report.detailLevel.toUpperCase()}  ·  ${dateLabel}`,
    innerAnchor,
    y + bannerH - 22
  );

  y += bannerH + 34;

  // --- Sections ---
  for (let secIdx = 0; secIdx < report.sections.length; secIdx++) {
    const sec = report.sections[secIdx];
    const theme = getSectionTheme(sec.type);

    ctx.font = `700 22px ${fontFamily}`;
    const headingLines = wrapCanvasText(ctx, sec.heading, contentW - 88);
    const headerBlockH = Math.max(58, headingLines.length * 32 + 26);

    ensureSpace(headerBlockH + 80);

    // Tinted section header card
    ctx.fillStyle = theme.tintHex;
    drawRoundedRect(ctx, margin, y, contentW, headerBlockH, 10);
    ctx.fill();

    // Vertical accent stripe (Right edge for RTL, Left edge for LTR)
    ctx.fillStyle = theme.accentHex;
    if (isRtl) {
      drawRoundedRect(ctx, pageW - margin - 8, y, 8, headerBlockH, 4);
    } else {
      drawRoundedRect(ctx, margin, y, 8, headerBlockH, 4);
    }
    ctx.fill();

    // Number badge + Heading
    const numStr = String(secIdx + 1).padStart(2, '0');
    const secLabel = report.language === 'ar' ? theme.labelAr : theme.labelEn;
    ctx.fillStyle = theme.accentHex;
    ctx.font = `700 13px ${fontFamily}`;
    ctx.fillText(
      `${numStr}  ·  ${secLabel}`,
      isRtl ? pageW - margin - 26 : margin + 26,
      y + 22
    );

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 22px ${fontFamily}`;
    let hy = y + 48;
    for (const hl of headingLines) {
      ctx.fillText(hl, isRtl ? pageW - margin - 26 : margin + 26, hy);
      hy += 30;
    }

    y += headerBlockH + 18;

    // Body prose
    if (sec.body && sec.body.trim()) {
      ctx.fillStyle = '#334155';
      ctx.font = `400 19px ${fontFamily}`;
      const bodyLines = wrapCanvasText(ctx, sec.body, contentW - 24);
      for (const bl of bodyLines) {
        ensureSpace(32);
        ctx.fillText(bl, isRtl ? pageW - margin - 12 : margin + 12, y);
        y += 30;
      }
      y += 14;
    }

    // Styled Multi-line Table
    if (sec.tableHeaders && sec.tableHeaders.length > 0 && sec.tableRows?.length) {
      const colCount = sec.tableHeaders.length;
      const colW = contentW / colCount;
      const cellPadX = 12;
      const cellMaxW = Math.max(40, colW - cellPadX * 2);

      // Measure header lines
      ctx.font = `700 16px ${fontFamily}`;
      const headWrapped = sec.tableHeaders.map((h) => wrapCanvasText(ctx, String(h ?? ''), cellMaxW));
      const headMaxLines = Math.max(1, ...headWrapped.map((l) => l.length));
      const headH = headMaxLines * 24 + 20;

      ensureSpace(headH + 46);

      // Draw Navy Header
      ctx.fillStyle = '#1E293B';
      drawRoundedRect(ctx, margin, y, contentW, headH, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      headWrapped.forEach((lines, i) => {
        const cellX = isRtl
          ? pageW - margin - i * colW - cellPadX
          : margin + i * colW + cellPadX;
        lines.forEach((ln, lIdx) => {
          ctx.fillText(ln, cellX, y + 26 + lIdx * 22);
        });
      });
      y += headH;

      // Draw Body Rows
      for (let rIdx = 0; rIdx < sec.tableRows.length; rIdx++) {
        const row = sec.tableRows[rIdx];
        ctx.font = `400 16px ${fontFamily}`;
        const cellWrapped = sec.tableHeaders.map((_, cIdx) =>
          wrapCanvasText(ctx, String(row[cIdx] ?? '—'), cellMaxW)
        );
        const maxLines = Math.max(1, ...cellWrapped.map((l) => l.length));
        const rowH = maxLines * 24 + 18;

        ensureSpace(rowH);

        // Zebra background
        ctx.fillStyle = rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
        ctx.fillRect(margin, y, contentW, rowH);

        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(margin, y + rowH);
        ctx.lineTo(pageW - margin, y + rowH);
        ctx.stroke();

        ctx.fillStyle = '#1E293B';
        cellWrapped.forEach((lines, i) => {
          const cellX = isRtl
            ? pageW - margin - i * colW - cellPadX
            : margin + i * colW + cellPadX;
          lines.forEach((ln, lIdx) => {
            ctx.fillText(ln, cellX, y + 24 + lIdx * 22);
          });
        });
        y += rowH;
      }
      y += 22;
    }

    // Embedded Chart Image with Frame
    if (sec.chartVisualizationId && chartImages.has(sec.chartVisualizationId)) {
      const imgData = chartImages.get(sec.chartVisualizationId)!;
      const img = new Image();
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.src = imgData;
      });
      const drawW = contentW - 24;
      const drawH = Math.min(400, (img.height / img.width) * drawW);
      ensureSpace(drawH + 36);

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, margin, y, contentW, drawH + 20, 12);
      ctx.fill();
      ctx.stroke();

      ctx.drawImage(img, margin + 12, y + 10, drawW, drawH);
      y += drawH + 38;
    }

    y += 14;
  }

  // Compile PDF with branded footers & page numbers
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((canvas, idx) => {
    const c = canvas.getContext('2d')!;
    c.strokeStyle = '#E2E8F0';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(margin, pageH - 68);
    c.lineTo(pageW - margin, pageH - 68);
    c.stroke();

    c.fillStyle = '#64748B';
    c.direction = 'ltr';
    c.font = '500 15px sans-serif';
    c.textAlign = 'left';
    c.fillText('INSIGHT BRIDGE · Confidential Analytical Report', margin, pageH - 40);
    c.textAlign = 'right';
    c.fillText(`${idx + 1} / ${pages.length}`, pageW - margin, pageH - 40);

    if (idx > 0) pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, pdfW, pdfH);
  });

  pdf.save(`${safeFileName}.pdf`);
}

export async function exportReportToPdf(
  report: ReportRecord,
  previewContainerEl: HTMLElement | null
): Promise<void> {
  const safeName =
    report.title
      .replace(/[^a-zA-Z0-9_\-\s\u0600-\u06FF\u0900-\u097F]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 60) || 'insight_bridge_report';

  const chartImages = await captureChartSvgs(previewContainerEl);

  if (report.language !== 'en') {
    await exportShapedScriptPdf(report, chartImages, safeName);
    return;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 38;

  const drawTopBar = () => {
    doc.setFillColor(29, 78, 216);
    doc.rect(0, 0, pageWidth, 5, 'F');
  };

  drawTopBar();

  // Optional Dedicated Full Cover Page (Page 1) for English PDF when enabled
  const cpEn = report.coverPage;
  if (cpEn?.enabled) {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 18, pageHeight, 'F');
    doc.setFillColor(37, 99, 235);
    doc.rect(18, 0, 4, pageHeight, 'F');

    let cy = 120;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(29, 78, 216);
    doc.text(
      (cpEn.organization?.trim() || 'INSIGHT BRIDGE · DECISION INTELLIGENCE').toUpperCase(),
      margin + 12,
      cy
    );
    cy += 18;

    doc.setFillColor(37, 99, 235);
    doc.rect(margin + 12, cy, 72, 3.5, 'F');
    cy += 38;

    const cTitle = (cpEn.title?.trim() || report.title).trim();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(26);
    doc.setTextColor(15, 23, 42);
    const cTitleLines = doc.splitTextToSize(cTitle, maxWidth - 20) as string[];
    doc.text(cTitleLines, margin + 12, cy);
    cy += cTitleLines.length * 32 + 12;

    if (cpEn.subtitle?.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      doc.setTextColor(71, 85, 105);
      const subLines = doc.splitTextToSize(cpEn.subtitle.trim(), maxWidth - 20) as string[];
      doc.text(subLines, margin + 12, cy);
      cy += subLines.length * 18 + 20;
    }

    const metaEntries: Array<{ label: string; value: string }> = [];
    if (cpEn.authorName?.trim() || cpEn.authorRole?.trim()) {
      metaEntries.push({
        label: 'PREPARED BY',
        value: [cpEn.authorName?.trim(), cpEn.authorRole?.trim()].filter(Boolean).join(' — '),
      });
    }
    if (cpEn.preparedFor?.trim()) {
      metaEntries.push({ label: 'PREPARED FOR', value: cpEn.preparedFor.trim() });
    }
    if (cpEn.dateText?.trim() || report.reportingPeriod?.trim()) {
      metaEntries.push({
        label: 'DATE / PERIOD',
        value: (cpEn.dateText?.trim() || report.reportingPeriod || '').trim(),
      });
    }

    const boxY = Math.max(cy + 40, pageHeight - 310);
    if (metaEntries.length > 0) {
      const boxH = 22 + metaEntries.length * 38;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(margin + 12, boxY, maxWidth - 12, boxH, 6, 6, 'FD');

      let my = boxY + 22;
      for (const entry of metaEntries) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        doc.text(entry.label, margin + 26, my);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text(entry.value, margin + 26, my + 14);
        my += 36;
      }

      if (cpEn.notes?.trim()) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(71, 85, 105);
        const noteLines = doc.splitTextToSize(cpEn.notes.trim(), maxWidth - 24) as string[];
        doc.text(noteLines.slice(0, 6), margin + 12, boxY + boxH + 22);
      }
    } else if (cpEn.notes?.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      const noteLines = doc.splitTextToSize(cpEn.notes.trim(), maxWidth - 24) as string[];
      doc.text(noteLines.slice(0, 6), margin + 12, boxY);
    }

    doc.addPage();
    drawTopBar();
    y = 44;
  }

  const ensureSpace = (heightNeeded: number) => {
    if (y + heightNeeded > pageHeight - 54) {
      doc.addPage();
      drawTopBar();
      y = 44;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(report.title.slice(0, 75), margin, 26);
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, 32, pageWidth - margin, 32);
    }
  };

  // Executive Gradient-like Navy Cover Header Card
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  const titleLines = doc.splitTextToSize(report.title, maxWidth - 36) as string[];
  const bannerHeight = 64 + titleLines.length * 22;

  doc.setFillColor(15, 23, 42);
  doc.roundedRect(margin, y, maxWidth, bannerHeight, 8, 8, 'F');

  // Cobalt accent stripe inside banner left
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(margin, y, 6, bannerHeight, 3, 3, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(147, 197, 253);
  doc.text('INSIGHT BRIDGE  ·  DECISION INTELLIGENCE REPORT', margin + 18, y + 22);

  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text(titleLines, margin + 18, y + 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Audience: ${report.audienceType.replace(/_/g, ' ')}   |   Period: ${report.reportingPeriod || 'Snapshot'}   |   Detail: ${report.detailLevel.toUpperCase()}`,
    margin + 18,
    y + bannerHeight - 14
  );

  y += bannerHeight + 22;

  for (let idx = 0; idx < report.sections.length; idx++) {
    const sec = report.sections[idx];
    const theme = getSectionTheme(sec.type);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    const hLines = doc.splitTextToSize(sec.heading, maxWidth - 30) as string[];
    const cardHeaderH = Math.max(34, hLines.length * 15 + 22);

    ensureSpace(cardHeaderH + 46);

    // Tinted section header card + vertical accent bar
    doc.setFillColor(...theme.tintRgb);
    doc.roundedRect(margin, y, maxWidth, cardHeaderH, 5, 5, 'F');
    doc.setFillColor(...theme.accentRgb);
    doc.roundedRect(margin, y, 4.5, cardHeaderH, 2, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...theme.accentRgb);
    doc.text(`${String(idx + 1).padStart(2, '0')} · ${theme.labelEn}`, margin + 14, y + 13);

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(hLines, margin + 14, y + 27);
    y += cardHeaderH + 10;

    if (sec.body && sec.body.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(51, 65, 85);
      const bodyLines = doc.splitTextToSize(sec.body, maxWidth - 8) as string[];
      for (const line of bodyLines) {
        ensureSpace(16);
        doc.text(line, margin + 6, y);
        y += 14.5;
      }
      y += 8;
    }

    if (sec.tableHeaders && sec.tableHeaders.length > 0 && sec.tableRows?.length) {
      ensureSpace(64);
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [sec.tableHeaders],
        body: sec.tableRows.map((r) => r.map((c) => String(c ?? ''))),
        styles: {
          fontSize: 8.5,
          cellPadding: 6,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.5,
        },
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: 255,
          fontStyle: 'bold',
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
      });
      const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
        ?.finalY;
      y = (lastY ?? y + 60) + 14;
    }

    if (sec.chartVisualizationId && chartImages.has(sec.chartVisualizationId)) {
      const imgData = chartImages.get(sec.chartVisualizationId)!;
      const imgProps = doc.getImageProperties(imgData);
      const drawW = maxWidth - 16;
      const drawH = Math.min(220, (imgProps.height / imgProps.width) * drawW);
      ensureSpace(drawH + 22);

      doc.setDrawColor(203, 213, 225);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, y, maxWidth, drawH + 14, 6, 6, 'FD');
      doc.addImage(imgData, 'PNG', margin + 8, y + 7, drawW, drawH);
      y += drawH + 24;
    }

    y += 10;
  }

  // Branded footer + Page numbers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 36, pageWidth - margin, pageHeight - 36);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('INSIGHT BRIDGE · Confidential Analytical Report', margin, pageHeight - 22);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 22, {
      align: 'right',
    });
  }

  doc.save(`${safeName}.pdf`);
}
