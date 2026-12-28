const { VerticalAlign } = require('docx');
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

  // 14-Column Bidders Table (Branch removed)
  const colDxa = [
    640,  // 0. OFFER NO
    2438, // 1. NAME & ADDRESS OF THE BIDDER
    1000, // 2. DUPLICATE RECEIVED
    960,  // 3. CAPITAL COST (CC)
    960,  // 4. RUNNING COST (RC)
    960,  // 5. FUEL ECONOMY ( e )
    1120, // 6. BID PRICES PER.(2000KM)
    940,  // 7. VEHICLE NO
    940,  // 8. YEAR OF REGISTRA.
    940,  // 9. VEHICLE TYPE
    1200, // 10. BANK / PIV
    840,  // 11. BOND NO:
    1120, // 12. BID BOND EXPIERD ON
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
      verticalAlign: VerticalAlign.CENTER,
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
      verticalAlign: VerticalAlign.CENTER,
      spacing: { before: 60, after: 60 }
    }),
    textCell(`VALUE OF THE BID SECURITY ${bidSecurityAmt}`, {
      width: colDxa[10] + colDxa[11] + colDxa[12],
      columnSpan: 3,
      bold: true,
      font: fontName,
      size: 15,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      spacing: { before: 40, after: 40 }
    }),
  ];

  const headerRow2 = [
    textCell('VEHICLE\nNO', { width: colDxa[7], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER }),
    textCell('YEAR OF\nREGISTRA.', { width: colDxa[8], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER }),
    textCell('VEHICLE\nTYPE', { width: colDxa[9], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER }),
    textCell('BANK /\nPIV', { width: colDxa[10], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER }),
    textCell('BOND\nNO:', { width: colDxa[11], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER }),
    textCell('BID BOND\nEXPIERD ON', { width: colDxa[12], bold: true, font: fontName, size: 14, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  ];

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const totalRows = Math.max(4, Math.min(12, bidders.length > 0 ? bidders.length : (parseInt(data.rowCount, 10) || 4)));

  for (let r = 0; r < totalRows; r++) {
    const bData = bidders[r] || null;
    const cellOpts = (colIdx, align = AlignmentType.CENTER) => ({
      width: colDxa[colIdx],
      alignment: align,
      verticalAlign: VerticalAlign.CENTER,
      font: fontName,
      size: 16,
      spacing: { before: 180, after: 180 }
    });
    const rowCells = [
      textCell(bData ? (bData.offerNo || `${r + 1}`) : '', cellOpts(0)),
      textCell(bData?.nameAndAddress || bData?.bidderNameAddress || bData?.name || '', cellOpts(1, AlignmentType.CENTER)),
      textCell(bData?.duplicateReceived || '', cellOpts(2)),
      textCell(bData?.capitalCost !== undefined && bData?.capitalCost !== '' ? String(bData.capitalCost) : '', cellOpts(3)),
      textCell(bData?.runningCost !== undefined && bData?.runningCost !== '' ? String(bData.runningCost) : '', cellOpts(4)),
      textCell(bData?.fuelEconomy !== undefined && bData?.fuelEconomy !== '' ? String(bData.fuelEconomy) : '', cellOpts(5)),
      textCell(bData?.bidPrices2000km !== undefined && bData?.bidPrices2000km !== '' ? String(bData.bidPrices2000km) : '', cellOpts(6)),
      textCell(bData?.vehicleNo || '', cellOpts(7)),
      textCell(bData?.yearOfRegistra || bData?.yearOfRegistration || '', cellOpts(8)),
      textCell(bData?.vehicleType || '', cellOpts(9)),
      textCell(resolveBidderBankPivDisplay(bData, false), cellOpts(10)),
      textCell(bData?.bondNo || '', cellOpts(11)),
      textCell(bData?.bidBondExpiredDate || bData?.bidBondExpierdOn || '', cellOpts(12)),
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
