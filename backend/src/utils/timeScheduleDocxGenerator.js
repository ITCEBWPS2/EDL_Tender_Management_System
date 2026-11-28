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
  PageOrientation,
  PageBorderDisplay,
  PageBorderOffsetFrom,
  HeightRule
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
const MARGIN_TOP = 900;     // ~16 mm
const MARGIN_BOTTOM = 1240; // ~22 mm (clear gap above 24 pt bottom page border)
const MARGIN_LR = 1134;     // ~20 mm left/right
const PRINTABLE_WIDTH = PAGE_WIDTH - MARGIN_LR * 2; // 9638 twips

// 4-column widths summing to 9638 twips (57%, 10%, 16%, 17%)
const COL_WIDTHS = [
  5494, // Activity (57%) - wide enough for single-line activities
  964,  // Duration (10%)
  1542, // Expected Completion Date (16%)
  1638  // Actual Completed Date (17%)
];

// Bid Description borderless 3-column layout: Label | ":" | Description
const DESC_COL_WIDTHS = [
  1520, // "Bid Description"
  240,  // ":"
  PRINTABLE_WIDTH - 1760 // Wrapping description text
];

// Validity lines: Activity column (5494) + merged Duration/Expected/Actual columns (4144)
const VALIDITY_COL_WIDTHS = [
  COL_WIDTHS[0],
  COL_WIDTHS[1] + COL_WIDTHS[2] + COL_WIDTHS[3]
];

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'auto'
};

const BORDERLESS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER
};

const CELL_BORDERLESS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER
};

const PAGE_BORDER_LINE = {
  style: BorderStyle.SINGLE,
  size: 8, // 1 pt
  color: '000000',
  space: 24
};

// Exact original spacing and punctuation for the 12 activity labels
const DOCX_ACTIVITY_LABELS = {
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

function makeTextRun(text, options = {}) {
  return new TextRun({
    text: String(text || ''),
    font: 'Times New Roman',
    size: options.size || 21, // default 10.5 pt
    bold: Boolean(options.bold),
    italics: Boolean(options.italics),
    color: '000000',
    break: options.break || 0
  });
}

function makeBorderlessCell(children, width, options = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    verticalAlign: options.vAlign || VerticalAlign.CENTER,
    borders: CELL_BORDERLESS,
    margins: {
      top: options.padTop !== undefined ? options.padTop : 36,
      bottom: options.padBottom !== undefined ? options.padBottom : 36,
      left: options.padLeft !== undefined ? options.padLeft : 30,
      right: options.padRight !== undefined ? options.padRight : 30
    },
    children
  });
}

/**
 * Generates a portrait A4 Word (.docx) buffer matching the Excel-printed Time Schedule layout,
 * borderless columns, single-line activities, 10.5 pt schedule body, and 1-page fit inside page border.
 */
