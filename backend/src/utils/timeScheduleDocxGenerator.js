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
const MARGIN_ALL = 1134; // ~2 cm (20 mm) on all four sides
const PRINTABLE_WIDTH = PAGE_WIDTH - MARGIN_ALL * 2; // 9638 twips

// 4-column widths summing to 9638 twips (~46%, 12%, 22%, 20%)
const COL_WIDTHS = [
  4434, // Activity (46%)
  1156, // Duration (12%)
  2120, // Expected Completion Date (22%)
  1928  // Actual Completed Date (20%)
];

// Bid Description borderless 3-column layout: Label | ":" | Description
const DESC_COL_WIDTHS = [
  1650, // "Bid Description"
  250,  // ":"
  PRINTABLE_WIDTH - 1900 // Wrapping description text
];

// Validity lines borderless 2-column layout (aligned to start of Expected Completion Date column)
const VALIDITY_COL_WIDTHS = [
  COL_WIDTHS[0] + COL_WIDTHS[1], // 5590 twips
  COL_WIDTHS[2] + COL_WIDTHS[3]  // 4048 twips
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
    size: options.size || 24, // 24 half-pts = 12 pt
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
      top: options.padTop !== undefined ? options.padTop : 55,
      bottom: options.padBottom !== undefined ? options.padBottom : 55,
      left: options.padLeft !== undefined ? options.padLeft : 40,
      right: options.padRight !== undefined ? options.padRight : 40
    },
    children
  });
}

/**
 * Generates a portrait A4 Word (.docx) buffer matching the original printed Time Schedule of Bid.
 */
