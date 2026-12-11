const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const {
  createDefaultTimeSchedule,
  normalizeTimeScheduleInput,
  recalculateTimeSchedule,
  formatDotDate
} = require('../config/timeScheduleConfig');

const MM_TO_PT = 2.83465;
const MARGIN_LR = Math.round(17 * MM_TO_PT); // ~48 pt

/**
 * Generates a portrait A4 PDF buffer for the official 12-activity
 * "Time Schedule of Bid" layout, Times New Roman, 1-page fit inside thin border.
 */
function generateTimeSchedulePdf(data = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4', // 595.28 x 841.89 pt
        margin: 0,
        autoFirstPage: true
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width;
      const pageHeight = doc.page.height;
      const contentWidth = pageWidth - MARGIN_LR * 2; // ~499 pt
      const BORDER_MARGIN = 30;

      const tenderNumber = String(data.tenderNumber || '').trim();
      const description = String(data.description || '').trim();
      const isVeryLongDesc = description.length > 220;

      const rawSchedule = data.timeSchedule
        ? normalizeTimeScheduleInput(data.timeSchedule)
        : createDefaultTimeSchedule();
      const schedule = recalculateTimeSchedule(rawSchedule);
      const activities = Array.isArray(schedule.activities) && schedule.activities.length > 0
        ? schedule.activities
        : (schedule.steps || []).map((s) => ({
            id: s.no,
            label: s.activity,
            weeks: s.duration,
            date: s.expectedDate,
            actualDate: s.actualDate
          }));

      const HEADER_TITLE_Y = 56;
      const FONT_SIZE = 11;
      const LOGO_TITLE_GAP = 14;
      const titleFontSize = FONT_SIZE;

      const title1 = 'Electricity Distribution Lanka (Pvt)Ltd- Western Province South II';
      const title2 = `Time Schedule of Bid No- ${tenderNumber}`;

      doc.font('Times-Bold').fontSize(titleFontSize);
      const t1W = doc.widthOfString(title1);
      const t2W = doc.widthOfString(title2);
      const titleWidth = Math.max(t1W, t2W) + 4;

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
      let logoWidth = 0;
      try {
        if (fs.existsSync(logoPath)) {
          logoImg = doc.openImage(logoPath);
          logoWidth = LOGO_HEIGHT * (logoImg.width / logoImg.height);
        }
      } catch (logoErr) {
        console.error('[timeSchedulePdfGenerator] Failed to open logo:', logoErr);
      }

      const blockWidth = (logoImg ? logoWidth + LOGO_TITLE_GAP : 0) + titleWidth;
      const startX = Math.max(MARGIN_LR, (pageWidth - blockWidth) / 2);
      const logoX = startX;
      const titleX = logoImg ? startX + logoWidth + LOGO_TITLE_GAP : startX;

      if (logoImg) {
        const logoY = Math.max(BORDER_MARGIN + 10, titleCenterY - LOGO_HEIGHT / 2);
        doc.image(logoImg, logoX, logoY, { height: LOGO_HEIGHT });
      }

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

      let y = Math.max(doc.y + 30, 114);

      // Bid Description borderless 3-column layout (11 pt bold)
      const labelW = 96;
      const colonW = 12;
      const descW = contentWidth - labelW - colonW;

      doc.font('Times-Bold').fontSize(FONT_SIZE);
      doc.text('Bid Description', MARGIN_LR, y, { width: labelW });
      doc.text(':', MARGIN_LR + labelW, y, { width: colonW, align: 'center' });
      if (description) {
        doc.text(description, MARGIN_LR + labelW + colonW, y, { width: descW });
      }

      const descH = description ? doc.heightOfString(description, { width: descW }) : 20;
      y += Math.max(20, descH) + 14;

      // "Bid Time Schedule:" label
      doc.font('Times-Roman').fontSize(FONT_SIZE);
      doc.text('Bid Time Schedule:', MARGIN_LR, y, { width: contentWidth });
      y += 22;

      // 4-column table layout
      const COL_GAP = 10;
      const w1 = 48; // Duration (Weeks)
      const w2 = 76; // Expected Completion Date
      const w3 = 76; // Actual Completed Date
      const w0 = contentWidth - w1 - w2 - w3 - COL_GAP * 2; // ~289 pt for Activity
      const colWidths = [w0, w1, w2, w3];

      const x0 = MARGIN_LR;
      const x1 = x0 + colWidths[0];
      const x2 = x1 + colWidths[1] + COL_GAP;
      const x3 = x2 + colWidths[2] + COL_GAP;

      // Table Header row
      const headerFontSize = 10.5;
      doc.font('Times-Bold').fontSize(headerFontSize);
      doc.text('Activity', x0, y + 12, { width: colWidths[0], align: 'center' });
      doc.text('Duration', x1, y + 5, { width: colWidths[1], align: 'center' });
      doc.font('Times-Roman').text('(Weeks)', x1, y + 18, { width: colWidths[1], align: 'center' });
      doc.font('Times-Bold');
      doc.text('Expected', x2, y, { width: colWidths[2], align: 'center' });
      doc.text('Completion', x2, y + 12.5, { width: colWidths[2], align: 'center' });
      doc.text('Date', x2, y + 25, { width: colWidths[2], align: 'center' });
      doc.text('Actual', x3, y, { width: colWidths[3], align: 'center' });
      doc.text('Completed', x3, y + 12.5, { width: colWidths[3], align: 'center' });
      doc.text('Date', x3, y + 25, { width: colWidths[3], align: 'center' });

      y += 46;

      // 12 activity rows (10.5 pt normal, or 10 pt for very long desc; guaranteed single A4 page fit)
      const bodyFontSize = isVeryLongDesc ? 10 : 10.5;
      const availableForRowsAndValidity = pageHeight - BORDER_MARGIN - 24 - y - 64;
      const rowH = Math.min(31, Math.max(24, Math.floor(availableForRowsAndValidity / Math.max(1, activities.length))));
      doc.font('Times-Roman').fontSize(bodyFontSize);

      activities.forEach((act) => {
        const label = `${act.id}. ${act.label}`;
        const dur = String(act.weeks ?? 0);
        const exp = act.date || '-';
        const actStr = (act.actualDate && String(act.actualDate).trim())
          ? String(act.actualDate).trim()
          : '-';

        doc.text(label, x0, y, { width: colWidths[0], align: 'left' });
        doc.text(dur, x1, y, { width: colWidths[1], align: 'center' });
        doc.text(exp, x2, y, { width: colWidths[2], align: 'center' });
        doc.text(actStr, x3, y, { width: colWidths[3], align: 'center' });

        y += rowH;
      });

      // Validity Period lines below the table (using dot format yyyy.mm.dd)
      y += 14;
      const bidValFrom = formatDotDate(schedule.bidValidity?.from || data.bidValidityFrom) || '..........';
      const bidValTo = formatDotDate(schedule.bidValidity?.to || data.bidValidityTo) || '..........';
      const secValFrom = formatDotDate(schedule.bidSecurityValidity?.from || data.bidSecurityValidityFrom) || '..........';
      const secValTo = formatDotDate(schedule.bidSecurityValidity?.to || data.bidSecurityValidityTo) || '..........';

      doc.font('Times-Bold').fontSize(bodyFontSize);
      doc.text('Bid Validity Period', x0, y, { width: colWidths[0], align: 'left' });
      doc.text(`From ${bidValFrom} to ${bidValTo}`, x1, y, { width: contentWidth - colWidths[0], align: 'left' });
      y += 20;
      doc.text('Bid Security Validity Period', x0, y, { width: colWidths[0], align: 'left' });
      doc.text(`From ${secValFrom} to ${secValTo}`, x1, y, { width: contentWidth - colWidths[0], align: 'left' });

      // Thin black page border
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
