const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  TableLayoutType,
  BorderStyle,
  AlignmentType,
  VerticalAlign,
  PageOrientation
} = require('docx');
const {
  createDefaultTimeSchedule,
  recalculateTimeSchedule,
  normalizeIsoDate
} = require('../config/timeScheduleConfig');

// A4 Portrait in twips (1 mm = 56.6929 twips)
// 210mm x 297mm -> 11906 x 16838 twips
const PAGE_WIDTH = 11906;
const PAGE_HEIGHT = 16838;
const MARGIN_TOP = 1134;    // 20 mm
const MARGIN_BOTTOM = 1134; // 20 mm
const MARGIN_LEFT = 1417;   // 25 mm
const MARGIN_RIGHT = 1247;  // 22 mm
// Printable width = 11906 - 1417 - 1247 = 9242 twips
const PRINTABLE_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

// Fixed column widths summing to 9242 twips
const COL_WIDTHS = [
  520,   // No.
  4322,  // Activity
  1200,  // Duration (Weeks)
  1600,  // Expected Completion Date
  1600   // Actual Completed Date
];

const THIN_BLACK_BORDER = {
  style: BorderStyle.SINGLE,
  size: 6, // 0.75 pt
  color: '000000'
};

const TABLE_BORDERS = {
  top: THIN_BLACK_BORDER,
  bottom: THIN_BLACK_BORDER,
  left: THIN_BLACK_BORDER,
  right: THIN_BLACK_BORDER,
  insideHorizontal: THIN_BLACK_BORDER,
  insideVertical: THIN_BLACK_BORDER
};

function formatDotDate(val) {
  const iso = normalizeIsoDate(val);
  if (!iso) return '..........';
  return iso.replace(/-/g, '.');
}

function makeTextRun(text, options = {}) {
  return new TextRun({
    text: String(text || ''),
    font: 'Times New Roman',
    size: options.size || 24, // 24 half-pts = 12 pt
    bold: Boolean(options.bold),
    italics: Boolean(options.italics),
    underline: options.underline ? {} : undefined,
    color: '000000'
  });
}

function makeCell(text, width, options = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    margins: {
      top: 70,
      bottom: 70,
      left: 100,
      right: 100
    },
    children: [
      new Paragraph({
        alignment: options.align || AlignmentType.LEFT,
        spacing: { before: 0, after: 0, line: 240 },
        children: [
          makeTextRun(text, {
            size: options.size || 22, // 11 pt inside table
            bold: Boolean(options.bold)
          })
        ]
      })
    ]
  });
}

/**
 * Generates a portrait A4 Word (.docx) buffer for the Bid Time Schedule.
 * Fits cleanly on a single page with no empty spacer paragraphs.
 */
async function generateTimeScheduleDocx(data = {}) {
  const tenderNumber = String(data.tenderNumber || '').trim() || '....................';
  const description = String(data.description || '').trim() || '....................';

  const rawRows = Array.isArray(data.timeSchedule) && data.timeSchedule.length > 0
    ? data.timeSchedule
    : createDefaultTimeSchedule();
  const rows = recalculateTimeSchedule(rawRows);

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeCell('No.', COL_WIDTHS[0], { bold: true, align: AlignmentType.CENTER }),
      makeCell('Activity', COL_WIDTHS[1], { bold: true, align: AlignmentType.LEFT }),
      makeCell('Duration (Weeks)', COL_WIDTHS[2], { bold: true, align: AlignmentType.CENTER }),
      makeCell('Expected Completion Date', COL_WIDTHS[3], { bold: true, align: AlignmentType.CENTER }),
      makeCell('Actual Completed Date', COL_WIDTHS[4], { bold: true, align: AlignmentType.CENTER })
    ]
  });

  const bodyRows = rows.map((row, idx) => {
    const rowNo = row.no || idx + 1;
    const durationText = row.notRequired ? '-' : String(row.durationWeeks ?? 0);
    const expectedText = row.notRequired ? '-' : (row.expectedDate || '-');
    const actualText = row.actualDate ? row.actualDate : '-----';

    return new TableRow({
      cantSplit: true,
      children: [
        makeCell(String(rowNo), COL_WIDTHS[0], { align: AlignmentType.CENTER }),
        makeCell(row.activity || '', COL_WIDTHS[1], { align: AlignmentType.LEFT }),
        makeCell(durationText, COL_WIDTHS[2], { align: AlignmentType.CENTER }),
        makeCell(expectedText, COL_WIDTHS[3], { align: AlignmentType.CENTER }),
        makeCell(actualText, COL_WIDTHS[4], { align: AlignmentType.CENTER })
      ]
    });
  });

  const table = new Table({
    width: { size: PRINTABLE_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: COL_WIDTHS,
    borders: TABLE_BORDERS,
    rows: [headerRow, ...bodyRows]
  });

  const bidValFrom = formatDotDate(data.bidValidityFrom);
  const bidValTo = formatDotDate(data.bidValidityTo);
  const secValFrom = formatDotDate(data.bidSecurityValidityFrom);
  const secValTo = formatDotDate(data.bidSecurityValidityTo);

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: PAGE_WIDTH,
              height: PAGE_HEIGHT,
              orientation: PageOrientation.PORTRAIT
            },
            margin: {
              top: MARGIN_TOP,
              bottom: MARGIN_BOTTOM,
              left: MARGIN_LEFT,
              right: MARGIN_RIGHT
            }
          }
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 60 },
            children: [
              makeTextRun('Electricity Distribution Lanka (Pvt) Ltd - Western Province South II', {
                size: 24,
                bold: true
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 180 },
            children: [
              makeTextRun(`Time Schedule of Bid No ${tenderNumber}`, {
                size: 24,
                bold: true,
                underline: true
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 140, line: 260 },
            children: [
              makeTextRun('Bid Description : ', { size: 24, bold: true }),
              makeTextRun(description, { size: 24, bold: false })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 100 },
            children: [
              makeTextRun('Bid Time Schedule:', { size: 24, bold: true })
            ]
          }),
          table,
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 180, after: 80 },
            children: [
              makeTextRun('Bid Validity Period  ', { size: 24, bold: true }),
              makeTextRun(`From ${bidValFrom} to ${bidValTo}`, { size: 24, bold: false })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 0 },
            children: [
              makeTextRun('Bid Security Validity Period  ', { size: 24, bold: true }),
              makeTextRun(`From ${secValFrom} to ${secValTo}`, { size: 24, bold: false })
            ]
          })
        ]
      }
    ]
  });

  return Packer.toBuffer(doc);
}

module.exports = {
  generateTimeScheduleDocx
};