async function generateTimeScheduleDocx(data = {}) {
  const tenderNumber = String(data.tenderNumber || '').trim() || '....................';
  const description = String(data.description || '').trim() || '....................';

  const rawSchedule = data.timeSchedule
    ? normalizeTimeScheduleInput(data.timeSchedule)
    : createDefaultTimeSchedule();
  const schedule = recalculateTimeSchedule(rawSchedule);

  // Bid Description borderless 3-column table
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
                spacing: { before: 0, after: 0, line: 260 },
                children: [makeTextRun('Bid Description', { size: 24, bold: true })]
              })
            ],
            DESC_COL_WIDTHS[0],
            { vAlign: VerticalAlign.TOP, padTop: 0, padBottom: 0, padLeft: 0, padRight: 20 }
          ),
          makeBorderlessCell(
            [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0, line: 260 },
                children: [makeTextRun(':', { size: 24, bold: true })]
              })
            ],
            DESC_COL_WIDTHS[1],
            { vAlign: VerticalAlign.TOP, padTop: 0, padBottom: 0, padLeft: 0, padRight: 0 }
          ),
          makeBorderlessCell(
            [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0, line: 260 },
                children: [makeTextRun(description, { size: 24, bold: true })]
              })
            ],
            DESC_COL_WIDTHS[2],
            { vAlign: VerticalAlign.TOP, padTop: 0, padBottom: 0, padLeft: 40, padRight: 0 }
          )
        ]
      })
    ]
  });

  // Schedule Table Header Row (no borders)
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeBorderlessCell(
        [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 80 },
            children: [makeTextRun('Activity', { size: 24, bold: true })]
          })
        ],
        COL_WIDTHS[0],
        { vAlign: VerticalAlign.TOP, padTop: 20, padBottom: 80 }
      ),
      makeBorderlessCell(
        [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Duration', { size: 24, bold: true })]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 80 },
            children: [makeTextRun('(Weeks)', { size: 24, bold: false })]
          })
        ],
        COL_WIDTHS[1],
        { vAlign: VerticalAlign.TOP, padTop: 20, padBottom: 80 }
      ),
      makeBorderlessCell(
        [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Expected', { size: 24, bold: true })]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Completion', { size: 24, bold: true })]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 80 },
            children: [makeTextRun('Date', { size: 24, bold: true })]
          })
        ],
        COL_WIDTHS[2],
        { vAlign: VerticalAlign.TOP, padTop: 20, padBottom: 80 }
      ),
      makeBorderlessCell(
        [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [makeTextRun('Actual', { size: 24, bold: true })]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 80 },
            children: [makeTextRun('Completed Date', { size: 24, bold: true })]
          })
        ],
        COL_WIDTHS[3],
        { vAlign: VerticalAlign.TOP, padTop: 20, padBottom: 80 }
      )
    ]
  });

  // 12 Activity Rows (no borders, ~24-28pt row height, vertically centered, 12pt regular)
  const bodyRows = schedule.steps.map((step, idx) => {
    const label = DOCX_ACTIVITY_LABELS[step.no] || `${step.no}. ${step.activity}`;
    const durationText = step.applicable ? String(step.duration ?? 0) : '-';
    const expectedText = !step.applicable ? '-' : (step.expectedDate || '-');
    const actualText = !step.applicable ? '-' : (step.actualDate || '-------------------');
    const isLast = idx === schedule.steps.length - 1;

    return new TableRow({
      cantSplit: true,
      height: { value: 460, rule: HeightRule.ATLEAST },
      children: [
        makeBorderlessCell(
          [
            new Paragraph({
              alignment: AlignmentType.LEFT,
              keepNext: !isLast,
              spacing: { before: 0, after: 0, line: 240 },
              children: [makeTextRun(label, { size: 23, bold: false })]
            })
          ],
          COL_WIDTHS[0],
          { padLeft: 0, padRight: 60 }
        ),
        makeBorderlessCell(
          [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              keepNext: !isLast,
              spacing: { before: 0, after: 0, line: 240 },
              children: [makeTextRun(durationText, { size: 23, bold: false })]
            })
          ],
          COL_WIDTHS[1]
        ),
        makeBorderlessCell(
          [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              keepNext: !isLast,
              spacing: { before: 0, after: 0, line: 240 },
              children: [makeTextRun(expectedText, { size: 23, bold: false })]
            })
          ],
          COL_WIDTHS[2]
        ),
        makeBorderlessCell(
          [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              keepNext: !isLast,
              spacing: { before: 0, after: 0, line: 240 },
              children: [makeTextRun(actualText, { size: 23, bold: false })]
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

  // Validity block aligned to the Expected Completion Date column start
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
                spacing: { before: 0, after: 60 },
                children: [makeTextRun('Bid Validity Period', { size: 24, bold: true })]
              })
            ],
            VALIDITY_COL_WIDTHS[0],
            { padLeft: 0, padTop: 40, padBottom: 40 }
          ),
          makeBorderlessCell(
            [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 60 },
                children: [makeTextRun(`From ${bidValFrom} to ${bidValTo}`, { size: 24, bold: true })]
              })
            ],
            VALIDITY_COL_WIDTHS[1],
            { padLeft: 180, padTop: 40, padBottom: 40 }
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
                children: [makeTextRun('Bid Security Validity Period', { size: 24, bold: true })]
              })
            ],
            VALIDITY_COL_WIDTHS[0],
            { padLeft: 0, padTop: 40, padBottom: 0 }
          ),
          makeBorderlessCell(
            [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0 },
                children: [makeTextRun(`From ${secValFrom} to ${secValTo}`, { size: 24, bold: true })]
              })
            ],
            VALIDITY_COL_WIDTHS[1],
            { padLeft: 180, padTop: 40, padBottom: 0 }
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
              top: MARGIN_ALL,
              bottom: MARGIN_ALL,
              left: MARGIN_ALL,
              right: MARGIN_ALL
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
            spacing: { before: 0, after: 80 },
            children: [
              makeTextRun('Electricity Distribution Lanka (Pvt)Ltd- Western Province South II', {
                size: 27, // 13.5 pt
                bold: true
              })
            ]
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 480 }, // ~24 pt gap after title
            children: [
              makeTextRun(`Time Schedule of Bid No ${tenderNumber}`, {
                size: 27, // 13.5 pt
                bold: true
              })
            ]
          }),
          descTable,
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 320, after: 180 }, // ~16 pt gap before, ~9 pt after
            children: [
              makeTextRun('Bid Time Schedule:', { size: 24, bold: false })
            ]
          }),
          scheduleTable,
          new Paragraph({
            spacing: { before: 220, after: 0 },
            children: []
          }),
          validityTable
        ]
      }
    ]
  });

  return Packer.toBuffer(doc);
}

module.exports = {
  generateTimeScheduleDocx
};
