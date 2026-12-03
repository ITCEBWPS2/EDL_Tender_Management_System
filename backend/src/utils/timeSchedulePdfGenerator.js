const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const {
  createDefaultTimeSchedule,
  normalizeTimeScheduleInput,
  recalculateTimeSchedule,
  normalizeIsoDate
} = require('../config/timeScheduleConfig');

const MM_TO_PT = 2.83465;
const MARGIN_TOP = Math.round(16 * MM_TO_PT);    // ~45 pt
const MARGIN_BOTTOM = Math.round(22 * MM_TO_PT); // ~62 pt (clear gap above 24 pt border)
const MARGIN_LR = Math.round(20 * MM_TO_PT);     // ~57 pt

const PDF_ACTIVITY_LABELS = {
  1: '1. Initiation of Bid',
  2: '2.Preparation of Draft Bid Document & TEC appointment',
  3: '3. Review the draft bid document by TEC (if necessary)',
  4: '4. Approval for draft bid document (if necessary)',
  5: '5. Publishing of Bid/ Sending Letters to Suppliers',
  6: '6. Closing of Bid (an extra week in case of extension)',
  7: '7.TEC forwarding',
  8: '8. TEC Evaluation (for clarification)',
  9: '9. Determination of PPC approval',
  10: '10.Issuing letter of award',
  11: '11.Submission of Performance Bond',
  12: '12. Signing Contract / Delivery Date'
};

function formatDotDate(val) {
  const iso = normalizeIsoDate(val);
  if (!iso) return '..........';
  return iso.replace(/-/g, '.');
}

/**
 * Generates a portrait A4 PDF buffer matching the Excel-printed Time Schedule layout,
 * single-line activities, 10.5 pt schedule body, borderless columns, and 1-page fit.
 */
