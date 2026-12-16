/**
 - Dedicated PDF layout generator for "Material 2" (sheetType: "material_2").
 - Currently a full standalone copy of Material 1 (renderMaterialsSupplyPdf).
 - Customize this file once the official Material 2 opening sheet layout is finalized.
 */

const { HEADER_CONFIG, resolveOpeningDateTimeParts } = require('../../config/openingSheetConfig');
const { resolveBidderBankPivDisplay, isBidderPiv } = require('../bondTypeHelper');

function formatDotDateLocal(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}.${month}.${year}`;
}

function drawOpeningDateTimePdfLocal(doc, valueX, curY, opts = {}) {
  const parts = resolveOpeningDateTimeParts({
    date: opts.date,
    time: opts.time,
    defaultTime: opts.defaultTime,
    datePlaceholder: opts.datePlaceholder,
    timePlaceholder: opts.timePlaceholder,
    order: opts.order || HEADER_CONFIG.dateTimeOrder
  });
  if (!parts.first) return;
  if (!parts.hasBoth) {
    doc.text(parts.first, valueX, curY, { lineBreak: false });
    return;
  }
  const gapPt = opts.gapPt !== undefined ? opts.gapPt : HEADER_CONFIG.dateTimeGapPt;
  const firstW = doc.widthOfString(parts.first);
  doc.text(parts.first, valueX, curY, { lineBreak: false });
  doc.text(parts.second, valueX + firstW + gapPt, curY, { lineBreak: false });
}

function drawCompactDescriptionPdfLocal(doc, text, x, y, width, {
  fontBold = 'Times-Bold',
  baseSize = 10,
  minSize = 9,
  lineGap = 1
} = {}) {
  const safeText = String(text || '');
  let size = baseSize;
  doc.font(fontBold).fontSize(size);
  let h = doc.heightOfString(safeText || 'X', { width, lineGap });
  while (size > minSize && h > size * 1.25 * 3.15) {
    size = Math.max(minSize, size - 0.5);
    doc.fontSize(size);
    h = doc.heightOfString(safeText || 'X', { width, lineGap });
  }
  if (safeText) {
    doc.text(safeText, x, y, { width, lineGap });
  }
  return Math.max(size + 3, h + 3);
}

function computeDynamicPdfRowHeightLocal({
                                           pageHeight,
                                           marginTopBottom,
                                           curY,
                                           footerHeight,
                                           rowCount,
                                           minRowH,
                                           maxRowH,
                                           gapPt = 10
                                         }) {
  const avail = pageHeight - marginTopBottom - curY - footerHeight - gapPt;
  const raw = avail / Math.max(1, rowCount);
  if (avail >= minRowH * Math.max(1, rowCount)) {
    return Math.min(maxRowH, Math.max(minRowH, raw));
  }
  return Math.min(maxRowH, Math.max(20, raw));
}

function renderMaterial2Pdf(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';

  let curY = marginTopBottom + 2;

  const headingText = (data.companyHeading && data.companyHeading.trim())
      ? data.companyHeading.trim()
      : 'Electricity Distribution Lanka (Private) Limited';

  doc.fontSize(13).font(fontBold);
  doc.text(headingText, marginLeftRight, curY, {
    width: contentWidth,
    align: 'center'
  });
  curY += 18;

  const labelX = marginLeftRight;
  const colonX = marginLeftRight + 200;
  const valueX = colonX + 16;
  const valueWidth = contentWidth - (valueX - labelX);

  const formattedTenderNo = data.tenderNumber || '';
  const openingDateStr = data.openingDateFormatted || formatDotDateLocal(data.openingDate);
  const tenderDesc = data.sheetDescription || data.tenderDescription || '';

  doc.fontSize(10).font(fontRegular);
  doc.text('TENDER NUMBER', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  doc.text(formattedTenderNo, valueX, curY, { width: valueWidth });
  curY += 14;

  doc.fontSize(10).font(fontRegular);
  doc.text('DISCRIPTION OF THE TENDER', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  curY += drawCompactDescriptionPdfLocal(doc, tenderDesc, valueX, curY, valueWidth, {
    fontBold,
    baseSize: 10,
    minSize: 9,
    lineGap: 1
  }) + 1;

  doc.fontSize(10).font(fontRegular);
  doc.text('DATE & TIME OF THE OPENING', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  drawOpeningDateTimePdfLocal(doc, valueX, curY, {
    date: openingDateStr,
    time: data.openingTime,
    defaultTime: '10.00A.M.',
    timePlaceholder: '10.00A.M.'
  });
  curY += 16;

  const fixedSum = 36 + 126 + 100 + 40 + 48 + 50 + 44 + 52 + 44 + 44 + 44 + 52;
  const remaksW = Math.max(42, contentWidth - fixedSum);
  const colWidths = [
    36, 126, 100, 40, 48, 50, 44, 52, 44, 44, 44, 52, remaksW
  ];

  const headerR1H = 15;
  const headerR2H = 22;
  const totalHeaderH = headerR1H + headerR2H;

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const requestedRows = parseInt(data.rowCount, 10) || 2;
  const totalBlocks = Math.max(
      1,
      Math.min(12, Math.max(bidders.length, requestedRows))
  );

  const rawItems = Array.isArray(data.items) && data.items.length > 0
      ? data.items
      : [{ description: 'Material 2 Supply Item', qty: '10', unit: 'Nos' }];

  const itemsList = rawItems.map(it => ({
    description: it.description || '',
    qtyFormatted: `${it.qty || ''} ${it.unit || 'Nos'}`.trim()
  }));

  const itemsPerBlock = Math.max(1, itemsList.length);
  const committee = Array.isArray(data.committee) && data.committee.length > 0
      ? data.committee
      : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
      ];
  const committeeRows = committee.slice(0, 5);
  const footerReserve = Math.max(96, 40 + committeeRows.length * 18 + 16);
  const blocksOnPage1 = Math.min(3, totalBlocks);
  const itemRowH = computeDynamicPdfRowHeightLocal({
    pageHeight,
    marginTopBottom,
    curY: curY + totalHeaderH,
    footerHeight: footerReserve,
    rowCount: blocksOnPage1 * itemsPerBlock,
    minRowH: 26,
    maxRowH: 72,
    gapPt: 10
  });
  const blockHeight = itemRowH * itemsPerBlock;

  const bidSecurityAmt = (data.bidSecurityAmount && String(data.bidSecurityAmount).trim())
      ? String(data.bidSecurityAmount).trim()
      : '20,000/-';

  function drawTableHeader(y) {
    doc.lineWidth(1).strokeColor('#000000');
    let x = labelX;

    const drawSpanningHeader = (colIdx, text) => {
      const w = colWidths[colIdx];
      doc.rect(x, y, w, totalHeaderH).stroke();
      doc.fontSize(8).font(fontBold);
      doc.text(text, x + 1, y + 6, { width: w - 2, align: 'center', lineGap: 1 });
      x += w;
    };

    drawSpanningHeader(0, 'OFFER\nNO');
    drawSpanningHeader(1, 'NAME & ADDRESS OF\nTHE BIDDER');
    drawSpanningHeader(2, 'Item Description');
    drawSpanningHeader(3, 'Qty');
    drawSpanningHeader(4, 'UNIT PRICE\nWITHOUT\nVAT Rs.');
    drawSpanningHeader(5, 'TOTAL PRICE\nWITHOUT\nVAT Rs.');
    drawSpanningHeader(6, 'TOTAL VAT\nRs.');
    drawSpanningHeader(7, 'TOTAL PRICE\nWITH VAT\nRs.');

    const grpW = colWidths[8] + colWidths[9] + colWidths[10] + colWidths[11];
    doc.rect(x, y, grpW, headerR1H).stroke();
    doc.fontSize(8).font(fontBold);
    doc.text(`VALUE OF THE BID SECURITY ${bidSecurityAmt}`, x, y + 3, { width: grpW, align: 'center' });
    doc.rect(x, y + headerR1H, colWidths[8], headerR2H).stroke();
    doc.text('BANK /\nPIV', x + 1, y + headerR1H + 2, { width: colWidths[8] - 2, align: 'center', lineGap: 0.5 });
    doc.rect(x + colWidths[8], y + headerR1H, colWidths[9], headerR2H).stroke();
    doc.text('Branch', x + colWidths[8] + 1, y + headerR1H + 6, { width: colWidths[9] - 2, align: 'center', lineGap: 0.5 });
    doc.rect(x + colWidths[8] + colWidths[9], y + headerR1H, colWidths[10], headerR2H).stroke();
    doc.text('BOND\nNO:', x + colWidths[8] + colWidths[9] + 1, y + headerR1H + 2, { width: colWidths[10] - 2, align: 'center', lineGap: 0.5 });
    doc.rect(x + colWidths[8] + colWidths[9] + colWidths[10], y + headerR1H, colWidths[11], headerR2H).stroke();
    doc.text('BID BOND\nEXPIERED ON', x + colWidths[8] + colWidths[9] + colWidths[10] + 1, y + headerR1H + 2, { width: colWidths[11] - 2, align: 'center', lineGap: 0.5 });
    x += grpW;

    drawSpanningHeader(12, 'REMAKS');
  }

  function drawBidderBlock(y, blockIndex, bidderData) {
    doc.lineWidth(1).strokeColor('#000000');
    let x = labelX;

    const drawMergedBlockCell = (colIdx, val, align = 'center', singleLine = false) => {
      const w = colWidths[colIdx];
      doc.rect(x, y, w, blockHeight).stroke();
      if (val) {
        const str = String(val).trim();
        let fz = 8.5;
        doc.font(fontRegular).fontSize(fz);
        const padX = singleLine ? 1.5 : 2;
        const availW = Math.max(4, w - padX * 2);

        if (singleLine) {
          while (fz > 6 && doc.widthOfString(str) > availW) {
            fz -= 0.3;
            doc.fontSize(fz);
          }
          doc.text(str, x + padX, y + (blockHeight / 2) - (fz * 0.55), {
            width: availW,
            align,
            lineBreak: false
          });
        } else {
          doc.text(str, x + padX, y + (blockHeight / 2) - 5, { width: availW, align });
        }
      }
      x += w;
    };

    drawMergedBlockCell(0, blockIndex + 1, 'center');
    const bidderName = bidderData?.nameAndAddress || bidderData?.name || '';
    drawMergedBlockCell(1, bidderName, 'left');

    const bodyXStart = x;
    for (let r = 0; r < itemsPerBlock; r++) {
      const it = itemsList[r];
      const rowY = y + (r * itemRowH);
      let subX = bodyXStart;

      doc.rect(subX, rowY, colWidths[2], itemRowH).stroke();
      if (it?.description) {
        doc.fontSize(8.5).font(fontRegular);
        doc.text(String(it.description), subX + 3, rowY + 4, {
          width: colWidths[2] - 6,
          align: 'left',
          lineGap: 1
        });
      }
      subX += colWidths[2];

      doc.rect(subX, rowY, colWidths[3], itemRowH).stroke();
      if (it?.qtyFormatted) {
        doc.fontSize(8.5).font(fontRegular);
        doc.text(String(it.qtyFormatted), subX + 1, rowY + (itemRowH / 2) - 5, {
          width: colWidths[3] - 2,
          align: 'center'
        });
      }
      subX += colWidths[3];

      const priceVals = [
        bidderData?.unitPriceWithoutVat || bidderData?.values?.unitPriceWithoutVat || '',
        bidderData?.totalPriceWithoutVat || bidderData?.values?.totalPriceWithoutVat || '',
        bidderData?.totalVat || bidderData?.values?.totalVat || '',
        bidderData?.totalPriceWithVat || bidderData?.values?.totalPriceWithVat || ''
      ];
      for (let c = 4; c <= 7; c++) {
        doc.rect(subX, rowY, colWidths[c], itemRowH).stroke();
        const pv = priceVals[c - 4];
        if (pv) {
          doc.fontSize(8).font(fontRegular);
          doc.text(String(pv), subX + 2, rowY + (itemRowH / 2) - 4, { width: colWidths[c] - 4, align: 'center' });
        }
        subX += colWidths[c];
      }
    }

    x = bodyXStart + colWidths[2] + colWidths[3] + colWidths[4] + colWidths[5] + colWidths[6] + colWidths[7];

    const matBranch = isBidderPiv(bidderData) ? '' : (bidderData?.bidSecurity?.branch || bidderData?.branch || '');
    drawMergedBlockCell(8, resolveBidderBankPivDisplay(bidderData, false), 'center');
    drawMergedBlockCell(9, matBranch, 'center');
    drawMergedBlockCell(10, bidderData?.bondNo || '', 'center');
    drawMergedBlockCell(
        11,
        bidderData?.bidBondExpiredDate || bidderData?.bidBondExpiredOn || bidderData?.bidBondExpieredOn || '',
        'center',
        true
    );
    drawMergedBlockCell(12, bidderData?.remarks || bidderData?.remaks || '', 'left');
  }

  drawTableHeader(curY);
  curY += totalHeaderH;

  for (let b = 0; b < totalBlocks; b++) {
    const isLastBlock = b === totalBlocks - 1;
    const bottomNeeded = isLastBlock ? footerReserve : 12;
    const isNearBottom = curY + blockHeight > pageHeight - marginTopBottom - bottomNeeded;

    if (isNearBottom) {
      doc.addPage();
      curY = marginTopBottom + 6;
      drawTableHeader(curY);
      curY += totalHeaderH;
    }

    drawBidderBlock(curY, b, bidders[b] || null);
    curY += blockHeight;
  }

  curY += 8;
  if (curY + footerReserve - 8 > pageHeight - marginTopBottom) {
    doc.addPage();
    curY = marginTopBottom + 6;
  }

  const officialsX = labelX;
  const officialsW = contentWidth * 0.58;

  doc.fontSize(11).font(fontBold);
  doc.text('BOC OFFICIALS', officialsX, curY);
  const bocW = doc.widthOfString('BOC OFFICIALS');
  doc.moveTo(officialsX, curY + 13).lineTo(officialsX + bocW, curY + 13).lineWidth(0.75).stroke('#000000');

  const bocHeaderY = curY + 18;
  const bocCol1X = officialsX;
  const bocCol1W = 20;
  const bocCol2X = bocCol1X + bocCol1W;
  const bocCol2W = 160;
  const bocCol3X = bocCol2X + bocCol2W + 5;
  const bocCol3W = 120;
  const bocCol4X = bocCol3X + bocCol3W + 5;
  const bocCol4W = officialsW - (bocCol4X - officialsX);
  const nameIndent = 5.7;

  doc.fontSize(9.5).font(fontBold);
  doc.text('NAME', bocCol2X + nameIndent, bocHeaderY, { width: bocCol2W - 10, align: 'left' });
  doc.text('DESIGNATION', bocCol3X, bocHeaderY);
  doc.text('SIGNATURE', bocCol4X, bocHeaderY);

  let officialRowY = bocHeaderY + 16;
  committeeRows.forEach((member, idx) => {
    doc.fontSize(9.5).font(fontBold);
    const nameH = doc.heightOfString(member.name || '', { width: bocCol2W - 10 });
    const rowStep = Math.max(17, nameH + 4);
    doc.text(`${idx + 1}`, bocCol1X, officialRowY);
    doc.text(member.name || '', bocCol2X + nameIndent, officialRowY, { width: bocCol2W - 10, align: 'left' });
    doc.text(member.designation || '', bocCol3X, officialRowY, { width: bocCol3W - 4 });
    doc.font(fontRegular);
    doc.text('..........................', bocCol4X, officialRowY, { width: bocCol4W });
    officialRowY += rowStep;
  });

  const receiptX = labelX + officialsW + 25;
  let rY = curY + 2;
  doc.fontSize(9.5).font(fontBold);
  doc.text('Received ................originals & duplicates of the above tender.', receiptX, rY);
  rY += 16;
  doc.text('Name        :..............................', receiptX, rY);
  rY += 16;
  doc.text('Designation :..............................', receiptX, rY);
  rY += 16;
  doc.text('Signature   :..............................', receiptX, rY);

  const footerText = data.footerText || 'WPSII';
  if (footerText) {
    doc.fontSize(10).font(fontBold);
    doc.text(footerText, marginLeftRight, pageHeight - marginTopBottom - 14, {
      width: contentWidth,
      align: 'right',
      lineBreak: false
    });
  }
}

module.exports = {
  renderMaterial2Pdf
};