const { calcJanitorialTotals, getBidderJanitorialLocations } = require('../janitorialCalc');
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

function buildJanitorialServicesDocx(data) {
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

  // 19 columns scaled to 15138 DXA
  const colDxa = [
    1618, 654, 1028, 514, 607, 748, 794, 607, 981, 981, 950, 748, 928, 580, 623, 580, 748, 514, 936
  ]; // Sum = 15138

  const bidSecurityAmt = data.bidSecurityAmount || 'Rs.50,000.00';
  const totalRowLabelText = data.totalRowLabel || 'Total price for janitorial service per year including cost of materials, janitors and Supervisors (including VAT)';

  const makeSpannedHeader = (colIdx, text) => {
    return textCell(text, {
      width: colDxa[colIdx],
      rowSpan: 2,
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 60 }
    });
  };

  const headerRow1 = [
    makeSpannedHeader(0, 'NAME & ADDRESS OF\nTHE BIDDER'),
    makeSpannedHeader(1, 'DUPLICATE\nRECEIVED'),
    textCell('', { width: colDxa[2], rowSpan: 2 }),
    textCell('No. of employees to be employed', {
      width: colDxa[3] + colDxa[4],
      columnSpan: 2,
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER
    }),
    textCell('Rate per day per 1 employee', {
      width: colDxa[5] + colDxa[6],
      columnSpan: 2,
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER
    }),
    makeSpannedHeader(7, 'No of Days\nper month'),
    makeSpannedHeader(8, 'Total Price per\nmonth (Excluding\nVAT) (d)=a x c'),
    makeSpannedHeader(9, 'Total Price for Materials\n& equipment per month\n(Excluding VAT) ( e )'),
    makeSpannedHeader(10, 'Total Price for Janitorial\nServices (materials &\nemployees) (f) = d+e'),
    makeSpannedHeader(11, 'Total VAT\nComponent\nper month (g)'),
    makeSpannedHeader(12, 'Total Price per Year\nwith VAT in SL Rupees\nI=(f+g)x12'),
    textCell(`Value of Bid Security ${bidSecurityAmt}`, {
      width: colDxa[13] + colDxa[14] + colDxa[15] + colDxa[16],
      columnSpan: 4,
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER
    }),
    makeSpannedHeader(17, 'No of\nPages'),
    makeSpannedHeader(18, 'REMAKS')
  ];

  const headerRow2 = [
    textCell('Janitors', { width: colDxa[3], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER }),
    textCell('Supervisors', { width: colDxa[4], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER }),
    textCell('With\ncommission', { width: colDxa[5], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER }),
    textCell('Without\ncommission', { width: colDxa[6], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER }),
    textCell('Bank/PIV', { width: colDxa[13], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER }),
    textCell('Branch', { width: colDxa[14], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER }),
    textCell('Bond No.', { width: colDxa[15], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER }),
    textCell('Bid Bond\nExpired Date', { width: colDxa[16], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  ];

  const totalBlocks = Math.max(1, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 2)));
  const locationRows = Array.isArray(data.locationRows) && data.locationRows.length > 0
    ? data.locationRows
    : [
        { name: 'Office of Area Engineer', janitors: '02', supervisors: '-', daysPerMonth: '26' },
        { name: 'Area Maintenance Unit', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Avissawell CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Hanwella CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Padukka CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Avissawella Area', janitors: '-', supervisors: '01', daysPerMonth: '26' }
      ];

  const numLocRows = locationRows.length;
  const rowsPerBlock = numLocRows + 1;
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];

  for (let b = 0; b < totalBlocks; b++) {
    const bData = bidders[b] || null;
    const bidderName = bData?.nameAndAddress || bData?.name || '';
    const dup = bData?.duplicateReceived || '';
    const bLocs = getBidderJanitorialLocations(bData, locationRows);
    const bNumLocRows = bLocs.length;
    const bRowsPerBlock = bNumLocRows + 1;

    for (let r = 0; r <= bNumLocRows; r++) {
      const isFirst = r === 0;
      const isTotal = r === bNumLocRows;
      const rowCells = [];

      if (isFirst) {
        rowCells.push(textCell(bidderName, { width: colDxa[0], rowSpan: bRowsPerBlock, font: fontName, size: 15 }));
        rowCells.push(textCell(dup, { width: colDxa[1], rowSpan: bRowsPerBlock, alignment: AlignmentType.CENTER, font: fontName, size: 15 }));
      }

      if (!isTotal) {
        const loc = bLocs[r];
        const jTotals = bData ? calcJanitorialTotals(bData) : { d: '', e: '', f: '', g: '', totalPerYear: '' };
        rowCells.push(textCell(loc.locationName || '', { width: colDxa[2], font: fontName, size: 12 }));
        rowCells.push(textCell(loc.janitors || '', { width: colDxa[3], alignment: AlignmentType.CENTER, font: fontName, size: 14 }));
        rowCells.push(textCell(loc.supervisors || '', { width: colDxa[4], alignment: AlignmentType.CENTER, font: fontName, size: 14 }));
        rowCells.push(textCell(loc.rateWithCommission ? String(loc.rateWithCommission) : '', { width: colDxa[5], alignment: AlignmentType.CENTER, font: fontName, size: 14 }));
        rowCells.push(textCell(loc.rateWithoutCommission ? String(loc.rateWithoutCommission) : '', { width: colDxa[6], alignment: AlignmentType.CENTER, font: fontName, size: 14 }));
        rowCells.push(textCell(loc.daysPerMonth || '', { width: colDxa[7], alignment: AlignmentType.CENTER, font: fontName, size: 14 }));
        rowCells.push(textCell(loc.totalPricePerMonth ? String(loc.totalPricePerMonth) : '', { width: colDxa[8], alignment: AlignmentType.CENTER, font: fontName, size: 14 }));
        if (isFirst) {
          const spanVals = [jTotals.e, jTotals.f, jTotals.g, jTotals.totalPerYear];
          for (let c = 9; c <= 12; c++) {
            rowCells.push(textCell(spanVals[c - 9], { width: colDxa[c], rowSpan: bNumLocRows, alignment: AlignmentType.CENTER, font: fontName, size: 14 }));
          }
        }
      } else {
        const jTotals = bData ? calcJanitorialTotals(bData) : { totalPerYear: '' };
        const totalSpanDxa = colDxa.slice(2, 12).reduce((a, b) => a + b, 0);
        rowCells.push(textCell(totalRowLabelText, { width: totalSpanDxa, columnSpan: 10, bold: true, font: fontName, size: 13 }));
        rowCells.push(textCell(jTotals.totalPerYear, { width: colDxa[12], alignment: AlignmentType.CENTER, font: fontName, size: 14 }));
      }

      if (isFirst) {
        const branchStr = bData?.bidSecurity?.type === 'piv' ? '' : (bData?.bidSecurity?.branch || bData?.branch || '');
        const bidSecVals = [
          bData?.bankPiv || '',
          branchStr,
          bData?.bondNo || '',
          bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || '',
          bData?.noOfPages || '',
          bData?.remarks || bData?.remaks || ''
        ];
        for (let s = 0; s < 6; s++) {
          rowCells.push(textCell(bidSecVals[s], {
            width: colDxa[13 + s],
            rowSpan: bRowsPerBlock,
            alignment: AlignmentType.CENTER,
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

  paragraphs.push(new Paragraph({ spacing: { before: 120, after: 80 } }));
  paragraphs.push(buildOfficialsAndReceipt(data));

  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) paragraphs.push(footer);

  return paragraphs;
}

module.exports = {
  buildJanitorialServicesDocx,
  generateOpeningSheetDocx: buildJanitorialServicesDocx
};
