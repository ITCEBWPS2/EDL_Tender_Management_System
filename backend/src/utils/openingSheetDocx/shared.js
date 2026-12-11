const {
  Paragraph,
  TextRun,
  TableCell,
  TableRow,
  Table,
  WidthType,
  AlignmentType,
  UnderlineType,
  BorderStyle,
  PageOrientation,
  VerticalAlign
} = require('docx');
const { formatDotDate, formatTenderNumberForSheet } = require('../openingSheetPdfGenerator');
const { formatOpeningDateTime, resolveOpeningDateTimeParts } = require('../../config/openingSheetConfig');
const { resolveBidderBankPivDisplay, formatBondTypeDisplay, isBidderPiv } = require('../bondTypeHelper');

const PRINTABLE_WIDTH_DXA = 15138;
const PRINTABLE_HEIGHT_DXA = 10546; // 11906 - (680 * 2) top/bottom margins

function estimateWrappedLines(text, charsPerLine = 88) {
  const safe = String(text || '').trim();
  if (!safe) return 1;
  return safe.split(/\r?\n/).reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / charsPerLine)), 0);
}

function computeDocxDynamicRowHeightDxa({
  printableHeightDxa = PRINTABLE_HEIGHT_DXA,
  titleAndTopDxa = 1500,
  tableHeaderDxa = 800,
  footerDxa = 1800,
  gapDxa = 360,
  rowCount = 5,
  minRowDxa = 760,
  maxRowDxa = 1580
} = {}) {
  const avail = printableHeightDxa - titleAndTopDxa - tableHeaderDxa - footerDxa - gapDxa;
  const count = Math.max(1, rowCount);
  const raw = Math.floor(avail / count);
  if (avail >= minRowDxa * count) {
    return Math.min(maxRowDxa, Math.max(minRowDxa, raw));
  }
  return Math.min(maxRowDxa, Math.max(420, raw));
}
const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
const allBorders = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };
const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const noneBorders = {
  top: noBorder,
  bottom: noBorder,
  left: noBorder,
  right: noBorder,
  insideHorizontal: noBorder,
  insideVertical: noBorder
};

function getA4LandscapeSectionProperties() {
  return {
    page: {
      size: {
        orientation: PageOrientation.LANDSCAPE,
        width: 11906,
        height: 16838
      },
      margin: {
        top: 680,
        bottom: 680,
        left: 850,
        right: 850
      }
    }
  };
}

function textCell(text, opts = {}) {
  const fontName = opts.font || 'Times New Roman';
  const size = opts.size || 16;
  const paragraph = new Paragraph({
    alignment: opts.alignment,
    keepNext: !!opts.keepNext,
    spacing: opts.spacing || { before: 40, after: 40 },
    children: [
      new TextRun({
        text: String(text ?? ''),
        bold: !!opts.bold,
        italics: !!opts.italics,
        underline: opts.underline,
        font: fontName,
        size
      })
    ]
  });

  const cellConfig = {
    borders: opts.borders || allBorders,
    children: [paragraph]
  };

  if (opts.verticalAlign) {
    cellConfig.verticalAlign = opts.verticalAlign;
  }

  if (opts.width) {
    cellConfig.width = { size: opts.width, type: opts.widthType || WidthType.DXA };
  }
  if (opts.columnSpan && opts.columnSpan > 1) {
    cellConfig.columnSpan = opts.columnSpan;
  }
  if (opts.rowSpan && opts.rowSpan > 1) {
    cellConfig.rowSpan = opts.rowSpan;
  }
  if (opts.margins) {
    cellConfig.margins = opts.margins;
  }

  return new TableCell(cellConfig);
}

function formatDocxDateTime(data = {}, opts = {}) {
  const openingDateStr = data.openingDateFormatted || formatDotDate(data.openingDate);
  return formatOpeningDateTime({
    date: openingDateStr,
    time: data.openingTime,
    defaultTime: opts.defaultTime !== undefined ? opts.defaultTime : '10.00 A.M.',
    separator: opts.separator,
    spacer: opts.spacer !== undefined ? opts.spacer : '    ',
    datePlaceholder: opts.datePlaceholder || '',
    timePlaceholder: opts.timePlaceholder !== undefined ? opts.timePlaceholder : (opts.defaultTime || '10.00 A.M.')
  });
}

function buildTopBlock(data, opts = {}) {
  const fontName = 'Times New Roman';
  const labelWidth = opts.labelWidth || 3800;
  const colonWidth = opts.colonWidth || 400;
  const valWidth = opts.valWidth || 10938;

  const formattedTenderNo = formatTenderNumberForSheet(data.tenderNumber);
  const dateTimeVal = formatDocxDateTime(data, {
    separator: opts.dateTimeSeparator,
    defaultTime: opts.defaultTime !== undefined ? opts.defaultTime : '10.00A.M.',
    datePlaceholder: opts.datePlaceholder,
    timePlaceholder: opts.timePlaceholder
  });
  const tenderDesc = (data.sheetDescription || data.tenderDescription || '').trim();
  const isLongDesc = tenderDesc.length > 180;
  const descSize = tenderDesc.length > 260 ? 18 : 20;
  const rowSpacing = isLongDesc ? { before: 15, after: 15 } : { before: 30, after: 30 };

  const rowsData = [
    { label: opts.tenderNumLabel || 'TENDER NUMBER', val: formattedTenderNo, bold: !!opts.boldValues, size: 20 },
    { label: opts.descLabel || 'DISCRIPTION OF THE TENDER', val: tenderDesc, bold: true, size: descSize },
    { label: opts.dateLabel || 'DATE & TIME OF THE OPENING', val: dateTimeVal, bold: !!opts.boldValues, size: 20 }
  ];

  const tableRows = rowsData.map(r => new TableRow({
    cantSplit: true,
    children: [
      textCell(r.label, { width: labelWidth, borders: noneBorders, bold: true, size: 20, font: fontName, spacing: rowSpacing }),
      textCell(':', { width: colonWidth, borders: noneBorders, bold: true, size: 20, font: fontName, alignment: AlignmentType.CENTER, spacing: rowSpacing }),
      textCell(r.val, { width: valWidth, borders: noneBorders, bold: r.bold, size: r.size, font: fontName, spacing: rowSpacing })
    ]
  }));

  return new Table({
    rows: tableRows,
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
  });
}

