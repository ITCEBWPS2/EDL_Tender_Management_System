const { BorderStyle } = require('docx');
const {
  BOLTS_NUTS_COL_PCT: COL_PCT,
  DEFAULT_BOLTS_NUTS_ITEMS,
  computeBoltsRowFinancials: computeRowFinancials
} = require('../../config/openingSheetConfig');
const {
  PRINTABLE_WIDTH_DXA,
  thinBorder,
  textCell,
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

  const openingDateStr = data.openingDateFormatted || '';
  const openingTimeStr = data.openingTime || '10.00am';
  const dateTimeStr = openingDateStr ? `${openingTimeStr}   ${openingDateStr}` : openingTimeStr;
  const descStr = data.sheetDescription || data.tenderDescription || '';

  return new Table({
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
    rows: [
      new TableRow({
        children: [
          makeCell('Tender No', 2800, false),
          makeCell(':', 300, false),
          makeCell(data.tenderNumber || '', PRINTABLE_WIDTH_DXA - 3100, false)
        ]
      }),
      new TableRow({
        children: [
          makeCell('Description of the Tender', 2800, false),
          makeCell(':', 300, false),
          makeCell(descStr, PRINTABLE_WIDTH_DXA - 3100, false)
        ]
      }),
      new TableRow({
        children: [
          makeCell('Date & Time of the Opening', 2800, false),
          makeCell(':', 300, false),
          makeCell(dateTimeStr, PRINTABLE_WIDTH_DXA - 3100, false)
        ]
      })
    ]
  });
}

function blockBorderCell(text, opts = {}) {
  const thickBorder = { style: BorderStyle.SINGLE, size: 12, color: '000000' };
  const borders = {
    top: opts.thickTop ? thickBorder : thinBorder,
    bottom: opts.thickBottom ? thickBorder : thinBorder,
    left: thinBorder,
    right: thinBorder
  };
  return textCell(text, {
    ...opts,
    borders
  });
}

/**
 * Builds official Bolts & Nuts DOCX elements (A4 Landscape, 14 columns).
 */
