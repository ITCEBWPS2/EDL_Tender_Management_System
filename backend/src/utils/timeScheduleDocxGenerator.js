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
  normalizeTimeScheduleInput,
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
const PRINTABLE_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT; // 9242 twips

// 4-column layout: Activity | Duration (Weeks) | Expected Completion Date | Actual Completed Date
const COL_WIDTHS = [
  4642,  // Activity
  1200,  // Duration (Weeks)
  1700,  // Expected Completion Date
  1700   // Actual Completed Date
];

const THIN_BLACK_BORDER = {
  style: BorderStyle.SINGLE,
  size: 6,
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
    size: options.size || 24,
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
      top: 65,
      bottom: 65,
      left: 95,
      right: 95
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
 * Generates a portrait A4 Word (.docx) buffer matching the official Time Schedule of Bid sheet.
 */
async function generateTimeScheduleDocx(data = {}) {
  const tenderNumber = String(data.tenderNumber || '').trim() || '....................';
  const description = String(data.description || '').trim() || '....................';

  const rawSchedule = data.timeSchedule
    ? normalizeTimeScheduleInput(data.timeSchedule)
    : createDefaultTimeSchedule();
  const schedule = recalculateTimeSchedule(rawSchedule);

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeCell('Activity', COL_WIDTHS[0], { bold: true, align: AlignmentType.LEFT }),
      makeCell('Duration (Weeks)', COL_WIDTHS[1], { bold: true, align: AlignmentType.CENTER }),
      makeCell('Expected Completion Date', COL_WIDTHS[2], { bold: true, align: AlignmentType.CENTER }),
      makeCell('Actual Completed Date', COL_WIDTHS[3], { bold: true, align: AlignmentType.CENTER })
    ]
  });

  const bodyRows = schedule.steps.map((step) => {
    const label = `${step.no}. ${step.activity}`;
    const durationText = step.applicable ? String(step.duration ?? 0) : '-';
    const expectedText = !step.applicable
      ? '-'
      : (step.expectedDate || '-');
    const actualText = !step.applicable
      ? '-'
      : (step.actualDate || '-------------------');

    return new TableRow({
      cantSplit: true,
      children: [
        makeCell(label, COL_WIDTHS[0], { align: AlignmentType.LEFT }),
        makeCell(durationText, COL_WIDTHS[1], { align: AlignmentType.CENTER }),
        makeCell(expectedText, COL_WIDTHS[2], { align: AlignmentType.CENTER }),
        makeCell(actualText, COL_WIDTHS[3], { align: AlignmentType.CENTER })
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

  const bidValFrom = formatDotDate(schedule.bidValidity?.from || data.bidValidityFrom);
  const bidValTo = formatDotDate(schedule.bidValidity?.to || data.bidValidityTo);
  const secValFrom = formatDotDate(schedule.bidSecurityValidity?.from || data.bidSecurityValidityFrom);
  const secValTo = formatDotDate(schedule.bidSecurityValidity?.to || data.bidSecurityValidityTo);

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
              makeTextRun('Electricity Distribution Lanka (Pvt)Ltd- Western Province South II', {
                size: 24,
                bold: true
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 160 },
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
            spacing: { before: 0, after: 120, line: 250 },
            children: [
              makeTextRun('Bid Description : ', { size: 24, bold: true }),
              makeTextRun(description, { size: 24, bold: false })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 90 },
            children: [
              makeTextRun('Bid Time Schedule:', { size: 24, bold: true })
            ]
          }),
          table,
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 160, after: 70 },
            children: [
              makeTextRun('Bid Validity Period : ', { size: 24, bold: true }),
              makeTextRun(`From ${bidValFrom} to ${bidValTo}`, { size: 24, bold: false })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 0, after: 0 },
            children: [
              makeTextRun('Bid Security Validity Period : ', { size: 24, bold: true }),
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
