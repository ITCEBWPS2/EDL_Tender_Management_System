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
      const isVeryLongDesc = description.length > 220;

      const rawSchedule = data.timeSchedule
        ? normalizeTimeScheduleInput(data.timeSchedule)
        : createDefaultTimeSchedule();
      const schedule = recalculateTimeSchedule(rawSchedule);

      // Centered bold header lines (12.5 pt)
      doc
        .font('Times-Bold')
        .fontSize(12.5)
        .fillColor('#000000')
        .text('Electricity Distribution Lanka (Pvt)Ltd- Western Province South II', MARGIN_LR, MARGIN_TOP, {
          width: contentWidth,
          align: 'center'
        });

      doc.moveDown(0.2);
      doc
        .font('Times-Bold')
        .fontSize(12.5)
        .text(`Time Schedule of Bid No ${tenderNumber}`, {
          width: contentWidth,
          align: 'center'
        });

      // Vertical gap after title (~42 pt)
      let y = doc.y + 42;

      // Bid Description borderless 3-column layout (11 pt bold)
      const labelW = 78;
      const colonW = 12;
      const descW = contentWidth - labelW - colonW;

      doc.font('Times-Bold').fontSize(11);
      doc.text('Bid Description', MARGIN_LR, y, { width: labelW });
      doc.text(':', MARGIN_LR + labelW, y, { width: colonW, align: 'center' });
      if (description) {
        doc.text(description, MARGIN_LR + labelW + colonW, y, { width: descW });
      }

      const descH = description ? doc.heightOfString(description, { width: descW }) : 24;
      y += Math.max(24, descH) + 34; // ~34 pt gap between Bid Description and Bid Time Schedule:

      // "Bid Time Schedule:" (11 pt)
      doc.font('Times-Roman').fontSize(11);
      doc.text('Bid Time Schedule:', MARGIN_LR, y, { width: contentWidth });
      y += 20;

      // 4-column borderless layout: 57%, 10%, 16%, 17%
      const w0 = Math.round(contentWidth * 0.57);
      const w1 = Math.round(contentWidth * 0.10);
      const w2 = Math.round(contentWidth * 0.16);
      const w3 = contentWidth - w0 - w1 - w2;
      const colWidths = [w0, w1, w2, w3];

      const x0 = MARGIN_LR;
      const x1 = x0 + colWidths[0];
      const x2 = x1 + colWidths[1];
      const x3 = x2 + colWidths[2];

      // Header row (10.5 pt)
      doc.font('Times-Bold').fontSize(10.5);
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
      const bodyFontSize = isVeryLongDesc ? 10 : 10.5;
      const rowH = isVeryLongDesc ? 28 : 32;
      doc.font('Times-Roman').fontSize(bodyFontSize);

      schedule.steps.forEach((step) => {
        const label = PDF_ACTIVITY_LABELS[step.no] || `${step.no}. ${step.activity}`;
        const dur = String(step.duration ?? 0);

        let exp = '';
        let act = '';
        if (step.no === 3 || step.no === 4) {
          if (step.applicable) {
            exp = step.expectedDate || '';
            act = step.actualDate || '';
          }
        } else if (step.no <= 6) {
          exp = step.expectedDate || '';
          act = step.actualDate || '';
        } else {
          exp = step.expectedDate || '';
          act = step.actualDate || '-------------------';
        }

        doc.text(label, x0, y, { width: colWidths[0], align: 'left' });
        doc.text(dur, x1, y, { width: colWidths[1], align: 'center' });
        if (exp) doc.text(exp, x2, y, { width: colWidths[2], align: 'center' });
        if (act) doc.text(act, x3, y, { width: colWidths[3], align: 'center' });

        y += rowH;
      });

      y += 14;

      // Validity lines: label in Activity col, value starting at LEFT EDGE of Duration col (x1)
      const bidValFrom = formatDotDate(schedule.bidValidity?.from || data.bidValidityFrom);
      const bidValTo = formatDotDate(schedule.bidValidity?.to || data.bidValidityTo);
      const secValFrom = formatDotDate(schedule.bidSecurityValidity?.from || data.bidSecurityValidityFrom);
      const secValTo = formatDotDate(schedule.bidSecurityValidity?.to || data.bidSecurityValidityTo);

      doc.font('Times-Bold').fontSize(bodyFontSize);
      doc.text('Bid Validity Period', x0, y, { width: colWidths[0] });
      doc.text(`From ${bidValFrom} to ${bidValTo}`, x1, y, { width: colWidths[1] + colWidths[2] + colWidths[3] });

      y += 18;
      doc.text('Bid Security Validity Period', x0, y, { width: colWidths[0] });
      doc.text(`From ${secValFrom} to ${secValTo}`, x1, y, { width: colWidths[1] + colWidths[2] + colWidths[3] });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateTimeSchedulePdf
};
