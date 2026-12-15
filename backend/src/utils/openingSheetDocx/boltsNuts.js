const { BorderStyle, HeightRule, VerticalAlign } = require('docx');
const {
  DEFAULT_BOLTS_COLUMNS,
  normalizeBoltsColumnWidths,
  formatBoltsQuantity,
  BOLTS_NUTS_COL_PCT: COL_PCT,
  DEFAULT_BOLTS_NUTS_ITEMS,
  computeBoltsRowFinancials: computeRowFinancials
} = require('../../config/openingSheetConfig');
const { formatPlCodeDisplay } = require('../plCodeRule');
const {
  PRINTABLE_WIDTH_DXA,
  PRINTABLE_HEIGHT_DXA,
  computeDocxDynamicRowHeightDxa,
  thinBorder,
  textCell,
  formatDocxDateTime,
  resolveBidderBankPivDisplay,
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

function computeDxaWidths(pcts, totalWidth) {
  const widths = pcts.map((p) => Math.round((p / 100) * totalWidth));
  const diff = totalWidth - widths.reduce((a, b) => a + b, 0);
  widths[widths.length - 1] += diff;
  return widths;
}

function buildBoltsTopBlock(data) {
  const fontName = 'Times New Roman';
  const noBorderStyle = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const cellBorders = { top: noBorderStyle, bottom: noBorderStyle, left: noBorderStyle, right: noBorderStyle };
  const makeCell = (text, width, bold = false) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: cellBorders,
      margins: { top: 20, bottom: 20, left: 40, right: 40 },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 0 },
          children: [new TextRun({ text: text || '', font: fontName, size: 20, bold })]
        })
      ]
    });

  const dateTimeStr = formatDocxDateTime(data, {
    defaultTime: '10.00am',
    timePlaceholder: '10.00am'
  });
  const descStr = data.sheetDescription || data.tenderDescription || '';

  return new Table({
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
    columnWidths: [2800, 300, PRINTABLE_WIDTH_DXA - 3100],
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell('Tender No', 2800, false),
          makeCell(':', 300, false),
          makeCell(data.tenderNumber || '', PRINTABLE_WIDTH_DXA - 3100, false)
        ]
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell('Description of the Tender', 2800, false),
          makeCell(':', 300, false),
          makeCell(descStr, PRINTABLE_WIDTH_DXA - 3100, false)
        ]
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell('Date & Time of the Opening', 2800, false),
          makeCell(':', 300, false),
          makeCell(dateTimeStr, PRINTABLE_WIDTH_DXA - 3100, false)
        ]
      })
    ]
  });
}

function getBlockBorders(opts = {}) {
  const thickBorder = { style: BorderStyle.SINGLE, size: 12, color: '000000' };
  return {
    top: opts.thickTop ? thickBorder : thinBorder,
    bottom: opts.thickBottom ? thickBorder : thinBorder,
    left: opts.thickLeft ? thickBorder : thinBorder,
    right: opts.thickRight ? thickBorder : thinBorder
  };
}

function blockBorderCell(text, opts = {}) {
  return textCell(text, {
    verticalAlign: opts.verticalAlign || VerticalAlign.CENTER,
    margins: opts.margins || { top: 20, bottom: 20, left: 25, right: 25 },
    ...opts,
    borders: getBlockBorders(opts)
  });
}

function bidderNameCell(rawName, opts = {}) {
  const fontName = opts.font || 'Times New Roman';
  const size = opts.size || 15;
  const str = String(rawName || '').trim();
  const lines = str ? str.split(/\r?\n/) : [''];
  const firstLine = lines[0] || '';
  const restLines = lines.slice(1);

  const children = [
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { before: 0, after: restLines.length > 0 ? 15 : 0 },
      children: [new TextRun({ text: firstLine, bold: true, font: fontName, size })]
    })
  ];

  restLines.forEach((line, idx) => {
    children.push(
      new Paragraph({
        alignment: AlignmentType.LEFT,
        spacing: { before: 0, after: idx === restLines.length - 1 ? 0 : 10 },
        children: [new TextRun({ text: line, bold: false, font: fontName, size })]
      })
    );
  });

  return new TableCell({
    width: { size: opts.width, type: WidthType.DXA },
    rowSpan: opts.rowSpan && opts.rowSpan > 1 ? opts.rowSpan : undefined,
    verticalAlign: VerticalAlign.TOP,
    margins: opts.margins || { top: 25, bottom: 25, left: 40, right: 35 },
    borders: getBlockBorders(opts),
    children
  });
}

