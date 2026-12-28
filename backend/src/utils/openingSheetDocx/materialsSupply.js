const { VerticalAlign } = require('docx');
const {
  PRINTABLE_WIDTH_DXA,
  PRINTABLE_HEIGHT_DXA,
  estimateWrappedLines,
  computeDocxDynamicRowHeightDxa,
  noBorder,
  noneBorders,
  textCell,
  resolveBidderBankPivDisplay,
  isBidderPiv,
  buildTopBlock,
  buildOfficialsAndReceipt,
  buildFooter,
  formatDotDate,
  formatTenderNumberForSheet,
  formatOpeningDateTime,
  Paragraph,
  TextRun,
  TableRow,
  Table,
  WidthType,
  AlignmentType
} = require('./shared');

function buildCircuitBreakersDocx(data) {
  const fontName = 'Times New Roman';
  const paragraphs = [];

  const headingText = (data.companyHeading || 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED').toUpperCase();
  paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 60 },
        children: [
          new TextRun({
            text: headingText,
            bold: true,
            font: fontName,
            size: 23
          })
        ]
      })
  );

  // Top metadata block matching preview (Tender No / Description of the Tender / Date & Time of the Opening)
  const formattedTenderNo = formatTenderNumberForSheet(data.tenderNumber);
  const tenderDesc = (data.sheetDescription || data.tenderDescription || '').trim();
  const openingDateStr = data.openingDateFormatted || formatDotDate(data.openingDate);
  const timeStr = (data.openingTime || '10.00am').trim();
  const dateTimeVal = openingDateStr ? `${timeStr}          ${openingDateStr}` : formatOpeningDateTime({
    date: openingDateStr,
    time: timeStr,
    defaultTime: '10.00am',
    spacer: '          '
  });

  const topRows = [
    { label: 'Tender No', val: formattedTenderNo },
    { label: 'Description of the Tender', val: tenderDesc },
    { label: 'Date & Time of the Opening', val: dateTimeVal }
  ].map(r => new TableRow({
    cantSplit: true,
    children: [
      textCell(r.label, { width: 3200, borders: noneBorders, bold: false, size: 19, font: fontName, spacing: { before: 15, after: 15 } }),
      textCell(r.val, { width: 11938, borders: noneBorders, bold: false, size: 19, font: fontName, spacing: { before: 15, after: 15 } })
    ]
  }));

  paragraphs.push(
      new Table({
        rows: topRows,
        width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
      })
  );
  paragraphs.push(new Paragraph({ spacing: { before: 20, after: 20 } }));

  // 13 Columns Setup (Sum = 15138 DXA = PRINTABLE_WIDTH_DXA)
  const colDxa = [
    580,  // 0: Offer No
    2350, // 1: Bidder's Name & Address
    2050, // 2: Item Description
    720,  // 3: Total Quantity (Nos)
    1120, // 4: Part / Model No
    1150, // 5: Unit Ex-Factory Price
    1180, // 6: Total Ex-Factory Price
    1550, // 7: Transport Charges
    920,  // 8: Bank/PIV
    720,  // 9: Bond No
    960,  // 10: Bid Bond Expired on
    1188  // 12: Remarks
  ];

  const bidSecurityAmt = data.bidSecurityAmount || '5,000/-';
  const deliveryPlace = (data.deliveryPlace || 'a) WPS II stores at Kolonnawa').trim();

  const makeSpannedHeader = (colIdx, text) => {
    return textCell(text, {
      width: colDxa[colIdx],
      rowSpan: 2,
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 30, bottom: 30, left: 30, right: 30 },
      spacing: { before: 15, after: 15 }
    });
  };

  const headerRow1 = [
    makeSpannedHeader(0, 'Offer\nNo'),
    makeSpannedHeader(1, "Bidder's Name & Address"),
    makeSpannedHeader(2, 'Item Description'),
    makeSpannedHeader(3, 'Total\nQuantity\n(Nos)'),
    makeSpannedHeader(4, 'Part / Model\nNo of the\noffered item as\nstated in the\ncatalogue'),
    makeSpannedHeader(5, 'Unit Ex-\nFactory Price\n(in Bid\nCurrency),\nExcluding\nVAT'),
    makeSpannedHeader(6, 'Total Ex-\nFactory Price\nin Bid\nCurrency, (in\nLKR)\nExcluding\nVAT'),
    makeSpannedHeader(7, `Transport Charges to the\nplaces of delivery stated in\nthe Bid Data Sheet , (in\nLKR)\n${deliveryPlace}`),
    textCell(`Value of the Bid Security ${bidSecurityAmt}`, {
      width: colDxa[8] + colDxa[9] + colDxa[10],
      columnSpan: 3,
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 25, bottom: 25, left: 25, right: 25 },
      spacing: { before: 10, after: 10 }
    }),
    makeSpannedHeader(12, 'Remarks')
  ];

  const headerRow2 = [
    textCell('Bank/PIV', {
      width: colDxa[8],
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 25, bottom: 25, left: 25, right: 25 },
      spacing: { before: 10, after: 10 }
    }),
    textCell('Bond No', {
      width: colDxa[9],
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 25, bottom: 25, left: 25, right: 25 },
      spacing: { before: 10, after: 10 }
    }),
    textCell('Bid\nBond\nExpir\ned on', {
      width: colDxa[10],
      bold: true,
      font: fontName,
      size: 13,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 25, bottom: 25, left: 25, right: 25 },
      spacing: { before: 10, after: 10 }
    })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, cantSplit: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, cantSplit: true, children: headerRow2 })
  ];

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const requestedRows = parseInt(data.rowCount, 10) || 3;
  // Always show at least 3 bidder rows by default even if fewer bidders exist
  const totalBlocks = Math.max(3, Math.min(12, Math.max(bidders.length, requestedRows)));

  const rawItems = Array.isArray(data.items) && data.items.length > 0
      ? data.items
      : [{ description: 'Moulded Case Circuit Breakers (MCCB) 1600A - 4 Pole (Without Enclosure) with Cable Extension', qty: '10', unit: 'Nos' }];

  const itemsList = rawItems.map(it => ({
    description: it.description || '',
    qtyFormatted: `${it.qty ?? ''}`.trim()
  }));

  const itemsPerBlock = Math.max(1, itemsList.length);
  const descLines = estimateWrappedLines(tenderDesc, 95);
  const committeeLen = Array.isArray(data.committee) && data.committee.length > 0 ? Math.min(5, data.committee.length) : 3;
  const blocksOnPage1 = Math.min(4, totalBlocks);

  const rowHeightDxa = computeDocxDynamicRowHeightDxa({
    printableHeightDxa: PRINTABLE_HEIGHT_DXA,
    titleAndTopDxa: 880 + descLines * 200,
    tableHeaderDxa: 1150,
    footerDxa: Math.max(1550, 680 + committeeLen * 280),
    gapDxa: 180,
    rowCount: blocksOnPage1 * itemsPerBlock,
    minRowDxa: 520,
    maxRowDxa: 1150
  });

  const cellMargins = { top: 25, bottom: 25, left: 40, right: 40 };
  const cellSpacing = { before: 15, after: 15 };

  for (let b = 0; b < totalBlocks; b++) {
    const bData = bidders[b] || null;
    const hasBidder = Boolean(
        bData && (
            (bData.nameAndAddress || bData.name || '').trim() ||
            (bData.bondNo || '').trim() ||
            (bData.remarks || '').trim() ||
            (Array.isArray(bData.items) && bData.items.length > 0)
        )
    );
    const bidderName = bData?.nameAndAddress || bData?.name || '';

    for (let r = 0; r < itemsPerBlock; r++) {
      const isFirst = r === 0;
      const it = itemsList[r];
      const itemOffer = Array.isArray(bData?.items) ? bData.items[r] : null;
      const rowCells = [];

      if (isFirst) {
        rowCells.push(
            textCell(hasBidder ? `${b + 1}` : '', {
              width: colDxa[0],
              rowSpan: itemsPerBlock,
              alignment: AlignmentType.CENTER,
              verticalAlign: VerticalAlign.CENTER,
              font: fontName,
              size: 15,
              margins: cellMargins,
              spacing: cellSpacing
            })
        );
        rowCells.push(
            textCell(bidderName, {
              width: colDxa[1],
              rowSpan: itemsPerBlock,
              alignment: AlignmentType.CENTER,
              verticalAlign: VerticalAlign.CENTER,
              font: fontName,
              size: 15,
              margins: cellMargins,
              spacing: cellSpacing
            })
        );
      }

      rowCells.push(
          textCell(hasBidder ? (it.description || '') : '', {
            width: colDxa[2],
            alignment: AlignmentType.CENTER,
            verticalAlign: VerticalAlign.CENTER,
            font: fontName,
            size: 15,
            margins: cellMargins,
            spacing: cellSpacing
          })
      );
      rowCells.push(
          textCell(hasBidder ? (it.qtyFormatted || '') : '', {
            width: colDxa[3],
            alignment: AlignmentType.CENTER,
            verticalAlign: VerticalAlign.CENTER,
            font: fontName,
            size: 15,
            margins: cellMargins,
            spacing: cellSpacing
          })
      );

      const pickVal = (...keys) => {
        for (const k of keys) {
          if (itemOffer && itemOffer[k] !== undefined && itemOffer[k] !== null && String(itemOffer[k]).trim() !== '') {
            return itemOffer[k];
          }

          if (bData && bData[k] !== undefined && bData[k] !== null && String(bData[k]).trim() !== '') {
            return bData[k];
          }

          if (bData?.values && bData.values[k] !== undefined && bData.values[k] !== null && String(bData.values[k]).trim() !== '') {
            return bData.values[k];
          }
        }

        return '';
      };

      const partModel = pickVal(
          'partModelNo',
          'partNo',
          'modelNo',
          'catalogueModelNo',
          'col_4'
      );

      const unitExFactory = pickVal(
          'unitExFactoryPrice',
          'unitPriceWithoutVat',
          'unitPriceExclVat',
          'unitPrice',
          'col_5'
      );

      const totalExFactory = pickVal(
          'totalExFactoryPrice',
          'totalExFactoryPriceLkr',
          'totalPriceWithoutVat',
          'totalPriceExclVat',
          'totalWithoutVat',
          'totalPrice',
          'col_6'
      );

      const transportVal = pickVal(
          'transportCharges',
          'transportChargesLkr',
          'transportCost',
          'deliveryCharges',
          'col_7'
      );

      rowCells.push(
          textCell(String(partModel || ''), {
            width: colDxa[4],
            alignment: AlignmentType.CENTER,
            verticalAlign: VerticalAlign.CENTER,
            font: fontName,
            size: 15,
            margins: cellMargins,
            spacing: cellSpacing
          })
      );
      rowCells.push(
          textCell(String(unitExFactory || ''), {
            width: colDxa[5],
            alignment: AlignmentType.CENTER,
            verticalAlign: VerticalAlign.CENTER,
            font: fontName,
            size: 15,
            margins: cellMargins,
            spacing: cellSpacing
          })
      );
      rowCells.push(
          textCell(String(totalExFactory || ''), {
            width: colDxa[6],
            alignment: AlignmentType.CENTER,
            verticalAlign: VerticalAlign.CENTER,
            font: fontName,
            size: 15,
            margins: cellMargins,
            spacing: cellSpacing
          })
      );
      rowCells.push(
          textCell(String(transportVal || ''), {
            width: colDxa[7],
            alignment: AlignmentType.CENTER,
            verticalAlign: VerticalAlign.CENTER,
            font: fontName,
            size: 15,
            margins: cellMargins,
            spacing: cellSpacing
          })
      );

      if (isFirst) {
        const trailingCols = [
          { val: hasBidder ? resolveBidderBankPivDisplay(bData, false) : '', align: AlignmentType.CENTER },
          { val: bData?.bondNo || '', align: AlignmentType.CENTER },
          { val: bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || bData?.bidBondExpieredOn || '', align: AlignmentType.CENTER },
          { val: bData?.remarks || bData?.remaks || '', align: AlignmentType.CENTER }
        ];
        trailingCols.forEach((col, idx) => {
          rowCells.push(
              textCell(String(col.val || ''), {
                width: colDxa[8 + idx],
                rowSpan: itemsPerBlock,
                alignment: col.align,
                verticalAlign: VerticalAlign.CENTER,
                font: fontName,
                size: 15,
                margins: cellMargins,
                spacing: cellSpacing
              })
          );
        });
      }

      tableRows.push(
          new TableRow({
            cantSplit: true,
            height: { value: rowHeightDxa, rule: 'atLeast' },
            children: rowCells
          })
      );
    }
  }

  paragraphs.push(
      new Table({
        rows: tableRows,
        width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
      })
  );

  paragraphs.push(new Paragraph({ keepNext: true, spacing: { before: 30, after: 20 } }));
  paragraphs.push(buildOfficialsAndReceipt(data));

  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) paragraphs.push(footer);

  return paragraphs;
}

