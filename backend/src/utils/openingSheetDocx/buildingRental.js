const { VerticalAlign } = require('docx');
const {
  PRINTABLE_WIDTH_DXA,
  thinBorder,
  noneBorders,
  textCell,
  buildFooter,
  formatDotDate,
  formatDocxDateTime,
  formatTenderNumberForSheet,
  Paragraph,
  TextRun,
  TableCell,
  TableRow,
  Table,
  WidthType,
  AlignmentType,
  UnderlineType
} = require('./shared');

function buildBuildingRentalDocx(data) {
  const fontName = 'Times New Roman';
  const normalSize = 24; // 12pt
  const paragraphs = [];

  const formattedTenderNo = formatTenderNumberForSheet(data.tenderNumber);
  const openingDateTimeStr = formatDocxDateTime(data, {
    separator: ' - ',
    defaultTime: '10.00 A.M.',
    datePlaceholder: '[Date]',
    timePlaceholder: '10.00 A.M.'
  });

  const topRows = [
    { label: 'Name of the Tender', val: data.sheetDescription || data.tenderDescription || '' },
    { label: 'Tender No.', val: formattedTenderNo },
    { label: 'Date & Time of the Opening', val: openingDateTimeStr }
  ];

  const topBlockTableRows = topRows.map(row => new TableRow({
    children: [
      textCell(row.label, { width: 3200, borders: noneBorders, font: fontName, size: normalSize, spacing: { before: 80, after: 80 } }),
      textCell(':', { width: 400, borders: noneBorders, font: fontName, size: normalSize, spacing: { before: 80, after: 80 } }),
      textCell(row.val, { width: 11538, borders: noneBorders, bold: true, font: fontName, size: normalSize, spacing: { before: 80, after: 80 } })
    ]
  }));

  paragraphs.push(
    new Table({
      rows: topBlockTableRows,
      width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
    })
  );

  paragraphs.push(new Paragraph({ spacing: { before: 180, after: 120 } }));

  // Bidders Table
  const columns = Array.isArray(data.tableColumns) && data.tableColumns.length >= 2
    ? data.tableColumns
    : ['Name & Address of the Bidder', 'Monthly Rental', 'No. of saft.', 'Remarks'];

  const colCount = columns.length;
  const serialColWidth = 1050; // DXA
  const remainingTableWidth = PRINTABLE_WIDTH_DXA - serialColWidth;

  const otherColWidths = [];
  if (colCount === 4) {
    otherColWidths.push(Math.round(remainingTableWidth * (38 / 93)));
    otherColWidths.push(Math.round(remainingTableWidth * (17 / 93)));
    otherColWidths.push(Math.round(remainingTableWidth * (17 / 93)));
    otherColWidths.push(Math.round(remainingTableWidth * (21 / 93)));
  } else {
    const firstCol = Math.round(remainingTableWidth * 0.35);
    const perOther = Math.round((remainingTableWidth - firstCol) / (colCount - 1));
    otherColWidths.push(firstCol);
    for (let i = 1; i < colCount; i++) otherColWidths.push(perOther);
  }

  const otherSum = otherColWidths.reduce((a, b) => a + b, 0);
  otherColWidths[0] += (remainingTableWidth - otherSum);

  const allColWidths = [serialColWidth, ...otherColWidths];
  const border8 = { top: thinBorder, bottom: thinBorder, left: thinBorder, right: thinBorder };

  const headerCells = [
    textCell('', { width: allColWidths[0], borders: border8, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER })
  ];

  for (let i = 0; i < colCount; i++) {
    headerCells.push(
      textCell(columns[i], {
        width: allColWidths[i + 1],
        borders: border8,
        bold: true,
        italics: true,
        font: fontName,
        size: 22,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing: { before: 160, after: 160 }
      })
    );
  }

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerCells })
  ];

  const totalRows = Math.max(3, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 3)));
  let beforeAfterPad = 420;
  if (totalRows === 4) beforeAfterPad = 300;
  else if (totalRows >= 5) beforeAfterPad = 220;

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  for (let r = 0; r < totalRows; r++) {
    const bData = bidders[r] || null;
    let cellValues = null;
    if (bData) {
      if (Array.isArray(bData)) cellValues = bData;
      else if (typeof bData === 'object') {
        cellValues = [
          bData.nameAndAddress || bData.name || '',
          bData.monthlyRental || bData.quotedPrice || '',
          bData.sqft || bData.saft || bData.deliveryPeriod || '',
          bData.remarks || ''
        ];
      }
    }

    const rowCells = [
      textCell(String(r + 1), {
        width: allColWidths[0],
        borders: border8,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        font: fontName,
        size: normalSize,
        spacing: { before: beforeAfterPad, after: beforeAfterPad }
      })
    ];

    for (let c = 0; c < colCount; c++) {
      const val = cellValues && cellValues[c] ? String(cellValues[c]) : '';
      rowCells.push(
        textCell(val, {
          width: allColWidths[c + 1],
          borders: border8,
          alignment: AlignmentType.CENTER,
          verticalAlign: VerticalAlign.CENTER,
          font: fontName,
          size: normalSize,
          spacing: { before: beforeAfterPad, after: beforeAfterPad }
        })
      );
    }

    tableRows.push(new TableRow({ children: rowCells }));
  }

  paragraphs.push(
    new Table({
      rows: tableRows,
      width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
    })
  );

  // Committee block
  paragraphs.push(new Paragraph({ spacing: { before: 200, after: 120 } }));
  paragraphs.push(
    new Paragraph({
      spacing: { before: 80, after: 140 },
      children: [
        new TextRun({ text: 'Tender Opening Committee:', bold: true, font: fontName, size: 24 })
      ]
    })
  );

  const nameMargins = { left: 113, right: 60 }; // ~2mm left indent
  const committeeHeaderRow = new TableRow({
    children: [
      textCell('', { width: 700, borders: noneBorders }),
      textCell('Name', { width: 4500, borders: noneBorders, bold: true, italics: true, underline: { type: UnderlineType.SINGLE }, font: fontName, size: 23, alignment: AlignmentType.LEFT, margins: nameMargins }),
      textCell('Designation', { width: 4500, borders: noneBorders, bold: true, italics: true, underline: { type: UnderlineType.SINGLE }, font: fontName, size: 23 }),
      textCell('Signature', { width: 5438, borders: noneBorders, bold: true, italics: true, underline: { type: UnderlineType.SINGLE }, font: fontName, size: 23 })
    ]
  });

  const committeeRows = [committeeHeaderRow];
  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [{ name: '', designation: '' }, { name: '', designation: '' }, { name: '', designation: '' }];

  committee.slice(0, 5).forEach((member, idx) => {
    committeeRows.push(
      new TableRow({
        children: [
          textCell(`${idx + 1}.`, { width: 700, borders: noneBorders, bold: true, italics: true, font: fontName, size: 23 }),
          textCell(member.name || '', { width: 4500, borders: noneBorders, bold: true, italics: true, font: fontName, size: 23, alignment: AlignmentType.LEFT, margins: nameMargins }),
          textCell(member.designation || '', { width: 4500, borders: noneBorders, bold: true, italics: true, font: fontName, size: 23 }),
          textCell('.......................................................', { width: 5438, borders: noneBorders, font: fontName, size: 22 })
        ]
      })
    );
  });

  paragraphs.push(
    new Table({
      rows: committeeRows,
      width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
    })
  );

  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) paragraphs.push(footer);

  return paragraphs;
}

module.exports = {
  buildBuildingRentalDocx,
  generateOpeningSheetDocx: buildBuildingRentalDocx
};