/**
 * Builds official Materials 2 - Bolts & Nuts DOCX elements (A4 Landscape, dynamic/default 14 columns).
 */
function buildBoltsNutsDocx(data) {
  const fontName = 'Times New Roman';
  const paragraphs = [];

  const headingText = data.companyHeading || 'Electricity Distribution Lanka (Private) Limited';
  paragraphs.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 80 },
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

  paragraphs.push(buildBoltsTopBlock(data));
  paragraphs.push(new Paragraph({ spacing: { before: 40, after: 40 } }));

  const rawCols = Array.isArray(data.boltsConfig?.columns) && data.boltsConfig.columns.length > 0
    ? data.boltsConfig.columns
    : DEFAULT_BOLTS_COLUMNS;
  const visibleCols = normalizeBoltsColumnWidths(rawCols);
  const colDxa = computeDxaWidths(visibleCols.map((c) => c.widthPct), PRINTABLE_WIDTH_DXA);
  const bidSecurityAmt = data.bidSecurityAmount || 'Rs.95,000.00';
  const headerSize = 14; // 7pt
  const headerMargins = { top: 25, bottom: 25, left: 25, right: 25 };

  const bidSecIndices = visibleCols
    .map((c, idx) => (c.group === 'bid_security' ? idx : -1))
    .filter((idx) => idx >= 0);
  const firstBidSecIdx = bidSecIndices.length > 0 ? bidSecIndices[0] : -1;
  const bidSecSpan = bidSecIndices.length;

  const headerRow1 = [];
  const headerRow2 = [];

  visibleCols.forEach((col, idx) => {
    const isFirstCol = idx === 0;
    const isLastCol = idx === visibleCols.length - 1;
    const thickTop = { style: BorderStyle.SINGLE, size: 12, color: '000000' };
    const headerBorders = {
      top: thickTop,
      bottom: thinBorder,
      left: isFirstCol ? thickTop : thinBorder,
      right: isLastCol ? thickTop : thinBorder
    };

    if (col.group === 'bid_security') {
      if (idx === firstBidSecIdx) {
        const groupWidth = bidSecIndices.reduce((sum, gi) => sum + colDxa[gi], 0);
        headerRow1.push(
          textCell(`Value of the Bid Security ${bidSecurityAmt}`, {
            width: groupWidth,
            columnSpan: bidSecSpan,
            bold: true,
            font: fontName,
            size: headerSize,
            alignment: AlignmentType.CENTER,
            verticalAlign: VerticalAlign.CENTER,
            margins: headerMargins,
            borders: headerBorders,
            spacing: { before: 20, after: 20 }
          })
        );
      }
      headerRow2.push(
        textCell(col.label || '', {
          width: colDxa[idx],
          bold: true,
          font: fontName,
          size: headerSize,
          alignment: AlignmentType.CENTER,
          verticalAlign: VerticalAlign.CENTER,
          margins: headerMargins,
          borders: {
            top: thinBorder,
            bottom: thickTop,
            left: isFirstCol ? thickTop : thinBorder,
            right: isLastCol ? thickTop : thinBorder
          },
          spacing: { before: 20, after: 20 }
        })
      );
    } else {
      headerRow1.push(
        textCell(col.label || '', {
          width: colDxa[idx],
          rowSpan: bidSecSpan > 0 ? 2 : 1,
          bold: true,
          font: fontName,
          size: headerSize,
          alignment: AlignmentType.CENTER,
          verticalAlign: VerticalAlign.CENTER,
          margins: headerMargins,
          borders: {
            top: thickTop,
            bottom: thickTop,
            left: isFirstCol ? thickTop : thinBorder,
            right: isLastCol ? thickTop : thinBorder
          },
          spacing: { before: 20, after: 20 }
        })
      );
    }
  });

  const tableRows = [
    new TableRow({ tableHeader: true, cantSplit: true, children: headerRow1 })
  ];
  if (headerRow2.length > 0) {
    tableRows.push(new TableRow({ tableHeader: true, cantSplit: true, children: headerRow2 }));
  }

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const totalBlocks = Math.max(1, Math.min(12, bidders.length > 0 ? bidders.length : (parseInt(data.rowCount, 10) || 3)));
  const fallbackDesc = (data.tenderDescription || data.sheetDescription || 'Bolts & Nuts Item').trim();
  const rawItems = Array.isArray(data.items) && data.items.length > 0
    ? data.items
    : [
        { description: 'Washer G.I. 16mm', qty: '13000', unit: 'Nos' },
        { description: 'Bolts & Nuts G.I. 120x16mm', qty: '20000', unit: 'Nos' },
        { description: 'Bolts & Nuts G.I. 250x16mm', qty: '3000', unit: 'Nos' },
        { description: 'Bolts & Nuts G.I. 300x16mm', qty: '1750', unit: 'Nos' }
      ];
  const itemsList = rawItems.map((it) => {
    const desc = (it?.description || '').trim();
    const codeDisp = it?.plCode ? (it.plCodeDisplay || formatPlCodeDisplay(it.plCode)) : (it?.plCodeDisplay || '');
    const itemName = data.showPlCode && codeDisp && desc && !desc.startsWith(codeDisp)
      ? `${codeDisp} - ${desc}`
      : (desc || codeDisp);
    return {
      description: itemName,
      qty: it?.qty !== undefined && it?.qty !== null ? String(it.qty) : ''
    };
  });
  const itemsPerBlock = Math.max(1, itemsList.length);
  const totalBodyRows = totalBlocks * itemsPerBlock;
  const bodySize = totalBodyRows > 14 ? 14 : 15; // 7pt or 7.5pt
  const rowPad = totalBodyRows <= 12 ? 30 : 18;
  const rowHeightDxa = computeDocxDynamicRowHeightDxa({
    printableHeightDxa: PRINTABLE_HEIGHT_DXA,
    titleAndTopDxa: 1450,
    tableHeaderDxa: 820,
    footerDxa: 1950,
    gapDxa: 350,
    rowCount: totalBodyRows,
    minRowDxa: 360,
    maxRowDxa: 760
  });

  const isColMerged = (col) => {
    if (col.key === 'offer_no' || col.key === 'bidder_name_address') return true;
    return col.mergeRows !== undefined ? Boolean(col.mergeRows) : Boolean(data.mergeSecurityColumns);
  };

  for (let b = 0; b < totalBlocks; b++) {
    const bData = bidders[b] || null;
    const bidderName = bData?.nameAndAddress || bData?.name || '';
    const offerNo = bData?.offerNo !== undefined && bData?.offerNo !== '' ? String(bData.offerNo) : `${b + 1}`;
    const itemValues = Array.isArray(bData?.itemValues) ? bData.itemValues : [];

    const getBidderVal = (colKey) => {
      switch (colKey) {
        case 'bank_piv':
          return resolveBidderBankPivDisplay(bData, false);
        case 'bond_no':
          return bData?.bondNo || '';
        case 'bid_bond_expired_on':
          return bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || bData?.bidBondExpieredOn || '';
        case 'no_of_pages':
          return bData?.noOfPages || '';
        case 'remarks':
          return bData?.remarks || bData?.remaks || '';
        default:
          return bData?.customValues?.[colKey] || '';
      }
    };

    for (let r = 0; r < itemsPerBlock; r++) {
      const isFirst = r === 0;
      const isLast = r === itemsPerBlock - 1;
      const it = itemsList[r];
      const fin = computeRowFinancials(it, itemValues[r]);
      const rowCells = [];

      visibleCols.forEach((col, idx) => {
        const isFirstCol = idx === 0;
        const isLastCol = idx === visibleCols.length - 1;
        const merged = isColMerged(col);

        if (col.key === 'offer_no') {
          if (isFirst) {
            rowCells.push(
              blockBorderCell(offerNo, {
                width: colDxa[idx],
                rowSpan: itemsPerBlock,
                bold: true,
                alignment: AlignmentType.CENTER,
                font: fontName,
                size: bodySize,
                thickTop: true,
                thickBottom: true,
                thickLeft: isFirstCol,
                thickRight: isLastCol,
                spacing: { before: rowPad, after: rowPad }
              })
            );
          }
          return;
        }

        if (col.key === 'bidder_name_address') {
          if (isFirst) {
            rowCells.push(
              bidderNameCell(bidderName, {
                width: colDxa[idx],
                rowSpan: itemsPerBlock,
                font: fontName,
                size: bodySize,
                thickTop: true,
                thickBottom: true,
                thickLeft: isFirstCol,
                thickRight: isLastCol
              })
            );
          }
          return;
        }

        const isBidderLevelCol =
          ['bank_piv', 'bond_no', 'bid_bond_expired_on', 'no_of_pages', 'remarks'].includes(col.key) ||
          Boolean(col.isCustom);

        if (isBidderLevelCol && merged) {
          if (isFirst) {
            rowCells.push(
              blockBorderCell(getBidderVal(col.key), {
                width: colDxa[idx],
                rowSpan: itemsPerBlock,
                alignment: col.key === 'remarks' ? AlignmentType.LEFT : AlignmentType.CENTER,
                font: fontName,
                size: bodySize,
                thickTop: true,
                thickBottom: true,
                thickLeft: isFirstCol,
                thickRight: isLastCol,
                spacing: { before: rowPad, after: rowPad }
              })
            );
          }
          return;
        }

        let cellText = '';
        let alignment = AlignmentType.CENTER;
        let boldCell = false;

        switch (col.key) {
          case 'item_name':
            cellText = it.description;
            alignment = AlignmentType.LEFT;
            break;
          case 'total_qty':
            cellText = formatBoltsQuantity(it.qty);
            alignment = AlignmentType.CENTER;
            boldCell = true;
            break;
          case 'make_model':
            cellText = fin.makeModel;
            alignment = AlignmentType.CENTER;
            break;
          case 'unit_price_excl_vat':
            cellText = fin.unitPriceExcl;
            alignment = AlignmentType.RIGHT;
            break;
          case 'total_amount_excl_vat':
            cellText = fin.totalExcl;
            alignment = AlignmentType.RIGHT;
            break;
          case 'total_vat_component':
            cellText = fin.totalVat;
            alignment = AlignmentType.RIGHT;
            break;
          case 'total_amount_incl_vat':
            cellText = fin.totalIncl;
            alignment = AlignmentType.RIGHT;
            break;
          default:
            cellText = isFirst ? getBidderVal(col.key) : '';
            alignment = col.key === 'remarks' ? AlignmentType.LEFT : AlignmentType.CENTER;
            break;
        }

        rowCells.push(
          blockBorderCell(cellText, {
            width: colDxa[idx],
            bold: boldCell,
            alignment,
            font: fontName,
            size: bodySize,
            thickTop: isFirst,
            thickBottom: isLast,
            thickLeft: isFirstCol,
            thickRight: isLastCol,
            spacing: { before: rowPad, after: rowPad }
          })
        );
      });

      tableRows.push(
        new TableRow({
          cantSplit: true,
          height: { value: rowHeightDxa, rule: HeightRule.ATLEAST },
          children: rowCells
        })
      );
    }
  }

  paragraphs.push(
    new Table({
      rows: tableRows,
      width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
      columnWidths: colDxa
    })
  );

  paragraphs.push(new Paragraph({ spacing: { before: 60, after: 40 } }));
  paragraphs.push(
    buildOfficialsAndReceipt(data, {
      designationHeader: 'Designation',
      receiptRightAlign: true,
      receiptText: 'Received..............Originals &............... Duplicates of the above Tender.'
    })
  );

  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) paragraphs.push(footer);

  return paragraphs;
}

module.exports = {
  buildBoltsNutsDocx,
  generateOpeningSheetDocx: buildBoltsNutsDocx,
  COL_PCT,
  computeDxaWidths,
  computeRowFinancials,
  DEFAULT_BOLTS_NUTS_ITEMS
};