function generateTimeSchedulePdf(data = {}) {
  return new Promise((resolve, reject) => {
    try {
      const PAGE_W = 595.28; // A4 width, also fits Letter (612)
      const PAGE_H = 792;    // Letter height, also fits A4 (841.89)
      const doc = new PDFDocument({
        size: [PAGE_W, PAGE_H],
        margin: 0,
        autoFirstPage: true
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = PAGE_W;
      const pageHeight = PAGE_H;
      const contentWidth = pageWidth - MARGIN_LR * 2; // ~481 pt
      const BORDER_MARGIN = 30;
      const HEADER_TOP_OFFSET = 60;

      const tenderNumber = String(data.tenderNumber || '').trim();
      const description = String(data.description || '').trim();
      const isVeryLongDesc = description.length > 220;

      const rawSchedule = data.timeSchedule
        ? normalizeTimeScheduleInput(data.timeSchedule)
        : createDefaultTimeSchedule();
      const schedule = recalculateTimeSchedule(rawSchedule);

      const HEADER_TITLE_Y = 62;
      const FONT_SIZE = 11;
      const LOGO_TITLE_GAP = 16;
      const titleFontSize = FONT_SIZE;

      const title1 = 'Electricity Distribution Lanka (Pvt)Ltd- Western Province South II';
      const title2 = `Time Schedule of Bid No ${tenderNumber}`;

      doc.font('Times-Bold').fontSize(titleFontSize);
      const t1W = doc.widthOfString(title1);
      const titleWidth = t1W + 4;

      const titleLineGap = 17;
      const titleLine2Y = HEADER_TITLE_Y + titleLineGap;
      const line2H = doc.heightOfString(title2, { width: titleWidth });
      const titleTop = HEADER_TITLE_Y;
      const titleBottom = titleLine2Y + line2H;
      const titleBlockH = titleBottom - titleTop;
      const titleCenterY = (titleTop + titleBottom) / 2;
      const LOGO_HEIGHT = titleBlockH * 1.15;

      const logoPath = path.join(__dirname, '../../assets/edl-logo-trimmed.png');
      let logoImg = null;
      let logoWidth = 80;
      try {
        if (fs.existsSync(logoPath)) {
          logoImg = doc.openImage(logoPath);
          logoWidth = LOGO_HEIGHT * (logoImg.width / logoImg.height);
        } else {
          console.error('EDL logo NOT FOUND at ' + logoPath);
        }
      } catch (logoErr) {
        console.error('[timeSchedulePdfGenerator] Failed to open logo:', logoErr);
      }

      const blockWidth = logoWidth + LOGO_TITLE_GAP + t1W;
      const startX = (pageWidth - blockWidth) / 2;
      const logoX = startX;
      const titleX = startX + logoWidth + LOGO_TITLE_GAP;

      // Draw trimmed EDL logo FIRST so nothing white is painted over the text
      if (logoImg) {
        const logoY = Math.max(BORDER_MARGIN + 12, titleCenterY - LOGO_HEIGHT / 2);
        doc.image(logoImg, logoX, logoY, { height: LOGO_HEIGHT });
      }

      // Draw centered bold header lines inside the title area to the right of the logo
      doc.font('Times-Bold').fontSize(titleFontSize).fillColor('#000000');
      doc.text(title1, titleX, HEADER_TITLE_Y, {
        width: titleWidth,
        align: 'center',
        lineBreak: false
      });
      doc.text(title2, titleX, titleLine2Y, {
        width: titleWidth,
        align: 'center',
        lineBreak: false
      });
      doc.y = titleLine2Y + titleFontSize * 1.2;

      // Keep content below header at its previous position (+8 pt gap to compensate for header moving up)
      let y = Math.max(doc.y + 50, 110);

      // Bid Description borderless 3-column layout (12 pt bold)
      const labelW = 110;
      const colonW = 12;
      const descW = contentWidth - labelW - colonW;

      doc.font('Times-Bold').fontSize(FONT_SIZE);
      doc.text('Bid Description', MARGIN_LR, y, { width: labelW });
      doc.text(':', MARGIN_LR + labelW, y, { width: colonW, align: 'center' });
      if (description) {
        doc.text(description, MARGIN_LR + labelW + colonW, y, { width: descW });
      }

      const descH = description ? doc.heightOfString(description, { width: descW }) : 24;
      y += Math.max(24, descH) + 16;

      // "Bid Time Schedule:" label (12 pt regular, 14.4 pt height, 8 pt gap above)
      const LABEL_TO_TABLE_GAP = 12;
      y += 8;
      doc.font('Times-Roman').fontSize(FONT_SIZE);
      doc.text('Bid Time Schedule:', MARGIN_LR, y, { width: contentWidth });
      y += 14.4 + LABEL_TO_TABLE_GAP;

      // 4-column borderless layout with explicit COL_GAP between Duration, Expected, and Actual columns
      const COL_GAP = 16;
      const w1 = Math.round(contentWidth * 0.10);
      const w2 = Math.round(contentWidth * 0.16);
      const w3 = Math.round(contentWidth * 0.17);
      const w0 = contentWidth - w1 - w2 - w3 - COL_GAP * 2;
      const colWidths = [w0, w1, w2, w3];

      const x0 = MARGIN_LR;
      const COL_DURATION_X = x0 + colWidths[0];
      const COL_EXPECTED_X = COL_DURATION_X + colWidths[1] + COL_GAP;
      const COL_ACTUAL_X = COL_EXPECTED_X + colWidths[2] + COL_GAP;
      const x1 = COL_DURATION_X;
      const x2 = COL_EXPECTED_X;
      const x3 = COL_ACTUAL_X;

      // Header row (10.5 pt)
      doc.font('Times-Bold').fontSize(FONT_SIZE);
      doc.text('Activity', x0, y + 12, { width: colWidths[0], align: 'center' });
      doc.text('Duration', x1, y + 6, { width: colWidths[1], align: 'center' });
      doc.font('Times-Roman').text('(Weeks)', x1, y + 19, { width: colWidths[1], align: 'center' });
      doc.font('Times-Bold');
      doc.text('Expected', x2, y, { width: colWidths[2], align: 'center' });
      doc.text('Completion', x2, y + 13, { width: colWidths[2], align: 'center' });
      doc.text('Date', x2, y + 26, { width: colWidths[2], align: 'center' });
      doc.text('Actual', x3, y, { width: colWidths[3], align: 'center' });
      doc.text('Completed', x3, y + 13, { width: colWidths[3], align: 'center' });
      doc.text('Date', x3, y + 26, { width: colWidths[3], align: 'center' });

      y += 52; // Larger gap between header row and row 1

      // 12 activity rows (10.5 pt or 10 pt for very long desc; single-line, ~28-32 pt row spacing)
      const bodyFontSize = FONT_SIZE;
      const rowH = isVeryLongDesc ? 28 : 32;
      doc.font('Times-Roman').fontSize(bodyFontSize);

      schedule.steps.forEach((step) => {
        const label = `${step.no}. ${step.activity}`;
        const dur = String(step.duration ?? 0);

        const exp = step.expectedDate || '';
        const act = (step.actualDate && String(step.actualDate).trim())
          ? String(step.actualDate).trim()
          : '-------------------';

        doc.text(label, x0, y, { width: colWidths[0], align: 'left' });
        doc.text(dur, x1, y, { width: colWidths[1], align: 'center' });
        if (exp) doc.text(exp, x2, y, { width: colWidths[2], align: 'center' });
        if (act) doc.text(act, x3, y, { width: colWidths[3], align: 'center' });

        y += rowH;
      });

      // Draw single thin black page border last so nothing covers it
      const borderX = BORDER_MARGIN;
      const borderY = BORDER_MARGIN;
      const borderW = pageWidth - BORDER_MARGIN * 2;
      const borderH = pageHeight - BORDER_MARGIN * 2;
      doc
        .save()
        .lineWidth(1)
        .strokeColor('#000000')
        .rect(borderX, borderY, borderW, borderH)
        .stroke()
        .restore();

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateTimeSchedulePdf
};