function buildMaterialsSupplyDocx(data) {
  if (data.sheetType === 'circuit_breakers') {
    return buildCircuitBreakersDocx(data);
  }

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

  const totalBlocks = Math.max(1, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 2)));
  const rawItems = Array.isArray(data.items) && data.items.length > 0
      ? data.items
      : [{ description: 'Wearable Medium Voltage Detectors', qty: '15', unit: 'Nos' }];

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
    // Resolve full Bidder Name & Address
    const rawName = (bData?.name || bData?.bidderName || '').trim();
    const rawAddr = (bData?.address || bData?.bidderAddress || '').trim();
    const rawCombined = (bData?.nameAndAddress || '').trim();

    let bidderName = rawCombined;

    if (rawName && rawAddr) {
      bidderName = rawCombined.includes(rawName) && rawCombined.includes(rawAddr)
          ? rawCombined
          : `${rawName}\n${rawAddr}`;
    } else if (!bidderName) {
      bidderName = rawName || rawAddr;
    }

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

      for (let c = 4; c <= 7; c++) {
        rowCells.push(textCell('', { width: colDxa[c], alignment: AlignmentType.CENTER, verticalAlign: VerticalAlign.CENTER, margins: rowCellMargins, spacing: rowCellSpacing }));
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
  buildCircuitBreakersDocx,
  buildMaterialsSupplyDocx,
  generateOpeningSheetDocx: buildMaterialsSupplyDocx
};