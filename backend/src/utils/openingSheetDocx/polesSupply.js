const { VerticalAlign } = require('docx');
const {
  PRINTABLE_WIDTH_DXA,
  thinBorder,
  textCell,
  resolveBidderBankPivDisplay,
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

/**
 * Builds Poles Supply DOCX elements (A4 Landscape)
 * Two-level header with 11 columns:
 * 1. Offer No (spans 2 rows, 4.5%)
 * 2. NAME & ADDRESS OF THE BIDDER (spans 2 rows, 24.5%)
 * 3. Duplicate (spans 2 rows, 5.0%)
 * 4. Unit Price per Pole in Figures Rs. (with transport, loading & unloading cost) (spans 2 rows, 10.0%)
 * 5. Total Amount Without VAT Rs. (with transport, loading & unloading cost) (spans 2 rows, 10.0%)
 * 6. Total VAT Component Rs. (spans 2 rows, 9.5%)
 * 7. Total Amount with VAT Rs. (with transport, loading & unloading cost) (spans 2 rows, 10.0%)
 * 8-10. Group "Value of the Bid Security {bidSecurityAmount}" with 3 sub-columns:
 *       Bank/PIV (5.5%) | Bond No. (5.5%) | Bid Bond Expired on (6.0%)
 * 11. Remarks (spans 2 rows, 9.5%)
 */
function buildPolesSupplyDocx(data) {
  const fontName = 'Times New Roman';
  const paragraphs = [];

  // 1. Heading (centered, bold, 13pt)
  const headingText = data.companyHeading || 'Electricity Distribution Lanka (Private) Limited';
  paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 100 },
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

  // 2. Top Block:
  // TENDER NUMBER               : {tenderNumber}
  // DISCRIPTION OF THE TENDER   : {sheetDescription}  (keep "DISCRIPTION")
  // DATE & TIME OF THE OPENING  : {openingDate} at {openingTime}
  paragraphs.push(buildTopBlock(data, {
    labelWidth: 3800,
    colonWidth: 400,
    valWidth: 10938,
    boldValues: false,
    dateTimeSeparator: ' at ',
    defaultTime: '10.00am',
    timePlaceholder: '10.00am'
  }));

  paragraphs.push(
      new Paragraph({
        spacing: { before: 40, after: 40 },
        children: [new TextRun({ text: '', size: 8 })]
      })
  );

  // 3. 11-Column Table Setup (Total = 15138 DXA)
  const colDxa = [
    681, 3709, 757, 1514, 1514, 1438, 1514, 833, 833, 908, 1437
  ];

  const bidSecurityAmt = data.bidSecurityAmount || 'Rs.815,000.00';
  const headerSize = 14; // 7pt

  const makeSpannedHeader = (colIdx, text) => {
    return textCell(text, {
      width: colDxa[colIdx],
      rowSpan: 2,
      bold: true,
      font: fontName,
      size: headerSize,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      spacing: { before: 35, after: 35 }
    });
  };

  const headerRow1 = [
    makeSpannedHeader(0, 'Offer No'),
    makeSpannedHeader(1, 'NAME & ADDRESS OF THE BIDDER'),
    makeSpannedHeader(2, 'Duplicate'),
    makeSpannedHeader(3, 'Unit Price per Pole in Figures Rs. (with transport, loading & unloading cost)'),
    makeSpannedHeader(4, 'Total Amount Without VAT Rs. (with transport, loading & unloading cost)'),
    makeSpannedHeader(5, 'Total VAT Component Rs.'),
    makeSpannedHeader(6, 'Total Amount with VAT Rs. (with transport, loading & unloading cost)'),
    textCell(`Value of the Bid Security ${bidSecurityAmt}`, {
      width: colDxa[7] + colDxa[8] + colDxa[9],
      columnSpan: 3,
      bold: true,
      font: fontName,
      size: headerSize,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      spacing: { before: 25, after: 25 }
    }),
    makeSpannedHeader(10, 'Remarks')
  ];

  const headerRow2 = [
    textCell('Bank/PIV', { width: colDxa[7], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: 20, after: 20 } }),
    textCell('Bond No.', { width: colDxa[8], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: 20, after: 20 } }),
    textCell('Bid Bond Expired on', { width: colDxa[9], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: 20, after: 20 } })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  ];

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const requestedRows = Math.min(12, parseInt(data.rowCount, 10) || 4);
  const totalRows = Math.max(4, bidders.length, requestedRows);

  // Tuned so 4 rows (plus header, BOC officials & footer) fit cleanly on 1 A4 Landscape page
  let rowPad = 280;
  if (totalRows <= 4) rowPad = 280;
  else if (totalRows === 5) rowPad = 210;
  else if (totalRows === 6) rowPad = 160;
  else if (totalRows <= 8) rowPad = 110;
  else rowPad = 70;

  for (let r = 0; r < totalRows; r++) {
    const bData = bidders[r] || null;
    const bidderName = bData?.nameAndAddress || bData?.name || '';
    const dupStr = bData?.duplicate || bData?.duplicateReceived || '';

    const rowCells = [
      textCell(bData ? `${r + 1}` : '', {
        width: colDxa[0],
        bold: true,
        font: fontName,
        size: 15,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(bidderName, {
        width: colDxa[1],
        font: fontName,
        size: 15,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(dupStr, {
        width: colDxa[2],
        font: fontName,
        size: 15,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(bData?.unitPriceFigures ? String(bData.unitPriceFigures) : '', { width: colDxa[3], font: fontName, size: 14, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: rowPad, after: rowPad } }),
      textCell(bData?.totalWithoutVat ? String(bData.totalWithoutVat) : '', { width: colDxa[4], font: fontName, size: 14, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: rowPad, after: rowPad } }),
      textCell(bData?.totalVat ? String(bData.totalVat) : '', { width: colDxa[5], font: fontName, size: 14, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: rowPad, after: rowPad } }),
      textCell(bData?.totalWithVat ? String(bData.totalWithVat) : '', { width: colDxa[6], font: fontName, size: 14, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: rowPad, after: rowPad } }),
      textCell(resolveBidderBankPivDisplay(bData, false), {
        width: colDxa[7],
        font: fontName,
        size: 14,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(bData?.bondNo || '', {
        width: colDxa[8],
        font: fontName,
        size: 14,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || '', {
        width: colDxa[9],
        font: fontName,
        size: 14,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(bData?.remarks || '', {
        width: colDxa[10],
        font: fontName,
        size: 14,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing: { before: rowPad, after: rowPad }
      })
    ];

    tableRows.push(new TableRow({ children: rowCells }));
  }

  paragraphs.push(
      new Table({
        rows: tableRows,
        width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
      })
  );

  // 4. BOC Officials & Receipt block
  paragraphs.push(
      new Paragraph({
        spacing: { before: 60, after: 40 },
        children: [new TextRun({ text: '', size: 8 })]
      })
  );
  paragraphs.push(buildOfficialsAndReceipt(data));

  // 5. Footer (WPSII)
  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) paragraphs.push(footer);

  return paragraphs;
}

module.exports = {
  buildPolesSupplyDocx,
  generateOpeningSheetDocx: buildPolesSupplyDocx
};