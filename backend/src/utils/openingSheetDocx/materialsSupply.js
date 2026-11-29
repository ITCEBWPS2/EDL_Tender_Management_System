const {
  PRINTABLE_WIDTH_DXA,
  thinBorder,
  textCell,
  buildTopBlock,
  buildOfficialsAndReceipt,
  buildFooter,
  Paragraph,
  TextRun,
  TableRow,
  Table,
  WidthType,
  AlignmentType
} = require('./shared');

function buildMaterialsSupplyDocx(data) {
  const fontName = 'Times New Roman';
  const paragraphs = [];

  const headingText = data.companyHeading || 'Electricity Distribution Lanka (Private) Limited';
  paragraphs.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 120 },
      children: [
        new TextRun({
          text: headingText,
          bold: true,
          font: fontName,
          size: 26
        })
      ]
    })
  );

  paragraphs.push(buildTopBlock(data, { boldValues: true }));
  paragraphs.push(new Paragraph({ spacing: { before: 60, after: 60 } }));

  // 13 Columns Setup (Sum = 15138 DXA)
  const colDxa = [
    850, 2450, 2100, 750, 1050, 1100, 900, 1100, 850, 880, 880, 1050, 1178
  ];

  const bidSecurityAmt = data.bidSecurityAmount || '20,000/-';

  const makeSpannedHeader = (colIdx, text) => {
    return textCell(text, {
      width: colDxa[colIdx],
      rowSpan: 2,
      bold: true,
      font: fontName,
      size: 14,
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 60 }
    });
  };

  const headerRow1 = [
    makeSpannedHeader(0, 'OFFER\nNO'),
    makeSpannedHeader(1, 'NAME & ADDRESS OF\nTHE BIDDER'),
    makeSpannedHeader(2, 'Item Description'),
    makeSpannedHeader(3, 'Qty'),
    makeSpannedHeader(4, 'UNIT PRICE\nWITHOUT\nVAT Rs.'),
    makeSpannedHeader(5, 'TOTAL PRICE\nWITHOUT\nVAT Rs.'),
    makeSpannedHeader(6, 'TOTAL VAT\nRs.'),
    makeSpannedHeader(7, 'TOTAL PRICE\nWITH VAT\nRs.'),
    textCell(`VALUE OF THE BID SECURITY ${bidSecurityAmt}`, {
      width: colDxa[8] + colDxa[9] + colDxa[10] + colDxa[11],
      columnSpan: 4,
      bold: true,
      font: fontName,
      size: 14,
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 40 }
    }),
    makeSpannedHeader(12, 'REMAKS')
  ];

  const headerRow2 = [
    textCell('BANK /\nPIV', { width: colDxa[8], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER }),
    textCell('Branch', { width: colDxa[9], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER }),
    textCell('BOND\nNO:', { width: colDxa[10], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER }),
    textCell('BID BOND\nEXPIERED ON', { width: colDxa[11], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  ];

  const totalBlocks = Math.max(1, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 2)));
  const rawItems = Array.isArray(data.items) && data.items.length > 0
    ? data.items
    : [{ description: 'Wearable Medium Voltage Detectors', qty: '15', unit: 'Nos' }];

  const itemsList = rawItems.map(it => ({
    description: it.description || '',
    qtyFormatted: `${it.qty || ''} ${it.unit || 'Nos'}`.trim()
  }));

  const itemsPerBlock = Math.max(1, itemsList.length);
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];

  for (let b = 0; b < totalBlocks; b++) {
    const bData = bidders[b] || null;
    const bidderName = bData?.nameAndAddress || bData?.name || '';

    for (let r = 0; r < itemsPerBlock; r++) {
      const isFirst = r === 0;
      const it = itemsList[r];
      const rowCells = [];

      if (isFirst) {
        rowCells.push(textCell(`${b + 1}`, { width: colDxa[0], rowSpan: itemsPerBlock, alignment: AlignmentType.CENTER, font: fontName, size: 16 }));
        rowCells.push(textCell(bidderName, { width: colDxa[1], rowSpan: itemsPerBlock, font: fontName, size: 16 }));
      }

      rowCells.push(textCell(it.description || '', { width: colDxa[2], font: fontName, size: 15 }));
      rowCells.push(textCell(it.qtyFormatted || '', { width: colDxa[3], alignment: AlignmentType.CENTER, font: fontName, size: 15 }));

      for (let c = 4; c <= 7; c++) {
        rowCells.push(textCell('', { width: colDxa[c] }));
      }

      if (isFirst) {
        const branchStr = bData?.bidSecurity?.type === 'piv' ? '' : (bData?.bidSecurity?.branch || bData?.branch || '');
        const trailingVals = [
          bData?.bankPiv || '',
          branchStr,
          bData?.bondNo || '',
          bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || bData?.bidBondExpieredOn || '',
          bData?.remarks || bData?.remaks || ''
        ];
        for (let s = 0; s < 5; s++) {
          rowCells.push(textCell(trailingVals[s], {
            width: colDxa[8 + s],
            rowSpan: itemsPerBlock,
            alignment: s === 4 ? AlignmentType.LEFT : AlignmentType.CENTER,
            font: fontName,
            size: 15
          }));
        }
      }

      tableRows.push(new TableRow({ children: rowCells }));
    }
  }

  paragraphs.push(
    new Table({
      rows: tableRows,
      width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
    })
  );

  paragraphs.push(new Paragraph({ spacing: { before: 80, after: 60 } }));
  paragraphs.push(buildOfficialsAndReceipt(data));

  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) paragraphs.push(footer);

  return paragraphs;
}

module.exports = {
  buildMaterialsSupplyDocx,
  generateOpeningSheetDocx: buildMaterialsSupplyDocx
};