function buildBoltsNutsDocx(data) {
  const fontName = 'Times New Roman';
  const paragraphs = [];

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

  paragraphs.push(buildBoltsTopBlock(data));
  paragraphs.push(new Paragraph({ spacing: { before: 40, after: 40 } }));

  const colDxa = computeDxaWidths(COL_PCT, PRINTABLE_WIDTH_DXA);
  const bidSecurityAmt = data.bidSecurityAmount || 'Rs.95,000.00';
  const headerSize = 14; // 7pt

  const makeSpannedHeader = (colIdx, label) =>
    textCell(label, {
      width: colDxa[colIdx],
      rowSpan: 2,
      bold: true,
      font: fontName,
      size: headerSize,
      alignment: AlignmentType.CENTER,
      spacing: { before: 30, after: 30 }
    });

  const headerRow1 = [
    makeSpannedHeader(0, 'Offer No'),
    makeSpannedHeader(1, "Bidder's Name & Address"),
    makeSpannedHeader(2, 'Item Name'),
    makeSpannedHeader(3, 'Total Quantity (Nos)'),
    makeSpannedHeader(4, 'Make/Model'),
    makeSpannedHeader(5, 'Unit Price Excluding VAT Rs.'),
    makeSpannedHeader(6, 'Total Amount Excluding VAT Rs.'),
    makeSpannedHeader(7, 'Total VAT Component Rs.'),
    makeSpannedHeader(8, 'Total Amount Including VAT Rs.'),
    textCell(`Value of the Bid Security ${bidSecurityAmt}`, {
      width: colDxa[9] + colDxa[10] + colDxa[11] + colDxa[12],
      columnSpan: 4,
      bold: true,
      font: fontName,
      size: headerSize,
      alignment: AlignmentType.CENTER,
      spacing: { before: 20, after: 20 }
    }),
    makeSpannedHeader(13, 'Remarks')
  ];

  const headerRow2 = [
    textCell('Bank/PIV', { width: colDxa[9], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 20, after: 20 } }),
    textCell('Bond No', { width: colDxa[10], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 20, after: 20 } }),
    textCell('Bid Bond Expired on', { width: colDxa[11], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 20, after: 20 } }),
    textCell('No of Pages', { width: colDxa[12], bold: true, font: fontName, size: headerSize, alignment: AlignmentType.CENTER, spacing: { before: 20, after: 20 } })
  ];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headerRow1 }),
    new TableRow({ tableHeader: true, children: headerRow2 })
  ];

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const totalBlocks = Math.max(1, Math.min(12, bidders.length > 0 ? bidders.length : (parseInt(data.rowCount, 10) || 3)));
  const rawItems = Array.isArray(data.items) && data.items.length > 0 ? data.items : DEFAULT_BOLTS_NUTS_ITEMS;
  const itemsList = rawItems.map((it) => ({
    description: it?.description || '',
    qty: it?.qty !== undefined && it?.qty !== null ? String(it.qty) : ''
  }));
  const itemsPerBlock = Math.max(1, itemsList.length);
  const mergeSecurity = Boolean(data.mergeSecurityColumns);
  const bodySize = 15; // 7.5pt
  const rowPad = totalBlocks * itemsPerBlock <= 12 ? 50 : 30;

  for (let b = 0; b < totalBlocks; b++) {
    const bData = bidders[b] || null;
    const bidderName = bData?.nameAndAddress || bData?.name || '';
    const offerNo = bData?.offerNo !== undefined && bData?.offerNo !== '' ? String(bData.offerNo) : `${b + 1}`;
    const itemValues = Array.isArray(bData?.itemValues) ? bData.itemValues : [];

    const trailingVals = [
      bData?.bankPiv || '',
      bData?.bondNo || '',
      bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || bData?.bidBondExpieredOn || '',
      bData?.noOfPages || '',
      bData?.remarks || bData?.remaks || ''
    ];

    for (let r = 0; r < itemsPerBlock; r++) {
      const isFirst = r === 0;
      const isLast = r === itemsPerBlock - 1;
      const it = itemsList[r];
      const fin = computeRowFinancials(it, itemValues[r]);
      const rowCells = [];

      if (isFirst) {
        rowCells.push(
          blockBorderCell(offerNo, {
            width: colDxa[0],
            rowSpan: itemsPerBlock,
            alignment: AlignmentType.CENTER,
            font: fontName,
            size: bodySize,
            thickTop: true,
            thickBottom: true,
            spacing: { before: rowPad, after: rowPad }
          })
        );
        rowCells.push(
          blockBorderCell(bidderName, {
            width: colDxa[1],
            rowSpan: itemsPerBlock,
            font: fontName,
            size: bodySize,
            thickTop: true,
            thickBottom: true,
            spacing: { before: rowPad, after: rowPad }
          })
        );
      }

      rowCells.push(
        blockBorderCell(it.description, {
          width: colDxa[2],
          font: fontName,
          size: bodySize,
          thickTop: isFirst,
          thickBottom: isLast,
          spacing: { before: rowPad, after: rowPad }
        })
      );
      rowCells.push(
        blockBorderCell(it.qty, {
          width: colDxa[3],
          alignment: AlignmentType.CENTER,
          font: fontName,
          size: bodySize,
          thickTop: isFirst,
          thickBottom: isLast,
          spacing: { before: rowPad, after: rowPad }
        })
      );
      rowCells.push(
        blockBorderCell(fin.makeModel, {
          width: colDxa[4],
          alignment: AlignmentType.CENTER,
          font: fontName,
          size: bodySize,
          thickTop: isFirst,
          thickBottom: isLast,
          spacing: { before: rowPad, after: rowPad }
        })
      );
      rowCells.push(
        blockBorderCell(fin.unitPriceExcl, {
          width: colDxa[5],
          alignment: AlignmentType.RIGHT,
          font: fontName,
          size: bodySize,
          thickTop: isFirst,
          thickBottom: isLast,
          spacing: { before: rowPad, after: rowPad }
        })
      );
      rowCells.push(
        blockBorderCell(fin.totalExcl, {
          width: colDxa[6],
          alignment: AlignmentType.RIGHT,
          font: fontName,
          size: bodySize,
          thickTop: isFirst,
          thickBottom: isLast,
          spacing: { before: rowPad, after: rowPad }
        })
      );
      rowCells.push(
        blockBorderCell(fin.totalVat, {
          width: colDxa[7],
          alignment: AlignmentType.RIGHT,
          font: fontName,
          size: bodySize,
          thickTop: isFirst,
          thickBottom: isLast,
          spacing: { before: rowPad, after: rowPad }
        })
      );
      rowCells.push(
        blockBorderCell(fin.totalIncl, {
          width: colDxa[8],
          alignment: AlignmentType.RIGHT,
          font: fontName,
          size: bodySize,
          thickTop: isFirst,
          thickBottom: isLast,
          spacing: { before: rowPad, after: rowPad }
        })
      );

      if (mergeSecurity) {
        if (isFirst) {
          for (let s = 0; s < 5; s++) {
            rowCells.push(
              blockBorderCell(trailingVals[s], {
                width: colDxa[9 + s],
                rowSpan: itemsPerBlock,
                alignment: s === 4 ? AlignmentType.LEFT : AlignmentType.CENTER,
                font: fontName,
                size: bodySize,
                thickTop: true,
                thickBottom: true,
                spacing: { before: rowPad, after: rowPad }
              })
            );
          }
        }
      } else {
        for (let s = 0; s < 5; s++) {
          rowCells.push(
            blockBorderCell(isFirst ? trailingVals[s] : '', {
              width: colDxa[9 + s],
              alignment: s === 4 ? AlignmentType.LEFT : AlignmentType.CENTER,
              font: fontName,
              size: bodySize,
              thickTop: isFirst,
              thickBottom: isLast,
              spacing: { before: rowPad, after: rowPad }
            })
          );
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

  paragraphs.push(new Paragraph({ spacing: { before: 70, after: 50 } }));
  paragraphs.push(buildOfficialsAndReceipt(data));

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
