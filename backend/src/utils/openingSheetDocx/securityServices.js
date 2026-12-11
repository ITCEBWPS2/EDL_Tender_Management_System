const {
  PRINTABLE_WIDTH_DXA,
  PRINTABLE_HEIGHT_DXA,
  estimateWrappedLines,
  computeDocxDynamicRowHeightDxa,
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
  WidthType,
  AlignmentType
} = require('./shared');
const { VerticalAlign } = require('docx');
const { formatMoneyFixed2, resolveSecurityMergedTotal } = require('../amountFormat');

function buildSecurityServicesDocx(data) {
  const fontName = 'Times New Roman';
  const paragraphs = [];

  const headingText = data.companyHeading || 'Electricity Distribution Lanka (Private) Limited';
  paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 60 },
        children: [
          new TextRun({
            text: headingText,
            bold: true,
            font: fontName,
            size: 24
          })
        ]
      })
  );

  paragraphs.push(buildTopBlock(data, { boldValues: true }));
  paragraphs.push(new Paragraph({ spacing: { before: 40, after: 40 } }));

  // 17-Column Table setup (Branch and NO OF PAGES removed; Total = 15138 DXA)
  const colDxa = [
    495,  // 0. OFFER NO
    1900, // 1. NAME & ADDRESS OF THE BIDDER
    685,  // 2. DUPLICATE RECEIVED
    1820, // 3. DISCRIPTION
    750,  // 4. With Commission
    750,  // 5. Without Commission
    635,  // 6. EPF (Paid to employee)
    635,  // 7. ETF (Paid to employee)
    635,  // 8. EPF (Paid from shift)
    750,  // 9. Price Per 12 hr. Including EPF & ETF
    785,  // 10. Commission for 12 hrs
    785,  // 11. Total Cost excluding VAT
    675,  // 12. VAT Component
    780,  // 13. Bank / PIV
    720,  // 14. Bond No:
    850,  // 15. Bid Bond Expired On
    1488  // 16. Remaks
  ];

  const bidSecurityAmt = data.bidSecurityAmount || 'RS.70,000.00';
  const descRowA = data.descriptionRowA || 'Per Person per 12 hr. shift Without firearms';

  const makeSpannedHeader = (colIdx, text) => {
    return textCell(text, {
      width: colDxa[colIdx],
      rowSpan: 2,
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 40 }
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
      size: 13,
      alignment: AlignmentType.CENTER,
      spacing: { before: 30, after: 30 }
    }),
    textCell('Statutory Payments', {
      width: colDxa[6] + colDxa[7] + colDxa[8],
      columnSpan: 3,
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER,
      spacing: { before: 30, after: 30 }
    }),
    makeSpannedHeader(9, 'Price Per 12\nhr. Including\nEPF & ETF'),
    makeSpannedHeader(10, 'Commission\nfor 12 hrs'),
    makeSpannedHeader(11, 'Total Cost\nexcluding\nVAT'),
    makeSpannedHeader(12, 'VAT\nComponent'),
    textCell(`VALUE OF THE BID SECURITY ${bidSecurityAmt}`, {
      width: colDxa[13] + colDxa[14] + colDxa[15],
      columnSpan: 3,
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER,
      spacing: { before: 30, after: 30 }
    }),
    makeSpannedHeader(16, 'Remaks')
  ];

  const headerRow2 = [
    textCell('With\nCommission', { width: colDxa[4], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER, spacing: { before: 25, after: 25 } }),
    textCell('Without\nCommission', { width: colDxa[5], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER, spacing: { before: 25, after: 25 } }),
    textCell('EPF\n(Paid to\nemployee)', { width: colDxa[6], bold: true, font: fontName, size: 11, alignment: AlignmentType.CENTER, spacing: { before: 25, after: 25 } }),
    textCell('ETF\n(Paid to\nemployee)', { width: colDxa[7], bold: true, font: fontName, size: 11, alignment: AlignmentType.CENTER, spacing: { before: 25, after: 25 } }),
    textCell('EPF\n(Paid from\nshift)', { width: colDxa[8], bold: true, font: fontName, size: 11, alignment: AlignmentType.CENTER, spacing: { before: 25, after: 25 } }),
    textCell('Bank/PIV', { width: colDxa[13], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER, spacing: { before: 25, after: 25 } }),
    textCell('Bond No:', { width: colDxa[14], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER, spacing: { before: 25, after: 25 } }),
    textCell('Bid Bond\nExpired On', { width: colDxa[15], bold: true, font: fontName, size: 12, alignment: AlignmentType.CENTER, spacing: { before: 25, after: 25 } })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  ];

  const rawCount = (Array.isArray(data.bidders) && data.bidders.length > 0)
      ? data.bidders.length
      : (parseInt(data.rowCount, 10) || 3);

  // Always render bidder blocks in groups of 3
  const totalBlocks = Math.min(12, Math.ceil(Math.max(3, rawCount) / 3) * 3);
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];

  const rowTemplates = (Array.isArray(data.security_config?.rowTemplates) && data.security_config.rowTemplates.length > 0)
      ? data.security_config.rowTemplates
      : [
        { id: 'r1', description: descRowA, layout: 'separate' },
        { id: 'r2', description: 'Total amount for 366 days (Excluding Taxes)', layout: 'merged' },
        { id: 'r3', description: 'Per Person per 9 hr. shift With firearms', layout: 'separate' },
        { id: 'r4', description: 'Total amount for 366 days (Excluding Taxes)', layout: 'merged' }
      ];

  const daysCount = data.security_config?.labels?.daysCount || 366;
  const rowsPerBidder = rowTemplates.length;

  const colIdByIndex = {
    4: 'price_with_comm',
    5: 'price_c',
    6: 'epf_paid_to_emp',
    7: 'etf_paid_to_emp',
    8: 'epf_paid_from_emp',
    9: 'price_incl_epf',
    10: 'commission_12hr',
    11: 'total_excl_vat',
    12: 'vat_component'
  };

  const legacyRow0Keys = {
    4: 'ratesShiftWithoutFirearms',
    5: 'priceC',
    6: 'epfEmployeeD',
    7: 'etfEmployeeE',
    8: 'epfShiftF',
    9: 'priceInclEpfCF',
    10: 'commission12Hr',
    11: 'totalCostExclVat',
    12: 'vatComponent'
  };

  const mergedRatesWidth = colDxa.slice(4, 13).reduce((sum, w) => sum + w, 0);
  const descLines = estimateWrappedLines(data.sheetDescription || data.tenderDescription || '', 88);
  const committeeLen = Array.isArray(data.committee) && data.committee.length > 0 ? Math.min(5, data.committee.length) : 3;
  const blocksOnPage1 = Math.min(3, totalBlocks);
  const subRowDxa = computeDocxDynamicRowHeightDxa({
    printableHeightDxa: PRINTABLE_HEIGHT_DXA,
    titleAndTopDxa: 1100 + descLines * 240,
    tableHeaderDxa: 950,
    footerDxa: Math.max(1850, 750 + committeeLen * 320),
    gapDxa: 320,
    rowCount: blocksOnPage1 * rowsPerBidder,
    minRowDxa: 300,
    maxRowDxa: 520
  });
  const tightCellSpacing = descLines >= 3 ? { before: 10, after: 10 } : { before: 15, after: 15 };
  const tightCellMargins = descLines >= 3 ? { top: 15, bottom: 15, left: 30, right: 30 } : undefined;

  for (let b = 0; b < totalBlocks; b++) {
    const bData = bidders[b] || null;
    const bidderName = bData?.bidderNameAddress || bData?.nameAndAddress || bData?.name || '';

    for (let r = 0; r < rowsPerBidder; r++) {
      const rt = rowTemplates[r];
      const isFirst = r === 0;
      const rowCells = [];

      const descText = String(rt.description || '')
          .replace(/\{days\}/gi, String(daysCount))
          .replace(/366/g, String(daysCount));

      if (isFirst) {
        rowCells.push(textCell(`${bData ? `${b + 1}` : ''}`, {
          width: colDxa[0],
          rowSpan: rowsPerBidder,
          alignment: AlignmentType.CENTER,
          font: fontName,
          size: 14,
          margins: tightCellMargins,
          spacing: tightCellSpacing
        }));

        rowCells.push(textCell(bidderName, {
          width: colDxa[1],
          rowSpan: rowsPerBidder,
          font: fontName,
          size: 13,
          spacing: tightCellSpacing
        }));

        rowCells.push(textCell(bData?.duplicateReceived || '', {
          width: colDxa[2],
          rowSpan: rowsPerBidder,
          alignment: AlignmentType.CENTER,
          font: fontName,
          size: 14,
          spacing: tightCellSpacing
        }));
      }

      rowCells.push(textCell(descText, {
        width: colDxa[3],
        font: fontName,
        size: 12,
        spacing: tightCellSpacing
      }));

      if (rt.layout === 'merged') {
        const mergedVal = resolveSecurityMergedTotal(bData, r);
        const formattedMerged = formatMoneyFixed2(mergedVal);

        rowCells.push(
            textCell(formattedMerged, {
              width: mergedRatesWidth,
              columnSpan: 9,
              alignment: AlignmentType.RIGHT,
              verticalAlign: VerticalAlign.CENTER,
              font: fontName,
              size: formattedMerged.length > 20 ? 12 : 13,
              margins: { top: 15, bottom: 15, left: 30, right: 60 },
              spacing: tightCellSpacing
            })
        );
      } else {
        for (let c = 4; c <= 12; c++) {
          const colId = colIdByIndex[c];

          let rawVal = bData
              ? (bData[`row_${r}_${colId}`] ?? bData?.values?.[`row_${r}_${colId}`])
              : '';

          if ((rawVal === undefined || rawVal === '') && isFirst && bData) {
            const legKey = legacyRow0Keys[c];
            rawVal = bData?.values?.[legKey] ?? bData?.[legKey] ?? '';
          }

          const strVal = formatMoneyFixed2(rawVal);

          rowCells.push(textCell(strVal, {
            width: colDxa[c],
            alignment: AlignmentType.RIGHT,
            verticalAlign: VerticalAlign.CENTER,
            font: fontName,
            size: strVal.length > 13 ? 11 : 13,
            margins: { top: 15, bottom: 15, left: 20, right: 45 },
            spacing: tightCellSpacing
          }));
        }
      }

      if (isFirst) {
        rowCells.push(textCell(resolveBidderBankPivDisplay(bData, false), {
          width: colDxa[13],
          rowSpan: rowsPerBidder,
          alignment: AlignmentType.CENTER,
          font: fontName,
          size: 13,
          spacing: tightCellSpacing
        }));

        rowCells.push(textCell(bData?.bondNo || '', {
          width: colDxa[14],
          rowSpan: rowsPerBidder,
          alignment: AlignmentType.CENTER,
          font: fontName,
          size: 13,
          spacing: tightCellSpacing
        }));

        rowCells.push(textCell(bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || '', {
          width: colDxa[15],
          rowSpan: rowsPerBidder,
          alignment: AlignmentType.CENTER,
          font: fontName,
          size: 13,
          spacing: tightCellSpacing
        }));

        rowCells.push(textCell(bData?.remarks || bData?.remaks || '', {
          width: colDxa[16],
          rowSpan: rowsPerBidder,
          font: fontName,
          size: 13,
          spacing: tightCellSpacing
        }));
      }

      tableRows.push(new TableRow({ cantSplit: true, height: { value: subRowDxa, rule: 'atLeast' }, children: rowCells }));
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
  buildSecurityServicesDocx,
  generateOpeningSheetDocx: buildSecurityServicesDocx
};