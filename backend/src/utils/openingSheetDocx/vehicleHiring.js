const {
  PRINTABLE_WIDTH_DXA,
  thinBorder,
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

function buildVehicleHiringDocx(data) {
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
  paragraphs.push(new Paragraph({ spacing: { before: 100, after: 80 } }));

  // 15-Column Bidders Table
  const colDxa = [
    640,  // 0. OFFER NO
    2038, // 1. NAME & ADDRESS OF THE BIDDER
    1000, // 2. DUPLICATE RECEIVED
    960,  // 3. CAPITAL COST (CC)
    960,  // 4. RUNNING COST (RC)
    960,  // 5. FUEL ECONOMY ( e )
    1120, // 6. BID PRICES PER.(2000KM)
    940,  // 7. VEHICLE NO
    940,  // 8. YEAR OF REGISTRA.
    940,  // 9. VEHICLE TYPE
    800,  // 10. BANK / PIV
    800,  // 11. Branch
    840,  // 12. BOND NO:
    1120, // 13. BID BOND EXPIERD ON
    880   // 14. NO OF PAGES
  ]; // Sum = 15138

  const bidSecurityAmt = data.bidSecurityAmount || '5,000/-';

  const makeSpannedHeader = (colIdx, text) => {
    return textCell(text, {
      width: colDxa[colIdx],
      rowSpan: 2,
      bold: true,
      font: fontName,
      size: 15,
      alignment: AlignmentType.CENTER,
      spacing: { before: 100, after: 100 }
    });
  };

  const headerRow1 = [
    makeSpannedHeader(0, 'OFFER\nNO'),
    makeSpannedHeader(1, 'NAME & ADDRESS OF\nTHE BIDDER'),
    makeSpannedHeader(2, 'DUPLICATE\nRECEIVED'),
    makeSpannedHeader(3, 'CAPITAL\nCOST (CC)'),
    makeSpannedHeader(4, 'RUNNING\nCOST (RC)'),
    makeSpannedHeader(5, 'FUEL\nECONOMY\n(e) (km/L)'),
    makeSpannedHeader(6, 'BID PRICES\nPER.(2000KM)'),
    textCell('DETAILS OF THE VEHICLE', {
      width: colDxa[7] + colDxa[8] + colDxa[9],
      columnSpan: 3,
      bold: true,
      font: fontName,
      size: 15,
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 60 }
    }),
    textCell(`VALUE OF THE BID SECURITY ${bidSecurityAmt}`, {
      width: colDxa[10] + colDxa[11] + colDxa[12] + colDxa[13],
      columnSpan: 4,
      bold: true,
      font: fontName,
      size: 15,
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 40 }
    }),
    makeSpannedHeader(14, 'NO OF\nPAGES')
  ];

  const headerRow2 = [
    textCell('VEHICLE\nNO', { width: colDxa[7], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER }),
    textCell('YEAR OF\nREGISTRA.', { width: colDxa[8], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER }),
    textCell('VEHICLE\nTYPE', { width: colDxa[9], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER }),
    textCell('BANK /\nPIV', { width: colDxa[10], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER }),
    textCell('Branch', { width: colDxa[11], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER }),
    textCell('BOND\nNO:', { width: colDxa[12], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER }),
    textCell('BID BOND\nEXPIERD ON', { width: colDxa[13], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  ];

  const totalRows = Math.max(1, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 4)));
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];

  for (let r = 0; r < totalRows; r++) {
    const bData = bidders[r] || null;
    const rowCells = [
      textCell(bData ? `${r + 1}` : '', { width: colDxa[0], alignment: AlignmentType.CENTER, font: fontName, size: 16, spacing: { before: 200, after: 200 } }),
      textCell(bData?.nameAndAddress || bData?.name || '', { width: colDxa[1], font: fontName, size: 16, spacing: { before: 200, after: 200 } }),
      textCell(bData?.duplicateReceived || '', { width: colDxa[2], font: fontName, size: 16 }),
      textCell('', { width: colDxa[3] }),
      textCell('', { width: colDxa[4] }),
      textCell('', { width: colDxa[5] }),
      textCell('', { width: colDxa[6] }),
      textCell(bData?.vehicleNo || '', { width: colDxa[7], font: fontName, size: 16, spacing: { before: 200, after: 200 } }),
      textCell(bData?.yearOfRegistration || '', { width: colDxa[8], font: fontName, size: 16, spacing: { before: 200, after: 200 } }),
      textCell(bData?.vehicleType || '', { width: colDxa[9], font: fontName, size: 16, spacing: { before: 200, after: 200 } }),
      textCell(resolveBidderBankPivDisplay(bData, false), { width: colDxa[10], alignment: AlignmentType.CENTER, font: fontName, size: 16, spacing: { before: 200, after: 200 } }),
      textCell(isBidderPiv(bData) ? '' : (bData?.bidSecurity?.branch || bData?.branch || ''), { width: colDxa[11], alignment: AlignmentType.CENTER, font: fontName, size: 16, spacing: { before: 200, after: 200 } }),
      textCell(bData?.bondNo || '', { width: colDxa[12], alignment: AlignmentType.CENTER, font: fontName, size: 16, spacing: { before: 200, after: 200 } }),
      textCell(bData?.bidBondExpiredDate || bData?.bidBondExpieredOn || '', { width: colDxa[13], alignment: AlignmentType.CENTER, font: fontName, size: 16, spacing: { before: 200, after: 200 } }),
      textCell(bData?.noOfPages !== undefined ? String(bData.noOfPages) : '', { width: colDxa[14], alignment: AlignmentType.CENTER, font: fontName, size: 16, spacing: { before: 200, after: 200 } })
    ];
    tableRows.push(new TableRow({ children: rowCells }));
  }

  paragraphs.push(
    new Table({
      rows: tableRows,
      width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
    })
  );

  paragraphs.push(new Paragraph({ spacing: { before: 120, after: 80 } }));
  paragraphs.push(buildOfficialsAndReceipt(data));

  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) paragraphs.push(footer);

  return paragraphs;
}

module.exports = {
  buildVehicleHiringDocx,
  generateOpeningSheetDocx: buildVehicleHiringDocx
};
