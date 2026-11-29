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

function buildSecurityServicesDocx(data) {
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
  paragraphs.push(new Paragraph({ spacing: { before: 80, after: 60 } }));

  // 18-Column Table setup (Total = 15138 DXA)
  const colDxa = [
    495,  // 0. OFFER NO
    1600, // 1. NAME & ADDRESS OF THE BIDDER
    685,  // 2. DUPLICATE RECEIVED
    1476, // 3. DISCRIPTION
    762,  // 4. With Commission
    762,  // 5. Without Commission
    647,  // 6. EPF (Paid to employee)
    647,  // 7. ETF (Paid to employee)
    647,  // 8. EPF (Paid from shift)
    762,  // 9. Price Per 12 hr. Including EPF & ETF
    800,  // 10. Commission for 12 hrs
    800,  // 11. Total Cost excluding VAT
    685,  // 12. VAT Component
    650,  // 13. Bank / PIV
    652,  // 14. Branch
    650,  // 15. Bond No:
    838,  // 16. Bid Bond Expired On
    514,  // 17. NO OF PAGES
    1066  // 18. Remaks
  ];

  const bidSecurityAmt = data.bidSecurityAmount || 'RS.70,000.00';
  const descRowA = data.descriptionRowA || 'Per Person per 12 hr. shift Without firearms';
  const descRowB = data.descriptionRowB || 'Total amount for 366 days & 4 Units(Excluding Taxes)';

  const makeSpannedHeader = (colIdx, text) => {
    return textCell(text, {
      width: colDxa[colIdx],
      rowSpan: 2,
      bold: true,
      font: fontName,
      size: 14,
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 80 }
    });
  };

  const headerRow1 = [
    makeSpannedHeader(0, 'OFFER\nNO'),
    makeSpannedHeader(1, 'NAME & ADDRESS OF\nTHE BIDDER'),
    makeSpannedHeader(2, 'DUPLICATE\nRECEIVED'),
    makeSpannedHeader(3, 'DISCRIPTION'),
    textCell('Price per person per 12-hr. shift', {
      width: colDxa[4] + colDxa[5],
      columnSpan: 2,
      bold: true,
      font: fontName,
      size: 14,
      alignment: AlignmentType.CENTER
    }),
    textCell('Statutory Payments', {
      width: colDxa[6] + colDxa[7] + colDxa[8],
      columnSpan: 3,
      bold: true,
      font: fontName,
      size: 14,
      alignment: AlignmentType.CENTER
    }),
    makeSpannedHeader(9, 'Price Per 12\nhr. Including\nEPF & ETF'),
    makeSpannedHeader(10, 'Commission\nfor 12 hrs'),
    makeSpannedHeader(11, 'Total Cost\nexcluding\nVAT'),
    makeSpannedHeader(12, 'VAT\nComponent'),
    textCell(`VALUE OF THE BID SECURITY ${bidSecurityAmt}`, {
      width: colDxa[13] + colDxa[14] + colDxa[15] + colDxa[16],
      columnSpan: 4,
      bold: true,
      font: fontName,
      size: 14,
      alignment: AlignmentType.CENTER
    }),
    makeSpannedHeader(17, 'NO OF\nPAGES'),
    makeSpannedHeader(18, 'Remaks')
  ];

  const headerRow2 = [
    textCell('With\nCommission', { width: colDxa[4], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER }),
    textCell('Without\nCommission', { width: colDxa[5], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER }),
    textCell('EPF\n(Paid to\nemployee)', { width: colDxa[6], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER }),
    textCell('ETF\n(Paid to\nemployee)', { width: colDxa[7], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER }),
    textCell('EPF\n(Paid from\nshift)', { width: colDxa[8], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER }),
    textCell('Bank/PIV', { width: colDxa[13], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER }),
    textCell('Branch', { width: colDxa[14], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER }),
    textCell('Bond No:', { width: colDxa[15], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER }),
    textCell('Bid Bond\nExpired On', { width: colDxa[16], bold: true, font: fontName, size: 13, alignment: AlignmentType.CENTER })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  ];

  const totalBlocks = Math.max(1, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 2)));
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const descLabels = [descRowA, descRowB];

  for (let b = 0; b < totalBlocks; b++) {
    const bData = bidders[b] || null;
    const bidderName = bData?.nameAndAddress || bData?.name || '';

    for (let r = 0; r < 2; r++) {
      const isFirst = r === 0;
      const rowCells = [];

      if (isFirst) {
        rowCells.push(textCell(bData ? `${b + 1}` : '', { width: colDxa[0], rowSpan: 2, alignment: AlignmentType.CENTER, font: fontName, size: 15 }));
        rowCells.push(textCell(bidderName, { width: colDxa[1], rowSpan: 2, font: fontName, size: 15 }));
        rowCells.push(textCell(bData?.duplicateReceived || '', { width: colDxa[2], rowSpan: 2, alignment: AlignmentType.CENTER, font: fontName, size: 15 }));
      }

      rowCells.push(textCell(descLabels[r], { width: colDxa[3], font: fontName, size: 13 }));
      const rowAKeys = [
        'ratesShiftWithoutFirearms',
        'priceC',
        'epfEmployeeD',
        'etfEmployeeE',
        'epfShiftF',
        'priceInclEpfCF',
        'commission12Hr',
        'totalCostExclVat',
        'vatComponent'
      ];
      for (let c = 4; c <= 12; c++) {
        const key = rowAKeys[c - 4];
        const rawVal = isFirst && bData ? (bData?.values?.[key] ?? bData?.[key] ?? '') : '';
        const strVal = rawVal !== undefined && rawVal !== null ? String(rawVal) : '';
        rowCells.push(textCell(strVal, { width: colDxa[c], alignment: AlignmentType.CENTER, font: fontName, size: 14 }));
      }

      if (isFirst) {
        const branchStr = bData?.bidSecurity?.type === 'piv' ? '' : (bData?.bidSecurity?.branch || bData?.branch || '');
        rowCells.push(textCell(bData?.bankPiv || '', { width: colDxa[13], rowSpan: 2, alignment: AlignmentType.CENTER, font: fontName, size: 15 }));
        rowCells.push(textCell(branchStr, { width: colDxa[14], rowSpan: 2, alignment: AlignmentType.CENTER, font: fontName, size: 15 }));
        rowCells.push(textCell(bData?.bondNo || '', { width: colDxa[15], rowSpan: 2, alignment: AlignmentType.CENTER, font: fontName, size: 15 }));
        rowCells.push(textCell(bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || '', { width: colDxa[16], rowSpan: 2, alignment: AlignmentType.CENTER, font: fontName, size: 15 }));
        rowCells.push(textCell(bData?.noOfPages !== undefined ? String(bData.noOfPages) : '', { width: colDxa[17], rowSpan: 2, alignment: AlignmentType.CENTER, font: fontName, size: 15 }));
        rowCells.push(textCell(bData?.remarks || bData?.remaks || '', { width: colDxa[18], rowSpan: 2, font: fontName, size: 15 }));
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
  buildSecurityServicesDocx,
  generateOpeningSheetDocx: buildSecurityServicesDocx
};
