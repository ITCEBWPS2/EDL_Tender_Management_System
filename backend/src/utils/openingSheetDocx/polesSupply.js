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

/**
 * Builds Poles Supply DOCX elements (A4 Landscape, matching sheet 8.jpg)
 * Two-level header with 13 columns:
 * 1. Offer No (spans 2 rows, ~4.5%)
 * 2. NAME & ADDRESS OF THE BIDDER (spans 2 rows, ~19%)
 * 3. Duplicate (spans 2 rows, ~5%)
 * 4. Unit Price per Pole in Figures Rs. (with transport, loading & unloading cost) (spans 2 rows, ~9.5%)
 * 5. Unit Price per Pole in words (with transport, loading & unloading cost) (spans 2 rows, ~9.5%)
 * 6. Total Amount Without VAT Rs. (with transport, loading & unloading cost) (spans 2 rows, ~9.5%)
 * 7. Total VAT Component Rs. (spans 2 rows, ~9%)
 * 8. Total Amount with VAT Rs. (with transport, loading & unloading cost) (spans 2 rows, ~9.5%)
 * 9-11. Group "Value of the Bid Security Rs.{bidSecurityAmount}" with sub-columns:
 *       Bank/PIV (~5%) | Bond No. (~5.5%) | Bid Bond Expired on (~5.5%)
 * 12. No of Pages (spans 2 rows, ~4%)
 * 13. Remarks (spans 2 rows, ~9%)
 */
function buildPolesSupplyDocx(data) {
  const fontName = 'Times New Roman';
  const paragraphs = [];

  // 1. Heading (centered, bold, 13pt)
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

  // 2. Top Block:
  // TENDER NUMBER               : {tenderNumber}
  // DISCRIPTION OF THE TENDER   : {sheetDescription}  (keep "DISCRIPTION")
  // DATE & TIME OF THE OPENING  : {openingDate} at {openingTime}
  const openingDateStr = data.openingDateFormatted || '';
  const openingTimeStr = data.openingTime || '10.00am';
  const dateTimeVal = openingDateStr ? `${openingDateStr} at ${openingTimeStr}` : `at ${openingTimeStr}`;

  paragraphs.push(buildTopBlock({
    ...data,
    openingTime: dateTimeVal
  }, {
    labelWidth: 3800,
    colonWidth: 400,
    valWidth: 10938,
    boldValues: false
  }));

  paragraphs.push(new Paragraph({ spacing: { before: 60, after: 60 } }));

  // 3. 13-Column Table Setup (Total = 15138 DXA)
  // Col 0: Offer No (680 dxa ~4.5%)
  // Col 1: NAME & ADDRESS OF THE BIDDER (2878 dxa ~19%)
  // Col 2: Duplicate (755 dxa ~5%)
  // Col 3: Unit Price in Figures (1440 dxa ~9.5%)
  // Col 4: Unit Price in words (1440 dxa ~9.5%)
  // Col 5: Total Amount Without VAT (1440 dxa ~9.5%)
  // Col 6: Total VAT Component (1360 dxa ~9%)
  // Col 7: Total Amount with VAT (1440 dxa ~9.5%)
  // Col 8: Bank/PIV (755 dxa ~5%)
  // Col 9: Bond No. (835 dxa ~5.5%)
  // Col 10: Bid Bond Expired on (835 dxa ~5.5%)
  // Col 11: No of Pages (605 dxa ~4%)
  // Col 12: Remarks (1475 dxa ~9%)
  // Sum = 680 + 2878 + 755 + 1440 + 1440 + 1440 + 1360 + 1440 + 755 + 835 + 835 + 605 + 1475 = 15138 DXA
  const colDxa = [
    680, 2878, 755, 1440, 1440, 1440, 1360, 1440, 755, 835, 835, 605, 1475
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
      spacing: { before: 40, after: 40 }
    });
  };

  const headerRow1 = [
    makeSpannedHeader(0, 'Offer No'),
    makeSpannedHeader(1, 'NAME & ADDRESS OF THE BIDDER'),
    makeSpannedHeader(2, 'Duplicate'),
    makeSpannedHeader(3, 'Unit Price per Pole in Figures Rs. (with transport, loading & unloading cost)'),
    makeSpannedHeader(4, 'Unit Price per Pole in words (with transport, loading & unloading cost)'),
    makeSpannedHeader(5, 'Total Amount Without VAT Rs. (with transport, loading & unloading cost)'),
    makeSpannedHeader(6, 'Total VAT Component Rs.'),
    makeSpannedHeader(7, 'Total Amount with VAT Rs. (with transport, loading & unloading cost)'),
    textCell(`Value of the Bid Security ${bidSecurityAmt}`, {
      width: colDxa[8] + colDxa[9] + colDxa[10],
      columnSpan: 3,
      bold: true,
      font: fontName,
      size: headerSize,
      alignment: AlignmentType.CENTER,
      spacing: { before: 30, after: 30 }
    }),
    makeSpannedHeader(11, 'No of Pages'),
    makeSpannedHeader(12, 'Remarks')
  ];

  const headerRow2 = [
    textCell('Bank/PIV', { width: colDxa[8], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 20, after: 20 } }),
    textCell('Bond No.', { width: colDxa[9], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 20, after: 20 } }),
    textCell('Bid Bond Expired on', { width: colDxa[10], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 20, after: 20 } })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  ];

  const totalRows = Math.max(1, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 4)));
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];

  // Row height is ~28-32mm, which translates to taller spacing for hand writing
  // For 4 bidders, padding is about 320 twips before & after
  let rowPad = 320;
  if (totalRows <= 4) rowPad = 340;
  else if (totalRows === 5) rowPad = 260;
  else rowPad = 180;

  for (let r = 0; r < totalRows; r++) {
    const bData = bidders[r] || null;
    const bidderName = bData?.nameAndAddress || bData?.name || '';
    const dupStr = bData?.duplicate || bData?.duplicateReceived || '';

    const rowCells = [
      textCell(`${r + 1}`, {
        width: colDxa[0],
        bold: true,
        font: fontName,
        size: 15,
        alignment: AlignmentType.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(bidderName, {
        width: colDxa[1],
        font: fontName,
        size: 15,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(dupStr, {
        width: colDxa[2],
        font: fontName,
        size: 15,
        alignment: AlignmentType.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell('', { width: colDxa[3], spacing: { before: rowPad, after: rowPad } }),
      textCell('', { width: colDxa[4], spacing: { before: rowPad, after: rowPad } }),
      textCell('', { width: colDxa[5], spacing: { before: rowPad, after: rowPad } }),
      textCell('', { width: colDxa[6], spacing: { before: rowPad, after: rowPad } }),
      textCell('', { width: colDxa[7], spacing: { before: rowPad, after: rowPad } }),
      textCell(bData?.bankPiv || '', {
        width: colDxa[8],
        font: fontName,
        size: 14,
        alignment: AlignmentType.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(bData?.bondNo || '', {
        width: colDxa[9],
        font: fontName,
        size: 14,
        alignment: AlignmentType.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || '', {
        width: colDxa[10],
        font: fontName,
        size: 14,
        alignment: AlignmentType.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(bData?.noOfPages !== undefined ? String(bData.noOfPages) : '', {
        width: colDxa[11],
        font: fontName,
        size: 14,
        alignment: AlignmentType.CENTER,
        spacing: { before: rowPad, after: rowPad }
      }),
      textCell(bData?.remarks || '', {
        width: colDxa[12],
        font: fontName,
        size: 14,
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
  paragraphs.push(new Paragraph({ spacing: { before: 80, after: 60 } }));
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

