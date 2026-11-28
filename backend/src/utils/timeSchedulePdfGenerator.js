const PDFDocument = require('pdfkit');
const {
  createDefaultTimeSchedule,
  recalculateTimeSchedule,
  normalizeIsoDate
} = require('../config/timeScheduleConfig');

// 1 mm = 2.83465 pt
const MM_TO_PT = 2.83465;
const MARGIN_TOP = Math.round(20 * MM_TO_PT);    // 57 pt
const MARGIN_BOTTOM = Math.round(20 * MM_TO_PT); // 57 pt
const MARGIN_LEFT = Math.round(25 * MM_TO_PT);   // 71 pt
const MARGIN_RIGHT = Math.round(22 * MM_TO_PT);  // 62 pt

function formatDotDate(val) {
  const iso = normalizeIsoDate(val);
  if (!iso) return '..........';
  return iso.replace(/-/g, '.');
}

/**
 * Generates a portrait A4 PDF buffer for the Bid Time Schedule.
 * Fits on a single page with Times-Roman font and thin black table borders.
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
          left: MARGIN_LEFT,
          right: MARGIN_RIGHT
        },
        autoFirstPage: true
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width; // 595.28 pt
      const contentWidth = pageWidth - MARGIN_LEFT - MARGIN_RIGHT; // ~462 pt

      const tenderNumber = String(data.tenderNumber || '').trim() || '....................';
      const description = String(data.description || '').trim() || '....................';

      const rawRows = Array.isArray(data.timeSchedule) && data.timeSchedule.length > 0
        ? data.timeSchedule
        : createDefaultTimeSchedule();
      const rows = recalculateTimeSchedule(rawRows);

      // Header titles
      doc
        .font('Times-Bold')
        .fontSize(12)
        .fillColor('#000000')
        .text('Electricity Distribution Lanka (Pvt) Ltd - Western Province South II', MARGIN_LEFT, MARGIN_TOP, {
          width: contentWidth,
          align: 'center'
        });

      doc.moveDown(0.25);
      doc
        .font('Times-Bold')
        .fontSize(12)
        .text(`Time Schedule of Bid No ${tenderNumber}`, {
          width: contentWidth,
          align: 'center',
          underline: true
        });

      doc.moveDown(0.8);
      doc
        .font('Times-Bold')
        .fontSize(11.5)
        .text('Bid Description : ', { continued: true, underline: false })
        .font('Times-Roman')
        .text(description, { width: contentWidth });

      doc.moveDown(0.6);
      doc
        .font('Times-Bold')
        .fontSize(11.5)
        .text('Bid Time Schedule:', { width: contentWidth });

      doc.moveDown(0.35);

      // Table setup
      // Columns: No. (26), Activity (216), Duration (60), Expected (80), Actual (80) = 462 pt
      const colWidths = [
        26,
        contentWidth - 26 - 60 - 80 - 80,
        60,
        80,
        80
      ];

      let y = doc.y;
      doc.lineWidth(0.6).strokeColor('#000000');

      const drawRow = (cells, isHeader = false) => {
        doc.font(isHeader ? 'Times-Bold' : 'Times-Roman').fontSize(10.5);
        const padX = 5;
        const padY = 5;

        // Calculate row height dynamically
        let maxTextH = 0;
        cells.forEach((cellText, idx) => {
          const h = doc.heightOfString(cellText, {
            width: colWidths[idx] - padX * 2
          });
          if (h > maxTextH) maxTextH = h;
        });
        const rowH = Math.max(isHeader ? 26 : 20, maxTextH + padY * 2);

        let x = MARGIN_LEFT;
        cells.forEach((cellText, idx) => {
          doc.rect(x, y, colWidths[idx], rowH).stroke();
          const align = idx === 1 ? 'left' : 'center';
          const textH = doc.heightOfString(cellText, { width: colWidths[idx] - padX * 2 });
          const textY = y + Math.max(padY, (rowH - textH) / 2);
          doc.text(cellText, x + padX, textY, {
            width: colWidths[idx] - padX * 2,
            align
          });
          x += colWidths[idx];
        });

        y += rowH;
      };

      drawRow(
        ['No.', 'Activity', 'Duration (Weeks)', 'Expected Completion Date', 'Actual Completed Date'],
        true
      );

      rows.forEach((row, idx) => {
        const rowNo = String(row.no || idx + 1);
        const dur = row.notRequired ? '-' : String(row.durationWeeks ?? 0);
        const exp = row.notRequired ? '-' : (row.expectedDate || '-');
        const act = row.actualDate ? row.actualDate : '-----';
        drawRow([rowNo, row.activity || '', dur, exp, act], false);
      });

      doc.y = y + 14;
      const bidValFrom = formatDotDate(data.bidValidityFrom);
      const bidValTo = formatDotDate(data.bidValidityTo);
      const secValFrom = formatDotDate(data.bidSecurityValidityFrom);
      const secValTo = formatDotDate(data.bidSecurityValidityTo);

      doc
        .font('Times-Bold')
        .fontSize(11.5)
        .text('Bid Validity Period  ', MARGIN_LEFT, doc.y, { continued: true })
        .font('Times-Roman')
        .text(`From ${bidValFrom} to ${bidValTo}`);

      doc.moveDown(0.4);
      doc
        .font('Times-Bold')
        .fontSize(11.5)
        .text('Bid Security Validity Period  ', MARGIN_LEFT, doc.y, { continued: true })
        .font('Times-Roman')
        .text(`From ${secValFrom} to ${secValTo}`);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateTimeSchedulePdf
};
