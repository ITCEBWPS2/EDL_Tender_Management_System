const PDFDocument = require('pdfkit');
const {
  createDefaultTimeSchedule,
  normalizeTimeScheduleInput,
  recalculateTimeSchedule,
  normalizeIsoDate
} = require('../config/timeScheduleConfig');

const MM_TO_PT = 2.83465;
const MARGIN_TOP = Math.round(18 * MM_TO_PT);    // ~51 pt
const MARGIN_BOTTOM = Math.round(24 * MM_TO_PT); // ~68 pt (clear gap above 24 pt border)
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
 * Generates a portrait A4 PDF buffer matching the original printed Time Schedule of Bid
 * (single thin black page border, borderless 4-column layout, Times-Roman, 1 page).
 */
function generateTimeSchedulePdf(data = {}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'portrait',
        margins: {
          top: MARGIN_TOP,
          bottom: MARGIN_BOTTOM,
          left: MARGIN_LR,
          right: MARGIN_LR
        },
        autoFirstPage: true
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width;   // 595.28 pt
      const pageHeight = doc.page.height; // 841.89 pt
      const contentWidth = pageWidth - MARGIN_LR * 2; // ~481 pt

      // Draw single thin black page border (24 pt from page edge)
      const borderInset = 24;
      doc
        .save()
        .lineWidth(1)
        .strokeColor('#000000')
        .rect(
          borderInset,
          borderInset,
          pageWidth - borderInset * 2,
          pageHeight - borderInset * 2
        )
        .stroke()
        .restore();

      const tenderNumber = String(data.tenderNumber || '').trim();
      const description = String(data.description || '').trim();
      const isLongDesc = description.length > 140;

      const rawSchedule = data.timeSchedule
        ? normalizeTimeScheduleInput(data.timeSchedule)
        : createDefaultTimeSchedule();
      const schedule = recalculateTimeSchedule(rawSchedule);

      // Centered bold header lines (~13.5 pt)
      doc
        .font('Times-Bold')
        .fontSize(13.5)
        .fillColor('#000000')
        .text('Electricity Distribution Lanka (Pvt)Ltd- Western Province South II', MARGIN_LR, MARGIN_TOP, {
          width: contentWidth,
          align: 'center'
        });

      doc.moveDown(0.2);
      doc
        .font('Times-Bold')
        .fontSize(13.5)
        .text(`Time Schedule of Bid No ${tenderNumber}`, {
          width: contentWidth,
          align: 'center'
        });

      // Vertical gap after title (~22 pt)
      let y = doc.y + 22;

      // Bid Description borderless 3-column layout (no dots when empty; leaves ~28 pt blank space)
      const labelW = 86;
      const colonW = 14;
      const descW = contentWidth - labelW - colonW;

      doc.font('Times-Bold').fontSize(12);
      doc.text('Bid Description', MARGIN_LR, y, { width: labelW });
      doc.text(':', MARGIN_LR + labelW, y, { width: colonW, align: 'center' });
      if (description) {
        doc.text(description, MARGIN_LR + labelW + colonW, y, { width: descW });
      }

      const descH = description ? doc.heightOfString(description, { width: descW }) : 28;
      y += Math.max(24, descH) + 16;

      // "Bid Time Schedule:"
      doc.font('Times-Roman').fontSize(12);
      doc.text('Bid Time Schedule:', MARGIN_LR, y, { width: contentWidth });
      y += 20;

      // 4-column borderless layout: 46%, 12%, 22%, 20%
      const colWidths = [
        Math.round(contentWidth * 0.46),
        Math.round(contentWidth * 0.12),
        Math.round(contentWidth * 0.22),
        contentWidth - Math.round(contentWidth * 0.46) - Math.round(contentWidth * 0.12) - Math.round(contentWidth * 0.22)
      ];

      const x0 = MARGIN_LR;
      const x1 = x0 + colWidths[0];
      const x2 = x1 + colWidths[1];
      const x3 = x2 + colWidths[2];

      doc.font('Times-Bold').fontSize(11.5);
      doc.text('Activity', x0, y, { width: colWidths[0], align: 'center' });
      doc.text('Duration', x1, y, { width: colWidths[1], align: 'center' });
      doc.font('Times-Roman').text('(Weeks)', x1, y + 13, { width: colWidths[1], align: 'center' });
      doc.font('Times-Bold');
      doc.text('Expected', x2, y, { width: colWidths[2], align: 'center' });
      doc.text('Completion', x2, y + 13, { width: colWidths[2], align: 'center' });
      doc.text('Date', x2, y + 26, { width: colWidths[2], align: 'center' });
      doc.text('Actual', x3, y, { width: colWidths[3], align: 'center' });
      doc.text('Completed Date', x3, y + 13, { width: colWidths[3], align: 'center' });

      y += 44;

      // 12 activity rows (borderless, compact enough to stay well above bottom border)
      const bodyFontSize = isLongDesc ? 11 : 11.5;
      const minRowH = isLongDesc ? 20 : 22;
      doc.font('Times-Roman').fontSize(bodyFontSize);

      schedule.steps.forEach((step) => {
        const label = PDF_ACTIVITY_LABELS[step.no] || `${step.no}. ${step.activity}`;
        const dur = step.applicable ? String(step.duration ?? 0) : '-';
        const exp = !step.applicable ? '-' : (step.expectedDate || '-');
        const act = !step.applicable ? '-' : (step.actualDate || '-------------------');

        const labelH = doc.heightOfString(label, { width: colWidths[0] - 6 });
        const rowH = Math.max(minRowH, labelH + 6);

        doc.text(label, x0, y, { width: colWidths[0] - 6, align: 'left' });
        doc.text(dur, x1, y, { width: colWidths[1], align: 'center' });
        doc.text(exp, x2, y, { width: colWidths[2], align: 'center' });
        doc.text(act, x3, y, { width: colWidths[3], align: 'center' });

        y += rowH;
      });

      y += 14;

      // Validity lines aligned to start of Expected Completion Date column (x2)
      const bidValFrom = formatDotDate(schedule.bidValidity?.from || data.bidValidityFrom);
      const bidValTo = formatDotDate(schedule.bidValidity?.to || data.bidValidityTo);
      const secValFrom = formatDotDate(schedule.bidSecurityValidity?.from || data.bidSecurityValidityFrom);
      const secValTo = formatDotDate(schedule.bidSecurityValidity?.to || data.bidSecurityValidityTo);

      doc.font('Times-Bold').fontSize(12);
      doc.text('Bid Validity Period', x0, y, { width: colWidths[0] + colWidths[1] });
      doc.text(`From ${bidValFrom} to ${bidValTo}`, x2 + 8, y, { width: colWidths[2] + colWidths[3] });

      y += 18;
      doc.text('Bid Security Validity Period', x0, y, { width: colWidths[0] + colWidths[1] });
      doc.text(`From ${secValFrom} to ${secValTo}`, x2 + 8, y, { width: colWidths[2] + colWidths[3] });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateTimeSchedulePdf
};
