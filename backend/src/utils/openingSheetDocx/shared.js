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
  PageOrientation
} = require('docx');
const { formatDotDate, formatTenderNumberForSheet } = require('../openingSheetPdfGenerator');

const PRINTABLE_WIDTH_DXA = 15138;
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

function buildTopBlock(data, opts = {}) {
  const fontName = 'Times New Roman';
  const labelWidth = opts.labelWidth || 3800;
  const colonWidth = opts.colonWidth || 400;
  const valWidth = opts.valWidth || 10938;

  const formattedTenderNo = formatTenderNumberForSheet(data.tenderNumber);
  const openingDateStr = formatDotDate(data.openingDate);
  const openingTimeStr = (data.openingTime || '10.00A.M.').trim();
  const dateTimeVal = openingDateStr ? `${openingTimeStr}   ${openingDateStr}` : openingTimeStr;
  const tenderDesc = (data.sheetDescription || data.tenderDescription || '').trim();

  const rowsData = [
    { label: opts.tenderNumLabel || 'TENDER NUMBER', val: formattedTenderNo, bold: !!opts.boldValues },
    { label: opts.descLabel || 'DISCRIPTION OF THE TENDER', val: tenderDesc, bold: true },
    { label: opts.dateLabel || 'DATE & TIME OF THE OPENING', val: dateTimeVal, bold: !!opts.boldValues }
  ];

  const tableRows = rowsData.map(r => new TableRow({
    children: [
      textCell(r.label, { width: labelWidth, borders: noneBorders, bold: true, size: 20, font: fontName, spacing: { before: 30, after: 30 } }),
      textCell(':', { width: colonWidth, borders: noneBorders, bold: true, size: 20, font: fontName, alignment: AlignmentType.CENTER, spacing: { before: 30, after: 30 } }),
      textCell(r.val, { width: valWidth, borders: noneBorders, bold: r.bold, size: 20, font: fontName, spacing: { before: 30, after: 30 } })
    ]
  }));

  return new Table({
    rows: tableRows,
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
  });
}

function buildOfficialsAndReceipt(data) {
  const fontName = 'Times New Roman';
  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
      ];

  const nameMargins = { left: 113, right: 60 }; // ~2mm left indent
  const bocOfficialRows = [
    new TableRow({
      children: [
        textCell('', { width: 500, borders: noneBorders }),
        textCell('NAME', { width: 3600, borders: noneBorders, bold: true, size: 18, font: fontName, alignment: AlignmentType.LEFT, margins: nameMargins }),
        textCell('DESIGNATION', { width: 2400, borders: noneBorders, bold: true, size: 18, font: fontName }),
        textCell('SIGNATURE', { width: 2700, borders: noneBorders, bold: true, size: 18, font: fontName })
      ]
    })
  ];

  committee.slice(0, 5).forEach((member, idx) => {
    bocOfficialRows.push(
      new TableRow({
        children: [
          textCell(`${idx + 1}`, { width: 500, borders: noneBorders, bold: true, size: 18, font: fontName }),
          textCell(member.name || '', { width: 3600, borders: noneBorders, bold: true, size: 18, font: fontName, alignment: AlignmentType.LEFT, margins: nameMargins }),
          textCell(member.designation || '', { width: 2400, borders: noneBorders, bold: true, size: 18, font: fontName }),
          textCell('..........................', { width: 2700, borders: noneBorders, size: 18, font: fontName })
        ]
      })
    );
  });

  const bottomSectionRow = new TableRow({
    children: [
      new TableCell({
        width: { size: 9200, type: WidthType.DXA },
        borders: noneBorders,
        children: [
          new Paragraph({
            spacing: { before: 30, after: 60 },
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
            spacing: { before: 30, after: 30 },
            children: [new TextRun({ text: 'Received ................originals & duplicates of the above tender.', bold: true, font: fontName, size: 18 })]
          }),
          new Paragraph({
            spacing: { before: 30, after: 30 },
            children: [new TextRun({ text: 'Name        :..............................', bold: true, font: fontName, size: 18 })]
          }),
          new Paragraph({
            spacing: { before: 30, after: 30 },
            children: [new TextRun({ text: 'Designation :..............................', bold: true, font: fontName, size: 18 })]
          }),
          new Paragraph({
            spacing: { before: 30, after: 30 },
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
  thinBorder,
  allBorders,
  noBorder,
  noneBorders,
  getA4LandscapeSectionProperties,
  textCell,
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
