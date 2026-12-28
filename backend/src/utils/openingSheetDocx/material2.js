/**
 * Dedicated Word (.docx) layout generator for "Material 2" (sheetType: "material_2").
 * Currently a full standalone copy of Material 1 (buildMaterialsSupplyDocx).
 * Customize this file once the official Material 2 opening sheet layout is finalized.
 */

const { VerticalAlign } = require('docx');
const {
  PRINTABLE_WIDTH_DXA,
  PRINTABLE_HEIGHT_DXA,
  estimateWrappedLines,
  computeDocxDynamicRowHeightDxa,
  textCell,
  resolveBidderBankPivDisplay,
  isBidderPiv,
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

function buildMaterial2Docx(data) {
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

  paragraphs.push(
    buildTopBlock(data, {
      boldValues: true,
      defaultTime: '10.00A.M.',
      timePlaceholder: '10.00A.M.'
    })
  );
  paragraphs.push(new Paragraph({ spacing: { before: 40, after: 40 } }));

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
      verticalAlign: VerticalAlign.CENTER,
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
      verticalAlign: VerticalAlign.CENTER,
      spacing: { before: 40, after: 40 }
    }),
    makeSpannedHeader(12, 'REMAKS')
  ];

  const headerRow2 = [
    textCell('BANK /\nPIV', { width: colDxa[8], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER }),
    textCell('Branch', { width: colDxa[9], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER }),
    textCell('BOND\nNO:', { width: colDxa[10], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER }),
    textCell('BID BOND\nEXPIERED ON', { width: colDxa[11], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  ];

  const totalBlocks = Math.max(
    1,
    Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 2))
  );
  const rawItems = Array.isArray(data.items) && data.items.length > 0
    ? data.items
    : [{ description: 'Material 2 Supply Item', qty: '10', unit: 'Nos' }];

  const itemsList = rawItems.map(it => ({
    description: it.description || '',
    qtyFormatted: `${it.qty || ''} ${it.unit || 'Nos'}`.trim()
  }));

  const itemsPerBlock = Math.max(1, itemsList.length);
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];

  const descLines = estimateWrappedLines(data.sheetDescription || data.tenderDescription || '', 88);
  const committeeLen = Array.isArray(data.committee) && data.committee.length > 0 ? Math.min(5, data.committee.length) : 3;
  const blocksOnPage1 = Math.min(3, totalBlocks);
  const rowHeightDxa = computeDocxDynamicRowHeightDxa({
    printableHeightDxa: PRINTABLE_HEIGHT_DXA,
    titleAndTopDxa: 1100 + descLines * 240,
    tableHeaderDxa: 900,
    footerDxa: Math.max(1850, 750 + committeeLen * 320),
    gapDxa: 360,
    rowCount: blocksOnPage1 * itemsPerBlock,
    minRowDxa: 640,
    maxRowDxa: 1400
  });
  const rowCellMargins = descLines >= 3 ? { top: 20, bottom: 20, left: 40, right: 40 } : undefined;
  const rowCellSpacing = descLines >= 3 ? { before: 20, after: 20 } : undefined;

  for (let b = 0; b < totalBlocks; b++) {
    const bData = bidders[b] || null;
    const bidderName = bData?.nameAndAddress || bData?.name || '';

    for (let r = 0; r < itemsPerBlock; r++) {
      const isFirst = r === 0;
      const it = itemsList[r];
      const rowCells = [];

      if (isFirst) {
        rowCells.push(textCell(`${b + 1}`, { width: colDxa[0], rowSpan: itemsPerBlock, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, font: fontName, size: 16, margins: rowCellMargins, spacing: rowCellSpacing }));
        rowCells.push(textCell(bidderName, { width: colDxa[1], rowSpan: itemsPerBlock, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, font: fontName, size: 16, margins: rowCellMargins, spacing: rowCellSpacing }));
      }

      rowCells.push(textCell(it.description || '', { width: colDxa[2], alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, font: fontName, size: 15, margins: rowCellMargins, spacing: rowCellSpacing }));
      rowCells.push(textCell(it.qtyFormatted || '', { width: colDxa[3], alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, font: fontName, size: 15, margins: rowCellMargins, spacing: rowCellSpacing }));

      const priceVals = [
        bData?.unitPriceWithoutVat || bData?.values?.unitPriceWithoutVat || '',
        bData?.totalPriceWithoutVat || bData?.values?.totalPriceWithoutVat || '',
        bData?.totalVat || bData?.values?.totalVat || '',
        bData?.totalPriceWithVat || bData?.values?.totalPriceWithVat || ''
      ];
      for (let c = 4; c <= 7; c++) {
        rowCells.push(textCell(priceVals[c - 4] || '', { width: colDxa[c], alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, font: fontName, size: 14, margins: rowCellMargins, spacing: rowCellSpacing }));
      }

      if (isFirst) {
        const branchStr = isBidderPiv(bData) ? '' : (bData?.bidSecurity?.branch || bData?.branch || '');
        const trailingVals = [
          resolveBidderBankPivDisplay(bData, false),
          branchStr,
          bData?.bondNo || '',
          bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || bData?.bidBondExpieredOn || '',
          bData?.remarks || bData?.remaks || ''
        ];
        for (let s = 0; s < 5; s++) {
          rowCells.push(textCell(trailingVals[s], {
            width: colDxa[8 + s],
            rowSpan: itemsPerBlock,
            alignment: AlignmentType.CENTER,
            verticalAlign: VerticalAlign.CENTER,
            font: fontName,
            size: 15,
            margins: rowCellMargins,
            spacing: rowCellSpacing
          }));
        }
      }

      tableRows.push(new TableRow({ cantSplit: true, height: { value: rowHeightDxa, rule: 'atLeast' }, children: rowCells }));
    }
  }

  paragraphs.push(
    new Table({
      rows: tableRows,
      width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
    })
  );

  paragraphs.push(new Paragraph({ keepNext: true, spacing: { before: 60, after: 40 } }));
  paragraphs.push(buildOfficialsAndReceipt(data));

  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) paragraphs.push(footer);

  return paragraphs;
}

module.exports = {
  buildMaterial2Docx,
  generateOpeningSheetDocx: buildMaterial2Docx
};