async function generateTimeScheduleDocx(data = {}) {
  const tenderNumber = String(data.tenderNumber || '').trim();
  const description = String(data.description || '').trim();
  const isVeryLongDesc = description.length > 220;

  // 10.5 pt (21 half-pts) for schedule; drop to 10 pt (20) only for very long 4+ line descriptions
  const bodyFontSize = isVeryLongDesc ? 20 : 21;
  const rowHeightTwips = isVeryLongDesc ? 560 : 640; // ~28-32 pt per activity row

  const rawSchedule = data.timeSchedule
    ? normalizeTimeScheduleInput(data.timeSchedule)
    : createDefaultTimeSchedule();
  const schedule = recalculateTimeSchedule(rawSchedule);

  // Bid Description borderless 3-column table (no dots when empty; leaves ~2 lines blank space)
  const descParagraph = description
    ? new Paragraph({
        alignment: AlignmentType.LEFT,
        keepLines: true,
        keepNext: true,
        spacing: { before: 0, after: 0, line: 240 },
        children: [makeTextRun(description, { size: 22, bold: true })] // 11 pt
      })
    : new Paragraph({
        alignment: AlignmentType.LEFT,
        keepNext: true,
        spacing: { before: 0, after: 440, line: 240 },
        children: [makeTextRun('', { size: 22, bold: true })]
      });

  const descTable = new Table({
    width: { size: PRINTABLE_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: DESC_COL_WIDTHS,
    borders: BORDERLESS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeBorderlessCell(
            [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                keepNext: true,
                spacing: { before: 0, after: 0, line: 240 },
                children: [makeTextRun('Bid Description', { size: 22, bold: true })]
              })
            ],
            DESC_COL_WIDTHS[0],
            { vAlign: VerticalAlign.TOP, padTop: 0, padBottom: 0, padLeft: 0, padRight: 15 }
          ),
          makeBorderlessCell(
            [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                keepNext: true,
                spacing: { before: 0, after: 0, line: 240 },
                children: [makeTextRun(':', { size: 22, bold: true })]
              })
            ],
            DESC_COL_WIDTHS[1],
            { vAlign: VerticalAlign.TOP, padTop: 0, padBottom: 0, padLeft: 0, padRight: 0 }
          ),
          makeBorderlessCell(
            [descParagraph],
            DESC_COL_WIDTHS[2],
            { vAlign: VerticalAlign.TOP, padTop: 0, padBottom: 0, padLeft: 30, padRight: 0 }
          )
        ]
      })
    ]
  });

  // Schedule Table Header Row (no borders, vertically centered)
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeBorderlessCell(
        [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Activity', { size: 21, bold: true })]
          })
        ],
        COL_WIDTHS[0],
        { vAlign: VerticalAlign.CENTER, padTop: 20, padBottom: 160 }
      ),
      makeBorderlessCell(
        [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Duration', { size: 21, bold: true })]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('(Weeks)', { size: 21, bold: false })]
          })
        ],
        COL_WIDTHS[1],
        { vAlign: VerticalAlign.CENTER, padTop: 20, padBottom: 160 }
      ),
      makeBorderlessCell(
        [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Expected', { size: 21, bold: true })]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Completion', { size: 21, bold: true })]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Date', { size: 21, bold: true })]
          })
        ],
        COL_WIDTHS[2],
        { vAlign: VerticalAlign.CENTER, padTop: 20, padBottom: 160 }
      ),
      makeBorderlessCell(
        [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Actual', { size: 21, bold: true })]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Completed', { size: 21, bold: true })]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Date', { size: 21, bold: true })]
          })
        ],
        COL_WIDTHS[3],
        { vAlign: VerticalAlign.CENTER, padTop: 20, padBottom: 160 }
      )
    ]
  });

  // 12 Activity Rows
  const bodyRows = schedule.steps.map((step) => {
    const label = DOCX_ACTIVITY_LABELS[step.no] || `${step.no}. ${step.activity}`;
    // Duration is ALWAYS printed for all 12 rows (including steps 3 & 4)
    const durationText = String(step.duration ?? 0);

    let expectedText = '';
    let actualText = '';

    if (step.no === 3 || step.no === 4) {
      if (step.applicable) {
        expectedText = step.expectedDate || '';
        actualText = step.actualDate || '';
      } else {
        // Completely blank when not applicable
        expectedText = '';
        actualText = '';
      }
    } else if (step.no <= 6) {
      // Manual steps 1, 2, 5, 6
      expectedText = step.expectedDate || '';
      actualText = step.actualDate || '';
    } else {
      // Auto steps 7-12: blank if expected not yet available; dashed line for pending actual
      expectedText = step.expectedDate || '';
      actualText = step.actualDate || '-------------------';
    }

    return new TableRow({
      cantSplit: true,
      height: { value: rowHeightTwips, rule: HeightRule.ATLEAST },
      children: [
        makeBorderlessCell(
          [
            new Paragraph({
              alignment: AlignmentType.LEFT,
              keepLines: true,
              keepNext: true,
              spacing: { before: 0, after: 0, line: 220 },
              children: [makeTextRun(label, { size: bodyFontSize, bold: false })]
            })
          ],
          COL_WIDTHS[0],
          { padLeft: 0, padRight: 20 }
        ),
        makeBorderlessCell(
          [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              keepLines: true,
              keepNext: true,
              spacing: { before: 0, after: 0, line: 220 },
              children: [makeTextRun(durationText, { size: bodyFontSize, bold: false })]
            })
          ],
          COL_WIDTHS[1]
        ),
        makeBorderlessCell(
          [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              keepLines: true,
              keepNext: true,
              spacing: { before: 0, after: 0, line: 220 },
              children: [makeTextRun(expectedText, { size: bodyFontSize, bold: false })]
            })
          ],
          COL_WIDTHS[2]
        ),
        makeBorderlessCell(
          [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              keepLines: true,
              keepNext: true,
              spacing: { before: 0, after: 0, line: 220 },
              children: [makeTextRun(actualText, { size: bodyFontSize, bold: false })]
            })
          ],
          COL_WIDTHS[3],
          { padRight: 0 }
        )
      ]
    });
  });

  const scheduleTable = new Table({
    width: { size: PRINTABLE_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: COL_WIDTHS,
    borders: BORDERLESS,
    rows: [headerRow, ...bodyRows]
  });

  const bidValFrom = formatDotDate(schedule.bidValidity?.from || data.bidValidityFrom);
  const bidValTo = formatDotDate(schedule.bidValidity?.to || data.bidValidityTo);
  const secValFrom = formatDotDate(schedule.bidSecurityValidity?.from || data.bidSecurityValidityFrom);
  const secValTo = formatDotDate(schedule.bidSecurityValidity?.to || data.bidSecurityValidityTo);

  // Validity block: label in Activity col, value starting at LEFT EDGE of Duration col
  const validityTable = new Table({
    width: { size: PRINTABLE_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: VALIDITY_COL_WIDTHS,
    borders: BORDERLESS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeBorderlessCell(
            [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                keepNext: true,
                spacing: { before: 0, after: 40 },
                children: [makeTextRun('Bid Validity Period', { size: bodyFontSize, bold: true })]
              })
            ],
            VALIDITY_COL_WIDTHS[0],
            { padLeft: 0, padTop: 20, padBottom: 20 }
          ),
          makeBorderlessCell(
            [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                keepNext: true,
                spacing: { before: 0, after: 40 },
                children: [makeTextRun(`From ${bidValFrom} to ${bidValTo}`, { size: bodyFontSize, bold: true })]
              })
            ],
            VALIDITY_COL_WIDTHS[1],
            { padLeft: 30, padTop: 20, padBottom: 20 }
          )
        ]
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeBorderlessCell(
            [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0 },
                children: [makeTextRun('Bid Security Validity Period', { size: bodyFontSize, bold: true })]
              })
            ],
            VALIDITY_COL_WIDTHS[0],
            { padLeft: 0, padTop: 20, padBottom: 0 }
          ),
          makeBorderlessCell(
            [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0 },
                children: [makeTextRun(`From ${secValFrom} to ${secValTo}`, { size: bodyFontSize, bold: true })]
              })
            ],
            VALIDITY_COL_WIDTHS[1],
            { padLeft: 30, padTop: 20, padBottom: 0 }
          )
        ]
      })
    ]
  });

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
              left: MARGIN_LR,
              right: MARGIN_LR
            },
            borders: {
              pageBorderTop: PAGE_BORDER_LINE,
              pageBorderRight: PAGE_BORDER_LINE,
              pageBorderBottom: PAGE_BORDER_LINE,
              pageBorderLeft: PAGE_BORDER_LINE,
              display: PageBorderDisplay.ALL_PAGES,
              offsetFrom: PageBorderOffsetFrom.PAGE
            }
          }
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 60 },
            children: [
              makeTextRun('Electricity Distribution Lanka (Pvt)Ltd- Western Province South II', {
                size: 25, // 12.5 pt
                bold: true
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            spacing: { before: 0, after: 800 }, // ~40 pt gap after title
            children: [
              makeTextRun(`Time Schedule of Bid No ${tenderNumber}`, {
                size: 25, // 12.5 pt
                bold: true
              })
            ]
          }),
          descTable,
          new Paragraph({
            alignment: AlignmentType.LEFT,
            keepNext: true,
            spacing: { before: 620, after: 140 }, // ~31 pt gap after Bid Description
            children: [
              makeTextRun('Bid Time Schedule:', { size: 22, bold: false }) // 11 pt
            ]
          }),
          scheduleTable,
          new Paragraph({
            keepNext: true,
            spacing: { before: 140, after: 0, line: 24 },
            children: [makeTextRun('', { size: 2 })]
          }),
          validityTable,
          // Required tiny trailing paragraph after table so Word never spawns a blank second page
          new Paragraph({
            spacing: { before: 0, after: 0, line: 24 },
            children: [makeTextRun('', { size: 2 })]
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
