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
  TableCell,
  WidthType,
  AlignmentType
} = require('./shared');

function buildLotWiseBidsDocx(data) {
  const fontName = 'Times New Roman';
  const headingSize = 24; // 12pt
  const bodySize = 16;    // 8pt
  const headerSize = 14;  // 7pt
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
          size: headingSize
        })
      ]
    })
  );

  paragraphs.push(buildTopBlock(data, {
    labelWidth: 3600,
    colonWidth: 300,
    valWidth: 11238,
    boldValues: false
  }));
  paragraphs.push(new Paragraph({ spacing: { before: 60, after: 60 } }));

  // 12 Columns Setup (Total: 15138 DXA)
  const colWidths = [750, 2738, 950, 550, 1500, 1500, 1000, 1100, 1300, 1250, 750, 1750];

  const totalBlocks = Math.max(1, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 4)));
  const lotsPerBlock = Math.max(1, Math.min(20, parseInt(data.lotCount, 10) || 6));
  const tableRows = [];

  const bidPricesGroupW = colWidths[3] + colWidths[4] + colWidths[5];
  const secGroupW = colWidths[6] + colWidths[7] + colWidths[8] + colWidths[9];
  const secLabel = data.bidSecurityAmount && data.bidSecurityAmount.trim()
    ? `VALUE OF THE BID SECURITY ${data.bidSecurityAmount.trim()}`
    : 'VALUE OF THE BID SECURITY';

  const makeSpannedHeader = (colIdx, text, pad = 80) => {
    return textCell(text, {
      width: colWidths[colIdx],
      rowSpan: 2,
      bold: true,
      font: fontName,
      size: headerSize,
      alignment: AlignmentType.CENTER,
      spacing: { before: pad, after: pad }
    });
  };

  const headerRow1 = [
    makeSpannedHeader(0, 'OFFER NO'),
    makeSpannedHeader(1, 'NAME & ADDRESS OF THE BIDDER'),
    makeSpannedHeader(2, 'DUPLICATE\nRECEIVED', 60),
    textCell('BID PRICES', {
      width: bidPricesGroupW,
      columnSpan: 3,
      bold: true,
      font: fontName,
      size: headerSize,
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 40 }
    }),
    textCell(secLabel, {
      width: secGroupW,
      columnSpan: 4,
      bold: true,
      font: fontName,
      size: headerSize,
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 40 }
    }),
    makeSpannedHeader(10, 'NO OF\nPAGES', 60),
    makeSpannedHeader(11, 'REMAKS')
  ];

  const headerRow2 = [
    textCell('Lot\nNo.', { width: colWidths[3], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 30, after: 30 } }),
    textCell('Price\n(Excluding VAT)', { width: colWidths[4], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 30, after: 30 } }),
    textCell('Price\n(Including VAT)', { width: colWidths[5], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 30, after: 30 } }),
    textCell('BANK / PIV', { width: colWidths[6], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 40, after: 40 } }),
    textCell('Branch', { width: colWidths[7], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 40, after: 40 } }),
    textCell('BOND NO:', { width: colWidths[8], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 40, after: 40 } }),
    textCell('BID BOND\nEXPIERED ON', { width: colWidths[9], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 30, after: 30 } })
  ];

  tableRows.push(
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  );

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  for (let b = 0; b < totalBlocks; b++) {
    const bData = bidders[b] || null;
    const offerNoStr = bData?.offerNo || `${b + 1}`;
    const bidderNameStr = bData?.name || bData?.bidderName || '';
    const dupStr = bData?.duplicateReceived !== undefined && bData?.duplicateReceived !== null
      ? (bData.duplicateReceived === true || bData.duplicateReceived === 'Yes' || bData.duplicateReceived === 'Y' ? 'Yes' : (bData.duplicateReceived === false || bData.duplicateReceived === 'No' || bData.duplicateReceived === 'N' ? 'No' : String(bData.duplicateReceived)))
      : '';
    const pagesStr = bData?.noOfPages !== undefined && bData?.noOfPages !== null ? String(bData.noOfPages) : '';
    const remarksStr = bData?.remarks || bData?.remaks || '';

    for (let l = 0; l < lotsPerBlock; l++) {
      const rowCells = [];

      if (l === 0) {
        rowCells.push(textCell(offerNoStr, { width: colWidths[0], rowSpan: lotsPerBlock, bold: true, font: fontName, size: bodySize, alignment: AlignmentType.CENTER }));
        rowCells.push(textCell(bidderNameStr, { width: colWidths[1], rowSpan: lotsPerBlock, font: fontName, size: bodySize }));
        rowCells.push(textCell(dupStr, { width: colWidths[2], rowSpan: lotsPerBlock, font: fontName, size: bodySize, alignment: AlignmentType.CENTER }));
      }

      rowCells.push(textCell(String(l + 1), { width: colWidths[3], bold: true, font: fontName, size: bodySize, alignment: AlignmentType.CENTER, spacing: { before: 20, after: 20 } }));
      rowCells.push(textCell('', { width: colWidths[4], spacing: { before: 20, after: 20 } }));
      rowCells.push(textCell('', { width: colWidths[5], spacing: { before: 20, after: 20 } }));
      rowCells.push(textCell('', { width: colWidths[6], spacing: { before: 20, after: 20 } }));
      rowCells.push(textCell('', { width: colWidths[7], spacing: { before: 20, after: 20 } }));
      rowCells.push(textCell('', { width: colWidths[8], spacing: { before: 20, after: 20 } }));
      rowCells.push(textCell('', { width: colWidths[9], spacing: { before: 20, after: 20 } }));

      if (l === 0) {
        rowCells.push(textCell(pagesStr, { width: colWidths[10], rowSpan: lotsPerBlock, font: fontName, size: bodySize, alignment: AlignmentType.CENTER }));
        rowCells.push(textCell(remarksStr, { width: colWidths[11], rowSpan: lotsPerBlock, font: fontName, size: bodySize }));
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

  paragraphs.push(new Paragraph({ spacing: { before: 100, after: 60 } }));
  paragraphs.push(buildOfficialsAndReceipt(data));

  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) paragraphs.push(footer);

  return paragraphs;
}

module.exports = {
  buildLotWiseBidsDocx,
  generateOpeningSheetDocx: buildLotWiseBidsDocx
};