function buildOfficialsAndReceipt(data, opts = {}) {
  const fontName = 'Times New Roman';
  const designationHeader = opts.designationHeader || 'DESIGNATION';
  const receiptAlignment = opts.receiptRightAlign ? AlignmentType.RIGHT : undefined;
  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
      ];

  const nameMargins = { left: 113, right: 60 }; // ~2mm left indent
  const officialSpacing = { before: 20, after: 20 };
  const bocOfficialRows = [
    new TableRow({
      cantSplit: true,
      children: [
        textCell('', { width: 500, borders: noneBorders, spacing: officialSpacing }),
        textCell('NAME', { width: 3600, borders: noneBorders, bold: true, size: 18, font: fontName, alignment: AlignmentType.LEFT, margins: nameMargins, spacing: officialSpacing, keepNext: true }),
        textCell(designationHeader, { width: 2400, borders: noneBorders, bold: true, size: 18, font: fontName, spacing: officialSpacing, keepNext: true }),
        textCell('SIGNATURE', { width: 2700, borders: noneBorders, bold: true, size: 18, font: fontName, spacing: officialSpacing, keepNext: true })
      ]
    })
  ];

  committee.slice(0, 5).forEach((member, idx) => {
    bocOfficialRows.push(
      new TableRow({
        cantSplit: true,
        children: [
          textCell(`${idx + 1}`, { width: 500, borders: noneBorders, bold: true, size: 18, font: fontName, spacing: officialSpacing }),
          textCell(member.name || '', { width: 3600, borders: noneBorders, bold: true, size: 18, font: fontName, alignment: AlignmentType.LEFT, margins: nameMargins, spacing: officialSpacing }),
          textCell(member.designation || '', { width: 2400, borders: noneBorders, bold: true, size: 18, font: fontName, spacing: officialSpacing }),
          textCell('..........................', { width: 2700, borders: noneBorders, size: 18, font: fontName, spacing: officialSpacing })
        ]
      })
    );
  });

  const bottomSectionRow = new TableRow({
    cantSplit: true,
    children: [
      new TableCell({
        width: { size: 9200, type: WidthType.DXA },
        borders: noneBorders,
        children: [
          new Paragraph({
            keepNext: true,
            spacing: { before: 20, after: 40 },
            children: [
              new TextRun({
                text: 'BOC OFFICIALS',
                bold: true,
                underline: { type: UnderlineType.SINGLE },
                font: fontName,
                size: 20
              })
            ]
          }),
          new Table({
            rows: bocOfficialRows,
            width: { size: 100, type: WidthType.PERCENTAGE }
          })
        ]
      }),
      new TableCell({
        width: { size: 5938, type: WidthType.DXA },
        borders: noneBorders,
        children: [
          new Paragraph({
            alignment: receiptAlignment,
            keepNext: true,
            spacing: { before: 20, after: 20 },
            children: [new TextRun({ text: opts.receiptText || 'Received ................originals & duplicates of the above tender.', bold: true, font: fontName, size: 18 })]
          }),
          new Paragraph({
            alignment: receiptAlignment,
            keepNext: true,
            spacing: { before: 20, after: 20 },
            children: [new TextRun({ text: 'Name        :..............................', bold: true, font: fontName, size: 18 })]
          }),
          new Paragraph({
            alignment: receiptAlignment,
            keepNext: true,
            spacing: { before: 20, after: 20 },
            children: [new TextRun({ text: 'Designation :..............................', bold: true, font: fontName, size: 18 })]
          }),
          new Paragraph({
            alignment: receiptAlignment,
            spacing: { before: 20, after: 20 },
            children: [new TextRun({ text: 'Signature   :..............................', bold: true, font: fontName, size: 18 })]
          })
        ]
      })
    ]
  });

  return new Table({
    rows: [bottomSectionRow],
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
  });
}

function buildFooter(text = 'WPSII') {
  if (!text) return null;
  return new Paragraph({
    alignment: AlignmentType.RIGHT,
    spacing: { before: 80, after: 0 },
    children: [
      new TextRun({
        text,
        bold: true,
        font: 'Times New Roman',
        size: 19
      })
    ]
  });
}

module.exports = {
  PRINTABLE_WIDTH_DXA,
  PRINTABLE_HEIGHT_DXA,
  estimateWrappedLines,
  computeDocxDynamicRowHeightDxa,
  thinBorder,
  allBorders,
  noBorder,
  noneBorders,
  getA4LandscapeSectionProperties,
  textCell,
  formatDocxDateTime,
  resolveOpeningDateTimeParts,
  formatOpeningDateTime,
  resolveBidderBankPivDisplay,
  formatBondTypeDisplay,
  isBidderPiv,
  buildTopBlock,
  buildOfficialsAndReceipt,
  buildFooter,
  formatDotDate,
  formatTenderNumberForSheet,
  Paragraph,
  TextRun,
  TableCell,
  TableRow,
  Table,
  WidthType,
  AlignmentType,
  UnderlineType,
  BorderStyle,
  PageOrientation
};
