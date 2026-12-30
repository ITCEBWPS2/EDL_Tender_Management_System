const { VerticalAlign, HeightRule, TableLayoutType } = require('docx');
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

  // Tuning constants (1440 dxa = 1 inch, 567 dxa ≈ 1 cm)
  const BIDDERS_PER_PAGE = 3;
  const MAX_BIDDERS = 10;
  const HEADER_ROW1_HEIGHT_DXA = 480;  // ~0.85 cm
  const HEADER_ROW2_HEIGHT_DXA = 520;  // ~0.92 cm
  const DATA_ROW_HEIGHT_DXA = 1680;    // ~2.96 cm per row (adjust here if margins differ)

  // 13-Column base widths (Branch removed, extra width redistributed to sum to 15138)
  const baseColDxa = [
    640,  // 0. OFFER NO
    2920, // 1. NAME & ADDRESS OF THE BIDDER
    1040, // 2. DUPLICATE RECEIVED
    980,  // 3. CAPITAL COST (CC)
    980,  // 4. RUNNING COST (RC)
    1080, // 5. FUEL ECONOMY (e) (km/L)
    1160, // 6. BID PRICES PER.(2000KM)
    960,  // 7. VEHICLE NO
    1020, // 8. YEAR OF REGISTRA.
    960,  // 9. VEHICLE TYPE
    1280, // 10. BANK / PIV
    880,  // 11. BOND NO:
    1238, // 12. BID BOND EXPIERD ON
  ];

  // Dynamically scale to match PRINTABLE_WIDTH_DXA exactly
  const targetWidth = PRINTABLE_WIDTH_DXA || 15138;
  const baseTotal = baseColDxa.reduce((sum, w) => sum + w, 0);
  const colDxa = baseColDxa.map((w) => Math.floor((w / baseTotal) * targetWidth));
  colDxa[1] += targetWidth - colDxa.reduce((sum, w) => sum + w, 0);

  const bidSecurityAmt = data.bidSecurityAmount || '5,000/-';

  const makeSpannedHeader = (colIdx, text) => {
    return textCell(text, {
      width: colDxa[colIdx],
      rowSpan: 2,
      bold: true,
      font: fontName,
      size: 16,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      spacing: { before: 80, after: 80 }
    });
  };

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const rawCount =
      bidders.length > 0
          ? bidders.length
          : (parseInt(data.rowCount, 10) || BIDDERS_PER_PAGE);
  const totalRows = Math.max(BIDDERS_PER_PAGE, Math.min(MAX_BIDDERS, rawCount));
  const totalPages = Math.ceil(totalRows / BIDDERS_PER_PAGE);

  const cellOpts = (colIdx, align = AlignmentType.CENTER) => ({
    width: colDxa[colIdx],
    alignment: align,
    verticalAlign: VerticalAlign.CENTER,
    font: fontName,
    size: 18,
    spacing: { before: 60, after: 60 }
  });

  const formatNumericField = (val) =>
      val !== undefined && val !== null && val !== '' ? String(val) : '';

  const compactSpacer = (afterDxa) =>
      new Paragraph({
        spacing: { before: 0, after: afterDxa, line: 80 },
        children: [new TextRun({ text: '', size: 6 })]
      });

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    // 1. Page heading
    paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          ...(pageIdx > 0 ? { pageBreakBefore: true } : {}),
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

    // 2. Top metadata block
    paragraphs.push(buildTopBlock(data, { boldValues: true }));
    paragraphs.push(compactSpacer(80));

    // 3. Fresh table headers per page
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
        size: 16,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing: { before: 60, after: 60 }
      }),
      textCell(`VALUE OF THE BID SECURITY ${bidSecurityAmt}`, {
        width: colDxa[10] + colDxa[11] + colDxa[12],
        columnSpan: 3,
        bold: true,
        font: fontName,
        size: 16,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing: { before: 60, after: 60 }
      }),
    ];

    const headerRow2 = [
      textCell('VEHICLE\nNO', { width: colDxa[7], bold: true, font: fontName, size: 15, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: 40, after: 40 } }),
      textCell('YEAR OF\nREGISTRA.', { width: colDxa[8], bold: true, font: fontName, size: 15, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: 40, after: 40 } }),
      textCell('VEHICLE\nTYPE', { width: colDxa[9], bold: true, font: fontName, size: 15, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: 40, after: 40 } }),
      textCell('BANK /\nPIV', { width: colDxa[10], bold: true, font: fontName, size: 15, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: 40, after: 40 } }),
      textCell('BOND\nNO:', { width: colDxa[11], bold: true, font: fontName, size: 15, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: 40, after: 40 } }),
      textCell('BID BOND\nEXPIERD ON', { width: colDxa[12], bold: true, font: fontName, size: 15, alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, spacing: { before: 40, after: 40 } })
    ];

    const tableRows = [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        height: { value: HEADER_ROW1_HEIGHT_DXA, rule: HeightRule.ATLEAST },
        children: headerRow1
      }),
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        height: { value: HEADER_ROW2_HEIGHT_DXA, rule: HeightRule.ATLEAST },
        children: headerRow2
      })
    ];

    // 4. Slice 3 bidders for this page and always render 3 tall rows
    const pageBidders = bidders.slice(
        pageIdx * BIDDERS_PER_PAGE,
        (pageIdx + 1) * BIDDERS_PER_PAGE
    );

    for (let rIdx = 0; rIdx < BIDDERS_PER_PAGE; rIdx++) {
      const globalRowIdx = pageIdx * BIDDERS_PER_PAGE + rIdx;
      const bData = pageBidders[rIdx] || null;

      const rowCells = [
        textCell(bData ? (bData.offerNo || `${globalRowIdx + 1}`) : '', cellOpts(0)),
        textCell(bData?.nameAndAddress || bData?.bidderNameAddress || bData?.name || '', cellOpts(1, AlignmentType.LEFT)),
        textCell(bData?.duplicateReceived || '', cellOpts(2)),
        textCell(formatNumericField(bData?.capitalCost), cellOpts(3)),
        textCell(formatNumericField(bData?.runningCost), cellOpts(4)),
        textCell(formatNumericField(bData?.fuelEconomy), cellOpts(5)),
        textCell(formatNumericField(bData?.bidPrices2000km), cellOpts(6)),
        textCell(bData?.vehicleNo || '', cellOpts(7)),
        textCell(bData?.yearOfRegistra || bData?.yearOfRegistration || '', cellOpts(8)),
        textCell(bData?.vehicleType || '', cellOpts(9)),
        textCell(resolveBidderBankPivDisplay(bData, false), cellOpts(10)),
        textCell(bData?.bondNo || '', cellOpts(11)),
        textCell(bData?.bidBondExpiredDate || bData?.bidBondExpierdOn || '', cellOpts(12)),
      ];

      tableRows.push(
          new TableRow({
            cantSplit: true,
            height: { value: DATA_ROW_HEIGHT_DXA, rule: HeightRule.ATLEAST },
            children: rowCells
          })
      );
    }

    paragraphs.push(
        new Table({
          rows: tableRows,
          width: { size: targetWidth, type: WidthType.DXA },
          columnWidths: colDxa,
          layout: TableLayoutType.FIXED
        })
    );

    // 5. Officials, receipt & footer pinned lower on the page
    paragraphs.push(compactSpacer(100));
    paragraphs.push(buildOfficialsAndReceipt(data));

    const footer = buildFooter(data.footerText || 'WPSII');
    if (footer) paragraphs.push(footer);
  }

  return paragraphs;
}

module.exports = {
  buildVehicleHiringDocx,
  generateOpeningSheetDocx: buildVehicleHiringDocx
};