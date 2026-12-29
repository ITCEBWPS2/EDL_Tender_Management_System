const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const {
  DEFAULT_BOLTS_COLUMNS,
  normalizeBoltsColumnWidths,
  formatBoltsQuantity,
  BOLTS_NUTS_COL_PCT: BOLTS_COL_PCT,
  computeBoltsRowFinancials,
  DEFAULT_BOLTS_NUTS_ITEMS,
  HEADER_CONFIG,
  resolveOpeningDateTimeParts,
  formatOpeningDateTime,
  normalizeSheetType,
  TEMPLATES,
  resolveMultiItemColumns,
  buildItemRows,
  formatItMoney,
  computeItItemFinancials,
  resolveItBidderNameAndAddress,
  bidderHasFlatItData,
  migrateLegacyItBidder
} = require('../config/openingSheetConfig');
const { formatPlCodeDisplay } = require('./plCodeRule');
const {
  resolveBidderBankPivDisplay,
  formatBondTypeDisplay,
  isBidderPiv
} = require('./bondTypeHelper');
const { renderMaterial2Pdf } = require('./openingSheetPdf/material2');
const { formatMoneyFixed2, resolveSecurityMergedTotal } = require('./amountFormat');

/**
 * Shared PDF renderer for the Opening Sheet "Date & Time of the Opening" value area.
 * Draws date first then time (or reversed if HEADER_CONFIG.dateTimeOrder === 'time-date'),
 * left-aligned right after the colon with a fixed ~7mm (20pt) gap, or using a custom separator.
 */
function drawOpeningDateTimePdf(doc, valueX, curY, opts = {}) {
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
  if (opts.separator !== undefined && opts.separator !== null) {
    doc.text(`${parts.first}${opts.separator}${parts.second}`, valueX, curY, { lineBreak: false });
    return;
  }
  const gapPt = opts.gapPt !== undefined ? opts.gapPt : HEADER_CONFIG.dateTimeGapPt;
  const firstW = doc.widthOfString(parts.first);
  doc.text(parts.first, valueX, curY, { lineBreak: false });
  doc.text(parts.second, valueX + firstW + gapPt, curY, { lineBreak: false });
}

function drawCompactDescriptionPdf(doc, text, x, y, width, {
  fontBold = 'Times-Bold',
  baseSize = 10.5,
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

function computeDynamicPdfRowHeight({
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
const {
  CANTEEN_COL_PCT,
  CANTEEN_MASTER_ITEMS,
  formatCanteenDate,
  formatCanteenTime,
  buildCanteenTitleLine1,
  splitBidderNameAddress,
  getCanteenBidderKey,
  getCanteenPriceDisplay,
  computeCanteenApplicantTotal
} = require('../config/canteenItemsData');

function registerSinhalaFonts(doc) {
  const nirmalaPath = 'C:\\Windows\\Fonts\\Nirmala.ttc';
  const iskRegular = 'C:\\Windows\\Fonts\\iskpota.ttf';
  const iskBold = 'C:\\Windows\\Fonts\\iskpotab.ttf';
  try {
    if (fs.existsSync(iskRegular)) {
      doc.registerFont('SinhalaRegular', iskRegular);
      doc.registerFont('SinhalaBold', fs.existsSync(iskBold) ? iskBold : iskRegular);
      return { regular: 'SinhalaRegular', bold: 'SinhalaBold' };
    }
    if (fs.existsSync(nirmalaPath)) {
      doc.registerFont('SinhalaRegular', nirmalaPath, 'NirmalaUI');
      doc.registerFont('SinhalaBold', nirmalaPath, 'NirmalaUI-Bold');
      return { regular: 'SinhalaRegular', bold: 'SinhalaBold' };
    }
  } catch (err) {
    console.warn('[CanteenPDF] Sinhala font registration fallback:', err.message);
  }
  return { regular: 'Times-Roman', bold: 'Times-Bold' };
}

function renderCanteenServicesPdf(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const { regular: sRegular, bold: sBold } = registerSinhalaFonts(doc);
  const latinBold = 'Times-Bold';
  const latinItalic = 'Times-Italic';

  const colWidths = CANTEEN_COL_PCT.map((p) => (p / 100) * contentWidth);
  const colXs = [];
  let accX = marginLeftRight;
  for (let i = 0; i < colWidths.length; i++) {
    colXs.push(accX);
    accX += colWidths[i];
  }

  const items = Array.isArray(data.canteenItems) && data.canteenItems.length > 0
    ? data.canteenItems
    : CANTEEN_MASTER_ITEMS;
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const applicantSetCount = Math.max(1, Math.ceil(Math.max(bidders.length, 1) / 3));

  const titleLine1 = buildCanteenTitleLine1(data);
  const titleLine2 = 'මිල ගණන් විවෘත කිරීමේ ලේඛනය';
  const dateStr = formatCanteenDate(data.openingDate || data.openingDateFormatted);
  const timeStr = formatCanteenTime(data.openingTime);

  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'D.H.G.A.Ariyadasa', designation: 'AA (Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
      ];

  const drawDottedLine = (x1, x2, y) => {
    doc.save()
      .lineWidth(0.6)
      .dash(1, { space: 2 })
      .moveTo(x1, y)
      .lineTo(x2, y)
      .stroke('#000000')
      .undash()
      .restore();
  };

  const drawCellBox = (x, y, w, h) => {
    doc.save().lineWidth(0.75).rect(x, y, w, h).stroke('#000000').restore();
  };

  const drawTableHeader = (y, appNums, setNames, showAppNames) => {
    const hdrH = showAppNames && setNames.some(Boolean) ? 33 : 26;
    const labels = [
      'අනු\nඅංකය',
      'වර්ගය',
      'ප්‍රමාණය',
      `අයදුම්කරු\n${appNums[0]}${showAppNames && setNames[0] ? `\n${setNames[0]}` : ''}`,
      `අයදුම්කරු\n${appNums[1]}${showAppNames && setNames[1] ? `\n${setNames[1]}` : ''}`,
      `අයදුම්කරු\n${appNums[2]}${showAppNames && setNames[2] ? `\n${setNames[2]}` : ''}`
    ];
    labels.forEach((lbl, idx) => {
      drawCellBox(colXs[idx], y, colWidths[idx], hdrH);
      doc.font(sBold).fontSize(showAppNames && idx >= 3 && setNames[idx - 3] ? 6.8 : 7.5).fillColor('#000000');
      const tH = doc.heightOfString(lbl, { width: colWidths[idx] - 4, align: 'center', lineGap: 0.5 });
      const tY = y + Math.max(2, (hdrH - tH) / 2);
      doc.text(lbl, colXs[idx] + 2, tY, { width: colWidths[idx] - 4, align: 'center', lineGap: 0.5 });
    });
    return y + hdrH;
  };

  for (let setIdx = 0; setIdx < applicantSetCount; setIdx++) {
    if (setIdx > 0) doc.addPage();
    let curY = marginTopBottom;

    const baseAppNo = setIdx * 3;
    const appNums = [baseAppNo + 1, baseAppNo + 2, baseAppNo + 3].map((n) => String(n).padStart(2, '0'));
    const setBidders = [bidders[baseAppNo] || null, bidders[baseAppNo + 1] || null, bidders[baseAppNo + 2] || null];

    // Title block (centered, bold, underlined)
    doc.font(sBold).fontSize(8.8).fillColor('#000000');
    doc.text(titleLine1, marginLeftRight, curY, { width: contentWidth, align: 'center', underline: true });
    curY += 13;
    doc.text(titleLine2, marginLeftRight, curY, { width: contentWidth, align: 'center', underline: true });
    curY += 20;

    // 3 numbered header lines
    const numX = marginLeftRight;
    const lblX = marginLeftRight + 26;
    const colonX = marginLeftRight + 132;
    const valX = colonX + 8;
    const rightEdge = marginLeftRight + contentWidth;

    const drawHeaderLine = (num, lbl, val, opts = {}) => {
      doc.font(sBold).fontSize(8.2);
      if (num) doc.text(num, numX, curY);
      doc.font(sRegular).fontSize(8.2);
      doc.text(lbl, lblX, curY);
      doc.text(':', colonX, curY);
      let lineHeightUsed = 12;
      if (opts.dateAndTime) {
        drawOpeningDateTimePdf(doc, valX, curY, {
          date: opts.dateStr || '',
          time: opts.timeStr || ''
        });
      } else if (val) {
        doc.font(opts.boldValue ? sBold : sRegular).fontSize(8.2);
        const maxValW = rightEdge - valX - 10;
        const measuredH = doc.heightOfString(val, { width: maxValW, lineGap: 1 });
        doc.text(val, valX, curY, { width: maxValW, lineGap: 1 });
        lineHeightUsed = Math.max(12, measuredH + 2);
        if (opts.dotted) {
          drawDottedLine(valX, rightEdge - 10, curY + lineHeightUsed - 2);
        }
      } else if (opts.dotted) {
        drawDottedLine(valX, rightEdge - 10, curY + 9);
      }
      curY += Math.max(opts.gapAfter || 13, lineHeightUsed + (opts.extraGap || 1));
    };

    drawHeaderLine("01'", 'ටෙන්ඩර් අංකය', data.tenderNumber || '', { gapAfter: 13 });
    drawHeaderLine("02'", 'දිනය සහ වේලාව', '', { dateAndTime: true, dateStr, timeStr, gapAfter: 13 });

    const showAppNames = Boolean(data.canteenShowApplicantNamesInHeader);
    const setNames = setBidders.map((b) => splitBidderNameAddress(b).name);

    setBidders.forEach((b, idx) => {
      const { name, address } = splitBidderNameAddress(b);
      drawHeaderLine(idx === 0 ? "03'" : '', `අයදුම්කරු   ${appNums[idx]}`, name, { dotted: true, boldValue: true, gapAfter: 12 });
      drawHeaderLine('', 'ලිපිනය', address, { dotted: true, boldValue: false, gapAfter: idx < 2 ? 17 : 14, extraGap: idx < 2 ? 5 : 3 });
    });

    // Section heading
    doc.font(sBold).fontSize(8.5).text('මිල ලැයිස්තුව', marginLeftRight + 20, curY, { underline: true });
    curY += 14;

    curY = drawTableHeader(curY, appNums, setNames, showAppNames);
    const maxY = pageHeight - marginTopBottom;

    let i = 0;
    while (i < items.length) {
      const span = items[i].qtyRowSpan && items[i].qtyRowSpan > 1 ? items[i].qtyRowSpan : 1;
      const group = items.slice(i, i + span);

      const rowHeights = group.map((it) => {
        doc.font(sRegular).fontSize(7.4);
        let maxH = doc.heightOfString(it.description || 'X', { width: colWidths[1] - 6, lineGap: 0.4 });
        for (let a = 0; a < 3; a++) {
          const b = setBidders[a];
          const bKey = b ? getCanteenBidderKey(b, baseAppNo + a) : '';
          const disp = bKey ? getCanteenPriceDisplay(data.prices, bKey, it.sn ?? it.no) : { display: '', isNumeric: false };
          if (disp.display && !disp.isNumeric) {
            doc.font('Times-Roman').fontSize(disp.display.length > 11 ? 6.5 : 7.4);
            const pH = doc.heightOfString(disp.display, { width: colWidths[3 + a] - 6, lineGap: 0.3 });
            if (pH > maxH) maxH = pH;
          }
        }
        return Math.max(12.2, maxH + 3.2);
      });
      let groupH = rowHeights.reduce((a, b) => a + b, 0);
      if (span > 1 && group[0].qty) {
        const qtyH = doc.heightOfString(group[0].qty, { width: colWidths[2] - 6, align: 'center', lineGap: 0.4 }) + 4;
        if (qtyH > groupH) {
          const extra = (qtyH - groupH) / span;
          for (let k = 0; k < rowHeights.length; k++) rowHeights[k] += extra;
          groupH = qtyH;
        }
      }

      if (curY + groupH > maxY) {
        doc.addPage();
        curY = marginTopBottom;
        curY = drawTableHeader(curY, appNums, setNames, showAppNames);
      }

      const groupTopY = curY;
      for (let k = 0; k < group.length; k++) {
        const it = group[k];
        const rH = rowHeights[k];
        const rY = curY;

        // Col 0: Serial no
        drawCellBox(colXs[0], rY, colWidths[0], rH);
        doc.font(sRegular).fontSize(7.4);
        const noStr = String(it.no);
        const noH = doc.heightOfString(noStr, { width: colWidths[0] - 4, align: 'center' });
        doc.text(noStr, colXs[0] + 2, rY + Math.max(1.5, (rH - noH) / 2), { width: colWidths[0] - 4, align: 'center' });

        // Col 1: Description
        drawCellBox(colXs[1], rY, colWidths[1], rH);
        const dH = doc.heightOfString(it.description || '', { width: colWidths[1] - 6, lineGap: 0.4 });
        doc.text(it.description || '', colXs[1] + 3, rY + Math.max(1.5, (rH - dH) / 2), { width: colWidths[1] - 6, lineGap: 0.4 });

        // Col 3..5: Applicant price cells
        for (let a = 0; a < 3; a++) {
          drawCellBox(colXs[3 + a], rY, colWidths[3 + a], rH);
          const b = setBidders[a];
          const bKey = b ? getCanteenBidderKey(b, baseAppNo + a) : '';
          const disp = bKey ? getCanteenPriceDisplay(data.prices, bKey, it.sn ?? it.no) : { display: '', isNumeric: false };
          if (disp.display) {
            const cellFontSize = disp.display.length > 11 ? 6.5 : 7.4;
            doc.font('Times-Roman').fontSize(cellFontSize).fillColor('#000000');
            const pH = doc.heightOfString(disp.display, { width: colWidths[3 + a] - 5, lineGap: 0.3 });
            doc.text(disp.display, colXs[3 + a] + 2.5, rY + Math.max(1.5, (rH - pH) / 2), {
              width: colWidths[3 + a] - 5,
              align: disp.isNumeric ? 'right' : 'center',
              lineGap: 0.3
            });
          }
        }

        curY += rH;
      }

      // Col 2: Quantity (merged across groupH if span > 1)
      drawCellBox(colXs[2], groupTopY, colWidths[2], groupH);
      if (group[0].qty) {
        doc.font(sRegular).fontSize(7.2);
        const qH = doc.heightOfString(group[0].qty, { width: colWidths[2] - 6, align: 'center', lineGap: 0.4 });
        doc.text(group[0].qty, colXs[2] + 3, groupTopY + Math.max(1.5, (groupH - qH) / 2), {
          width: colWidths[2] - 6,
          align: 'center',
          lineGap: 0.4
        });
      }

      i += span;
    }

    if (data.canteenShowTotalRow) {
      const totalH = 15;
      if (curY + totalH > maxY) {
        doc.addPage();
        curY = marginTopBottom;
        curY = drawTableHeader(curY, appNums, setNames, showAppNames);
      }
      for (let cIdx = 0; cIdx < 6; cIdx++) {
        drawCellBox(colXs[cIdx], curY, colWidths[cIdx], totalH);
      }
      doc.font(latinBold).fontSize(7.5).fillColor('#000000');
      doc.text('Total', colXs[1] + 3, curY + 3.5, { width: colWidths[1] - 6, align: 'left' });
      for (let a = 0; a < 3; a++) {
        const b = setBidders[a];
        const bKey = b ? getCanteenBidderKey(b, baseAppNo + a) : '';
        const totalStr = bKey ? computeCanteenApplicantTotal(data.prices, bKey, items) : '';
        if (totalStr) {
          doc.font(latinBold).fontSize(totalStr.length > 11 ? 6.5 : 7.4);
          doc.text(totalStr, colXs[3 + a] + 2.5, curY + 3.5, { width: colWidths[3 + a] - 5, align: 'right' });
        }
      }
      curY += totalH;
    }

    // Tender Opening Committee block (keep together)
    const commCount = Math.min(committee.length, 5);
    const neededCommH = 38 + commCount * 18;
    if (curY + 14 + neededCommH > maxY) {
      doc.addPage();
      curY = marginTopBottom;
    } else {
      curY += 14;
    }

    doc.font(latinBold).fontSize(8.8).fillColor('#000000');
    doc.text('Tender Opening Committee :', marginLeftRight, curY);
    curY += 16;

    const colNumX = marginLeftRight;
    const colNameX = marginLeftRight + contentWidth * 0.08;
    const colDesigX = marginLeftRight + contentWidth * 0.36;
    const colSigX = marginLeftRight + contentWidth * 0.56;

    doc.font(latinBold).fontSize(8.5);
    doc.text('Name', colNameX, curY, { underline: true });
    doc.text('Designation', colDesigX, curY, { underline: true });
    doc.text('Signature', colSigX, curY, { underline: true });
    curY += 18;

    committee.slice(0, 5).forEach((m, idx) => {
      doc.font(latinItalic).fontSize(8.5);
      doc.text(`${idx + 1}.`, colNumX, curY);
      doc.text(m.name || '', colNameX, curY, { width: colDesigX - colNameX - 6 });
      doc.text(m.designation || '', colDesigX, curY, { width: colSigX - colDesigX - 6 });
      doc.text('.......................', colSigX, curY);
      curY += 18;
    });
  }
}

const IT_COL_PCT = [25.0, 12.0, 4.5, 8.0, 9.5, 10.5, 8.5, 11.0, 11.0];

function formatItPdfMoney(val) {
  if (val === null || val === undefined || val === '') return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const str = String(val).trim();
  if (!str) return '';
  const cleaned = str.replace(/,/g, '').replace(/[^\d.-]/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '.') return str;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return str;
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}


const IT_BIDDERS_PER_PAGE = 5;

function splitItBiddersIntoPages(bidders) {
  const list = Array.isArray(bidders) ? bidders : [];
  const pageCount = Math.max(1, Math.ceil(list.length / IT_BIDDERS_PER_PAGE));

  return Array.from({ length: pageCount }, (_, p) =>
      Array.from({ length: IT_BIDDERS_PER_PAGE }, (_, i) =>
              list[p * IT_BIDDERS_PER_PAGE + i] || {
                id: `blank-${p}-${i}`,
                items: [{ id: `blank-item-${p}-${i}`, description: '', qty: '', unit: 'Nos' }]
              }
      )
  );
}

function renderItRelatedItemsPdf(doc, data, metrics) {
  splitItBiddersIntoPages(data.bidders).forEach((bidders, pageIdx) => {
    if (pageIdx > 0) doc.addPage();
    renderItRelatedItemsPdfPage(doc, { ...data, bidders }, metrics);
  });
}

function renderItRelatedItemsPdfPage(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';
  const MM_TO_PT = 72 / 25.4;

  const visibleCols = resolveMultiItemColumns(TEMPLATES.it_related_items, data.itConfig);
  const headingText = data.companyHeading || 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED';
  const descText = data.sheetDescription || data.tenderDescription || '';
  const openingDateStr = data.openingDateFormatted || (data.openingDate ? formatDotDate(data.openingDate) : '');
  const openingTimeVal = data.openingTime;

  const legacyFirstItem = data.isSaved && Array.isArray(data.items) && data.items.length > 0
    ? data.items[0]
    : { description: '', qty: '', unit: 'Nos' };

  const builtRows = buildItemRows(data.bidders, {
    defaultItem: legacyFirstItem,
    padItem: { description: '', qty: '', unit: 'Nos' },
    padToMinRows: 5
  });

  const displayBlocks = [];
  builtRows.forEach((row) => {
    if (row.isFirstOfBlock) {
      displayBlocks.push({
        bidder: row.bidder,
        blockSize: row.blockSize,
        rows: [row]
      });
    } else {
      displayBlocks[displayBlocks.length - 1].rows.push(row);
    }
  });

  const totalBodyRows = Math.max(1, builtRows.length);
  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.D.H.G.A.Ariyadasa', designation: 'AA (Exp.)' },
        { name: 'Mrs.T.A.T.E.Preathilaka', designation: 'Pro. Clerk 1' }
      ];
  const committeeRows = committee.slice(0, 5);
  const footerReserve = Math.max(82, 32 + committeeRows.length * 14 + 8);
  const printableH = pageHeight - marginTopBottom * 2;
  const headerH = 40;

  // Measure header block height dynamically
  const labelW = 195;
  const measureValW = contentWidth - labelW - 10;
  doc.fontSize(10.5).font(fontBold);
  const tnH = Math.max(15, doc.heightOfString(data.tenderNumber || 'X', { width: measureValW }) + 2);
  let descFontPt = 10.5;
  while (descFontPt > 9) {
    doc.fontSize(descFontPt);
    const lh = descFontPt * 1.15;
    if (doc.heightOfString(descText || 'X', { width: measureValW, lineGap: 1 }) <= lh * 3.25) break;
    descFontPt = Math.max(9, descFontPt - 0.5);
  }
  doc.fontSize(descFontPt);
  const descH = Math.max(descFontPt + 3, doc.heightOfString(descText || 'X', { width: measureValW, lineGap: 1 }) + 3);
  const headerBlockH = 20 + tnH + descH + 18;

  const minRowH = 9 * MM_TO_PT;
  const maxRowH = 30 * MM_TO_PT;
  const availForRows = Math.max(60, printableH - headerBlockH - headerH - footerReserve - 10);
  const computedBaseRowH = Math.max(minRowH, Math.min(maxRowH, availForRows / Math.max(1, totalBodyRows)));
  const requestedRowH = Number(data.measuredLayout?.rowHeightMm) > 0
    ? Math.max(minRowH, Math.min(maxRowH, Number(data.measuredLayout.rowHeightMm) * MM_TO_PT))
    : null;
  const baseRowH = requestedRowH !== null ? Math.min(computedBaseRowH, requestedRowH) : computedBaseRowH;

  const computeBlockLayout = () => {
    const colWidths = visibleCols.map((c) => (c.widthPct / 100) * contentWidth);
    const colXs = [];
    let ax = marginLeftRight;
    for (let i = 0; i < colWidths.length; i++) {
      colXs.push(ax);
      ax += colWidths[i];
    }

    const rowHeights = [];
    const descColIdx = visibleCols.findIndex((c) => c.key === 'description');
    const descColW = descColIdx >= 0 ? Math.max(16, colWidths[descColIdx] - 6) : 80;

    builtRows.forEach((row) => {
      const dStr = String(row.cells.description || '').trim();
      let fz = totalBodyRows >= 12 ? 8 : 8.5;
      let dH = baseRowH;
      while (fz >= 7) {
        doc.fontSize(fz).font(fontRegular);
        dH = doc.heightOfString(dStr || 'X', { width: descColW, lineGap: 0.4 }) + 6;
        if (dH <= baseRowH || fz <= 7) break;
        fz = Math.max(7, fz - 0.5);
      }
      rowHeights.push(Math.max(baseRowH, Math.min(maxRowH, dH)));
    });

    const totalBodyH = rowHeights.reduce((s, h) => s + h, 0);
    const totalH = headerBlockH + headerH + totalBodyH + footerReserve + 10;
    return { colWidths, colXs, rowHeights, totalH };
  };

  const baseLayout = computeBlockLayout();
  let fitScale = 1;
  if (baseLayout.totalH > printableH) {
    fitScale = Math.max(0.65, Number((printableH / baseLayout.totalH).toFixed(3)));
  }

  const s = fitScale < 0.996 ? fitScale : 1;
  const colWidths = baseLayout.colWidths;
  const colXs = baseLayout.colXs;
  const scaledRowHeights = baseLayout.rowHeights.map((h) => h * s);
  const scaledHeaderH = headerH * s;
  const virtualW = contentWidth;

  let curY = marginTopBottom;

  doc.fontSize(14 * s).font(fontBold).fillColor('#000000');
  doc.text(headingText, marginLeftRight, curY, { width: virtualW, align: 'center', lineBreak: false });
  curY += 20 * s;

  const sLabelW = labelW * s;
  const labelX = marginLeftRight;
  const colonX = labelX + sLabelW;
  const valX = colonX + 10 * s;
  const valW = Math.max(80, virtualW - sLabelW - 10 * s);

  doc.fontSize(10.5 * s).font(fontRegular);
  doc.text('TENDER NUMBER', labelX, curY, { width: sLabelW, lineBreak: false });
  doc.text(':', colonX, curY, { lineBreak: false });
  doc.font(fontBold);
  doc.text(data.tenderNumber || '', valX, curY, { width: valW });
  const tnActualH = doc.heightOfString(data.tenderNumber || 'X', { width: valW });
  curY += Math.max(15 * s, tnActualH + 2 * s);

  doc.fontSize(10.5 * s).font(fontRegular);
  doc.text('DISCRIPTION OF THE TENDER', labelX, curY, { width: sLabelW, lineBreak: false });
  doc.text(':', colonX, curY, { lineBreak: false });
  curY += drawCompactDescriptionPdf(doc, descText, valX, curY, valW, {
    fontBold,
    baseSize: 10.5 * s,
    minSize: Math.max(6.5, 9 * s),
    lineGap: 1 * s
  });

  doc.fontSize(10.5 * s).font(fontRegular);
  doc.text('DATE & TIME OF THE OPENING', labelX, curY, { width: sLabelW, lineBreak: false });
  doc.text(':', colonX, curY, { lineBreak: false });
  doc.font(fontBold);
  drawOpeningDateTimePdf(doc, valX, curY, {
    date: openingDateStr,
    time: openingTimeVal,
    defaultTime: '10.00 A.M.',
    timePlaceholder: '10.00 A.M.'
  });
  curY += 18 * s;

  const headerY = curY;
  visibleCols.forEach((col, idx) => {
    doc.fontSize(9 * s).font(fontBold).fillColor('#000000');
    const padX = 3;
    const lbl = col.label || '';
    const tH = doc.heightOfString(lbl, { width: Math.max(8, colWidths[idx] - padX * 2) });
    const tY = headerY + Math.max(2, (scaledHeaderH - tH) / 2);
    doc.text(lbl, colXs[idx] + padX, tY, {
      width: Math.max(8, colWidths[idx] - padX * 2),
      align: 'center'
    });
  });

  curY += scaledHeaderH;

  const isMergedCol = (col) => {
    return col.mergeRows !== undefined ? Boolean(col.mergeRows) : col.key === 'bidder_name_address';
  };

  let rowCursor = 0;
  let runningY = curY;
  const blockEndYs = [];
  const innerSegments = [];

  displayBlocks.forEach((blk) => {
    const bData = blk.bidder;
    const itemsCount = blk.blockSize;
    const blockTopY = runningY;
    const blockRowHeights = scaledRowHeights.slice(rowCursor, rowCursor + itemsCount);
    const blockH = blockRowHeights.reduce((sum, h) => sum + h, 0);
    rowCursor += itemsCount;

    const nameAddr = resolveItBidderNameAndAddress(bData);
    const remarks = String(blk.rows[0]?.cells?.remarks || '').trim();

    // Merged bidder-level cells
    visibleCols.forEach((col, cIdx) => {
      if (!isMergedCol(col)) return;
      const x = colXs[cIdx];
      const w = colWidths[cIdx];
      const padX = 4;
      const availW = Math.max(8, w - padX * 2);

      if (col.key === 'bidder_name_address') {
        if (!nameAddr) return;
        const lines = nameAddr.split(/\r?\n/);
        const firstLine = lines[0] || '';
        const restText = lines.slice(1).join('\n');
        const opts = { width: availW, align: 'center', lineGap: 0.4 * s };

        doc.font(fontBold).fontSize(9 * s);
        const firstH = firstLine ? doc.heightOfString(firstLine, opts) : 0;
        doc.font(fontRegular).fontSize(8.5 * s);
        const restH = restText ? doc.heightOfString(restText, opts) : 0;

        let innerY = blockTopY + Math.max(2, (blockH - firstH - restH) / 2);
        doc.fillColor('#000000');
        if (firstLine) {
          doc.font(fontBold).fontSize(9 * s).text(firstLine, x + padX, innerY, opts);
          innerY += firstH;
        }
        if (restText) {
          doc.font(fontRegular).fontSize(8.5 * s).text(restText, x + padX, innerY, {
            ...opts,
            height: Math.max(6, blockTopY + blockH - innerY - 2)
          });
        }
      } else {
        const val = col.key === 'remarks' ? remarks : String(blk.rows[0]?.cells?.[col.key] || '');
        if (!val) return;
        doc.fontSize(8 * s).font(fontRegular).fillColor('#000000');
        const tH = doc.heightOfString(val, { width: availW, align: 'center' });
        const tY = blockTopY + Math.max(2, (blockH - tH) / 2);
        doc.text(val, x + padX, tY, {
          width: availW,
          height: Math.max(6, blockTopY + blockH - tY - 2),
          align: 'center'
        });
      }
    });

    // Item sub-rows
    let subY = blockTopY;
    blk.rows.forEach((row, rIdx) => {
      const rH = blockRowHeights[rIdx] || (baseRowH * s);
      const fin = row.financials;

      if (rIdx > 0) {
        visibleCols.forEach((col, cIdx) => {
          if (!isMergedCol(col)) {
            innerSegments.push({ x1: colXs[cIdx], x2: colXs[cIdx] + colWidths[cIdx], y: subY });
          }
        });
      }

      visibleCols.forEach((col, cIdx) => {
        if (isMergedCol(col)) return;
        let val = '';
        let align = 'center';
        let baseSize = 8 * s;

        switch (col.key) {
          case 'bidder_name_address':
            val = rIdx === 0 ? nameAddr : '';
            align = 'left';
            baseSize = 8.5 * s;
            break;
          case 'description':
            val = row.cells.description || '';
            align = 'left';
            baseSize = (totalBodyRows >= 12 ? 8 : 8.5) * s;
            break;
          case 'qty':
            val = row.cells.qty || '';
            align = 'center';
            break;
          case 'make_model':
            val = fin.makeModel;
            align = 'center';
            break;
          case 'unit_price_no_vat':
            val = fin.unitPrice;
            align = 'right';
            break;
          case 'total_price_no_vat':
            val = fin.totalExcl;
            align = 'right';
            break;
          case 'total_vat':
            val = fin.totalVat;
            align = 'right';
            break;
          case 'total_price_with_vat':
            val = fin.totalIncl;
            align = 'right';
            break;
          case 'remarks':
            val = row.cells.remarks || '';
            align = 'left';
            break;
          default:
            val = String(row.cells?.[col.key] ?? '');
            align = col.align || 'center';
            break;
        }

        if (!val) return;
        const padX = 3;
        const textW = Math.max(8, colWidths[cIdx] - padX * 2);
        let fz = baseSize;
        let tH = rH;
        const minCellFont = Math.max(5.5, 6.5 * s);
        while (fz >= minCellFont) {
          doc.fontSize(fz).font(fontRegular).fillColor('#000000');
          tH = doc.heightOfString(val, { width: textW, lineGap: 0.3 * s });
          if (tH <= rH - 3 || fz <= minCellFont) break;
          fz = Math.max(minCellFont, fz - 0.5);
        }
        const tY = subY + Math.max(1.5, (rH - tH) / 2);
        doc.text(val, colXs[cIdx] + padX, tY, { width: textW, height: Math.max(5, rH - 2), align: 'center', lineGap: 0.3 * s });
      });

      subY += rH;
    });

    runningY = blockTopY + blockH;
    blockEndYs.push(runningY);
  });

  const tableBottomY = runningY;

  // Inner vertical lines (thin 0.75pt)
  for (let i = 1; i < colXs.length; i++) {
    doc.save().lineWidth(0.75).moveTo(colXs[i], headerY).lineTo(colXs[i], tableBottomY).stroke('#000000').restore();
  }

  // Thin horizontal lines between item sub-rows of the same bidder block (only across non-merged columns)
  innerSegments.forEach((seg) => {
    doc.save().lineWidth(0.75).moveTo(seg.x1, seg.y).lineTo(seg.x2, seg.y).stroke('#000000').restore();
  });

  // Thick horizontal lines (header top, header bottom, and each bidder block bottom)
  doc.save().lineWidth(1.5).moveTo(marginLeftRight, headerY).lineTo(marginLeftRight + virtualW, headerY).stroke('#000000').restore();
  doc.save().lineWidth(1.5).moveTo(marginLeftRight, curY).lineTo(marginLeftRight + virtualW, curY).stroke('#000000').restore();
  blockEndYs.forEach((yLine) => {
    doc.save().lineWidth(1.5).moveTo(marginLeftRight, yLine).lineTo(marginLeftRight + virtualW, yLine).stroke('#000000').restore();
  });

  // Thick outer left & right border
  doc.save().lineWidth(1.5)
    .moveTo(marginLeftRight, headerY).lineTo(marginLeftRight, tableBottomY)
    .moveTo(marginLeftRight + virtualW, headerY).lineTo(marginLeftRight + virtualW, tableBottomY)
    .stroke('#000000').restore();

  curY = tableBottomY + 7 * s;

  doc.fontSize(10 * s).font(fontBold);
  doc.text('BOC OFFICIALS', marginLeftRight, curY, { lineBreak: false });
  const bocW = doc.widthOfString('BOC OFFICIALS');
  doc.moveTo(marginLeftRight, curY + 11 * s).lineTo(marginLeftRight + bocW, curY + 11 * s).lineWidth(0.75).stroke('#000000');

  const bocHeaderY = curY + 13 * s;
  const colNameX = marginLeftRight + 18 * s;
  const colDesigX = marginLeftRight + virtualW * 0.25;
  const colSigX = marginLeftRight + virtualW * 0.39;

  doc.fontSize(9.5 * s).font(fontBold);
  doc.text('NAME', colNameX, bocHeaderY, { lineBreak: false });
  doc.text('DESIGNATION', colDesigX, bocHeaderY, { lineBreak: false });
  doc.text('SIGNATURE', colSigX, bocHeaderY, { lineBreak: false });

  let officialY = bocHeaderY + 13 * s;
  committeeRows.forEach((member, idx) => {
    doc.fontSize(9 * s).font(fontBold);
    doc.text(`${idx + 1}`, marginLeftRight, officialY, { lineBreak: false });
    doc.text(member.name || '', colNameX, officialY, { width: Math.max(20, colDesigX - colNameX - 6), lineBreak: false });
    doc.text(member.designation || '', colDesigX, officialY, { width: Math.max(20, colSigX - colDesigX - 6), lineBreak: false });
    doc.font(fontRegular);
    doc.text('......................', colSigX, officialY, { lineBreak: false });
    officialY += 13 * s;
  });

  // Receipt block on right side of footer
  const receiptX = marginLeftRight + virtualW * 0.58;
  let rY = curY;
  doc.fontSize(9 * s).font(fontBold);
  doc.text('Received.............Originals &.............Duplicates of the above Tender.', receiptX, rY, {
    width: virtualW * 0.42
  });
  rY += 15 * s;
  doc.text('Name        :..............................', receiptX, rY, { lineBreak: false });
  rY += 13 * s;
  doc.text('Designation :..............................', receiptX, rY, { lineBreak: false });
  rY += 13 * s;
  doc.text('Signature   :..............................', receiptX, rY, { lineBreak: false });
}

/**
 * Generates Official Materials 2 - Bolts & Nuts Opening Sheet PDF (A4 Landscape)
 */
function renderBoltsNutsPdf(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';


  let curY = marginTopBottom;

  const headingText = data.companyHeading || 'Electricity Distribution Lanka (Private) Limited';
  doc.fontSize(12).font(fontBold).fillColor('#000000');
  doc.text(headingText, marginLeftRight, curY, { width: contentWidth, align: 'center' });
  curY += 17;

  const labelX = marginLeftRight;
  const labelW = 140;
  const colonX = labelX + labelW;
  const valX = colonX + 10;
  const valW = contentWidth - labelW - 10;

  const descText = data.sheetDescription || data.tenderDescription || '';
  const openingDateStr = data.openingDateFormatted || (data.openingDate ? formatDotDate(data.openingDate) : '');

  const drawMetaRow = (label, val) => {
    doc.fontSize(9.5).font(fontRegular);
    doc.text(label, labelX, curY, { width: labelW });
    doc.text(':', colonX, curY);
    doc.text(val || '', valX, curY, { width: valW });
    const h = doc.heightOfString(val || 'X', { width: valW });
    curY += Math.max(12.5, h + 2);
  };

  drawMetaRow('Tender No', data.tenderNumber || '');
  drawMetaRow('Description of the Tender', descText);
  doc.fontSize(9.5).font(fontRegular);
  doc.text('Date & Time of the Opening', labelX, curY, { width: labelW });
  doc.text(':', colonX, curY);
  drawOpeningDateTimePdf(doc, valX, curY, {
    date: openingDateStr,
    time: data.openingTime,
    defaultTime: '10.00am',
    timePlaceholder: '10.00am'
  });
  curY += 18; // ~3mm gap before table

  // Resolve visible columns from boltsConfig or default 14 columns
  const rawCols = Array.isArray(data.boltsConfig?.columns) && data.boltsConfig.columns.length > 0
    ? data.boltsConfig.columns
    : DEFAULT_BOLTS_COLUMNS;
  const visibleCols = normalizeBoltsColumnWidths(rawCols);
  const colWidths = visibleCols.map((c) => (c.widthPct / 100) * contentWidth);
  const colXs = [];
  let accX = marginLeftRight;
  for (let i = 0; i < colWidths.length; i++) {
    colXs.push(accX);
    accX += colWidths[i];
  }

  const bidSecurityAmt = (data.bidSecurityAmount && String(data.bidSecurityAmount).trim())
      ? String(data.bidSecurityAmount).trim()
      : 'Rs.95,000.00';
  const bidSecIndices = visibleCols
    .map((c, idx) => (c.group === 'bid_security' ? idx : -1))
    .filter((idx) => idx >= 0);
  const hasBidSecGroup = bidSecIndices.length > 0;
  const firstBidSecIdx = hasBidSecGroup ? bidSecIndices[0] : -1;
  const lastBidSecIdx = hasBidSecGroup ? bidSecIndices[bidSecIndices.length - 1] : -1;

  // Measure header heights dynamically so nothing clips
  doc.font(fontBold);
  let measuredH1 = 16;
  let measuredH2 = 22;
  let measuredFullH = 38;
  if (hasBidSecGroup) {
    const gW = bidSecIndices.reduce((s, idx) => s + colWidths[idx], 0);
    doc.fontSize(7);
    measuredH1 = Math.max(16, doc.heightOfString(`Value of the Bid Security ${bidSecurityAmt}`, { width: Math.max(20, gW - 4), lineGap: 0.8 }) + 5);
    bidSecIndices.forEach((idx) => {
      const fz = visibleCols[idx].widthPct <= 5 ? 6.6 : 7;
      doc.fontSize(fz);
      const h = doc.heightOfString(visibleCols[idx].label || '', { width: Math.max(12, colWidths[idx] - 3), lineGap: 0.8 }) + 6;
      if (h > measuredH2) measuredH2 = h;
    });
    measuredFullH = Math.max(measuredFullH, measuredH1 + measuredH2);
  }
  visibleCols.forEach((col, idx) => {
    if (col.group === 'bid_security') return;
    const fz = col.widthPct <= 5 ? 6.6 : 7;
    doc.fontSize(fz);
    const h = doc.heightOfString(col.label || '', { width: Math.max(12, colWidths[idx] - 3), lineGap: 0.8 }) + 8;
    if (h > measuredFullH) measuredFullH = h;
  });
  const h1 = measuredH1;
  const totalHeaderH = Math.max(measuredFullH, h1 + measuredH2);
  const h2 = totalHeaderH - h1;

  const drawCellBox = (x, y, w, h, lineW = 0.55) => {
    doc.save().lineWidth(lineW).rect(x, y, w, h).stroke('#000000').restore();
  };

  const drawCellText = (text, x, y, w, h, fontSize = 7, bold = false, align = 'center', vAlign = 'middle', singleLine = false) => {
    const str = text ? String(text) : '';
    if (!str) return;
    let fz = fontSize;
    doc.font(bold ? fontBold : fontRegular).fontSize(fz).fillColor('#000000');
    const padX = singleLine ? 1.5 : 2.5;
    const availW = Math.max(4, w - padX * 2);
    if (singleLine) {
      while (fz > 5.5 && doc.widthOfString(str) > availW) {
        fz -= 0.3;
        doc.fontSize(fz);
      }
      const textY = y + Math.max(1.5, (h - fz) / 2);
      doc.text(str, x + padX, textY, { width: availW, align, lineBreak: false });
      return;
    }
    const textH = doc.heightOfString(str, { width: availW, lineGap: 0.6 });
    const textY = vAlign === 'top' ? y + 2.5 : y + Math.max(1.5, (h - textH) / 2);
    doc.text(str, x + padX, textY, {
      width: availW,
      align,
      lineGap: 0.6
    });
  };

  const drawBidderNameBlock = (rawName, x, y, w, h, fontSize = 7.3) => {
    const str = rawName ? String(rawName) : '';
    if (!str) return;
    const lines = str.split(/\r?\n/);
    const firstLine = lines[0] || '';
    const restText = lines.slice(1).join('\n').trim();
    const padX = 3;
    const availW = Math.max(6, w - padX * 2);
    let innerY = y + 2.5;
    if (firstLine) {
      doc.fontSize(fontSize).font(fontBold).fillColor('#000000');
      doc.text(firstLine, x + padX, innerY, { width: availW, align: 'left', lineGap: 0.6 });
      innerY += doc.heightOfString(firstLine, { width: availW, lineGap: 0.6 }) + 1;
    }
    if (restText && innerY < y + h - 4) {
      doc.fontSize(fontSize).font(fontRegular).fillColor('#000000');
      doc.text(restText, x + padX, innerY, { width: availW, align: 'left', lineGap: 0.6 });
    }
  };

  let tableTopY = curY;
  const drawTableHeader = () => {
    tableTopY = curY;
    visibleCols.forEach((col, idx) => {
      const fz = col.widthPct <= 5 ? 6.6 : 7;
      if (col.group === 'bid_security') {
        if (idx === firstBidSecIdx) {
          const groupW = bidSecIndices.reduce((s, i) => s + colWidths[i], 0);
          drawCellBox(colXs[idx], curY, groupW, h1, 0.7);
          drawCellText(`Value of the Bid Security ${bidSecurityAmt}`, colXs[idx], curY, groupW, h1, 7, true);
        }
        drawCellBox(colXs[idx], curY + h1, colWidths[idx], h2, 0.7);
        drawCellText(col.label || '', colXs[idx], curY + h1, colWidths[idx], h2, fz, true);
      } else {
        drawCellBox(colXs[idx], curY, colWidths[idx], totalHeaderH, 0.7);
        drawCellText(col.label || '', colXs[idx], curY, colWidths[idx], totalHeaderH, fz, true);
      }
    });
    curY += totalHeaderH;
  };
  drawTableHeader();

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const totalBlocks = Math.ceil(Math.max(3, bidders.length) / 3) * 3;
  const fallbackDesc = (data.tenderDescription || data.sheetDescription || 'Bolts & Nuts Item').trim();
  const rawItems = Array.isArray(data.items) && data.items.length > 0
    ? [...data.items]
    : [{ description: fallbackDesc, qty: '', unit: 'Nos' }];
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
  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
      ];
  const committeeRows = committee.slice(0, 5);
  const footerReserve = Math.max(82, 34 + committeeRows.length * 14);
  const availBodyH = Math.max(90, pageHeight - marginTopBottom - curY - footerReserve - 8);
  const rowH = Math.max(12, Math.min(24, availBodyH / (3 * itemsPerBlock)));
  const bodyFontSize = itemsPerBlock * 3 > 14 ? 6.8 : 7.3;

  const rawRowH = availBodyH / (totalBlocks * itemsPerBlock);


  for (let b = 0; b < totalBlocks; b++) {
    if (b > 0 && b % 3 === 0) {
      doc.save().lineWidth(1.2)
          .rect(marginLeftRight, tableTopY, contentWidth, curY - tableTopY)
          .stroke('#000000').restore();
      doc.addPage();
      curY = marginTopBottom;
      drawTableHeader();
    }

    const bData = bidders[b] || null;

    let bidderName = String(bData?.nameAndAddress || bData?.bidderNameAddress || bData?.nameAddressText || '').trim();
    if (!bidderName.includes('\n')) {
      [bData?.name, bData?.address].forEach((part) => {
        const p = String(part || '').trim();
        if (p && !bidderName.includes(p)) bidderName = bidderName ? `${bidderName}\n${p}` : p;
      });
    }

    const itemValues = Array.isArray(bData?.itemValues) ? bData.itemValues : [];
    const hasData = Boolean(
        bidderName || bData?.bondNo || bData?.remarks ||
        resolveBidderBankPivDisplay(bData, false) ||
        itemValues.some((iv) => Object.values(iv || {}).some((v) => typeof v !== 'boolean' && String(v ?? '').trim()))
    );
    const offerNo = bData?.offerNo ? String(bData.offerNo) : (hasData ? `${b + 1}` : '');
    const blockH = rowH * itemsPerBlock;
    const blockStartY = curY;

    const getBidderLevelValue = (colKey) => {
      switch (colKey) {
        case 'bank_piv':
          return String(resolveBidderBankPivDisplay(bData, false) || '')
              .replace(/^Bank\s*[-–—:]\s*/i, '');
        case 'bond_no':
          return bData?.bondNo || '';
        case 'bid_bond_expired_on':
          return bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || bData?.bidBondExpieredOn || '';

        case 'remarks':
          return bData?.remarks || bData?.remaks || '';
        default:
          return bData?.customValues?.[colKey] || '';
      }
    };

    const isBidderLevelMerged = (col) => {
      if (col.key === 'offer_no' || col.key === 'bidder_name_address') return true;
      return col.mergeRows !== undefined ? Boolean(col.mergeRows) : Boolean(data.mergeSecurityColumns);
    };

    // Merged-across-block columns
    visibleCols.forEach((col, idx) => {
      if (col.key === 'offer_no') {
        drawCellBox(colXs[idx], blockStartY, colWidths[idx], blockH, 0.55);
        drawCellText(offerNo, colXs[idx], blockStartY, colWidths[idx], blockH, bodyFontSize, true, 'center');
      } else if (col.key === 'bidder_name_address') {
        drawCellBox(colXs[idx], blockStartY, colWidths[idx], blockH, 0.55);
        drawBidderNameBlock(bidderName, colXs[idx], blockStartY, colWidths[idx], blockH, bodyFontSize);
      } else if (
        ['bank_piv', 'bond_no', 'bid_bond_expired_on', 'remarks'].includes(col.key) ||
        col.isCustom
      ) {
        if (isBidderLevelMerged(col)) {
          drawCellBox(colXs[idx], blockStartY, colWidths[idx], blockH, 0.55);
          drawCellText(
              getBidderLevelValue(col.key),
              colXs[idx],
              blockStartY,
              colWidths[idx],
              blockH,
              bodyFontSize,
              false,
              col.key === 'remarks' ? 'left' : 'center',
              'middle',
              col.key === 'bid_bond_expired_on'
          );
        }
      }
    });

    for (let r = 0; r < itemsPerBlock; r++) {
      const it = itemsList[r];
      const fin = computeBoltsRowFinancials(it, itemValues[r]);
      const rY = blockStartY + r * rowH;

      visibleCols.forEach((col, idx) => {
        if (col.key === 'offer_no' || col.key === 'bidder_name_address') return;
        const align =
          col.key === 'item_name' || col.key === 'remarks'
            ? 'left'
            : ['unit_price_excl_vat', 'total_amount_excl_vat', 'total_vat_component', 'total_amount_incl_vat'].includes(col.key)
            ? 'right'
            : 'center';
        const isBoldCell = col.key === 'total_qty';
        let cellText = '';
        switch (col.key) {
          case 'item_name':
            cellText = it.description;
            break;
          case 'total_qty':
            cellText = formatBoltsQuantity(it.qty);
            break;
          case 'make_model':
            cellText = fin.makeModel;
            break;
          case 'unit_price_excl_vat':
            cellText = fin.unitPriceExcl;
            break;
          case 'total_amount_excl_vat':
            cellText = fin.totalExcl;
            break;
          case 'total_vat_component':
            cellText = fin.totalVat;
            break;
          case 'total_amount_incl_vat':
            cellText = fin.totalIncl;
            break;
          default:
            if (isBidderLevelMerged(col)) return;
            cellText = getBidderLevelValue(col.key);
            break;
        }
        drawCellBox(colXs[idx], rY, colWidths[idx], rowH, 0.55);
        drawCellText(
            cellText,
            colXs[idx],
            rY,
            colWidths[idx],
            rowH,
            bodyFontSize,
            isBoldCell,
            align,
            'middle',
            col.key === 'bid_bond_expired_on'
        );
      });
    }

    // Thick border separating bidder blocks
    doc.save().lineWidth(1.2)
      .moveTo(marginLeftRight, blockStartY)
      .lineTo(marginLeftRight + contentWidth, blockStartY)
      .moveTo(marginLeftRight, blockStartY + blockH)
      .lineTo(marginLeftRight + contentWidth, blockStartY + blockH)
      .stroke('#000000')
      .restore();

    curY += blockH;
  }

  // Outer thick border around whole table
  doc.save().lineWidth(1.2)
    .rect(marginLeftRight, tableTopY, contentWidth, curY - tableTopY)
    .stroke('#000000')
    .restore();

  curY = Math.max(curY + 10, pageHeight - marginTopBottom - footerReserve);
  const officialsX = labelX;
  const officialsW = contentWidth * 0.54;

  doc.fontSize(9.5).font(fontBold);
  doc.text('BOC OFFICIALS', officialsX, curY);
  const bocW = doc.widthOfString('BOC OFFICIALS');
  doc.moveTo(officialsX, curY + 11).lineTo(officialsX + bocW, curY + 11).lineWidth(0.75).stroke('#000000');

  const bocHeaderY = curY + 15;
  const bocCol1X = officialsX;
  const bocCol1W = 16;
  const bocCol2X = bocCol1X + bocCol1W;
  const bocCol2W = 150;
  const bocCol3X = bocCol2X + bocCol2W + 5;
  const bocCol3W = 110;
  const bocCol4X = bocCol3X + bocCol3W + 5;
  const bocCol4W = officialsW - (bocCol4X - officialsX);

  doc.fontSize(8.5).font(fontBold);
  doc.text('NAME', bocCol2X, bocHeaderY);
  doc.text('Designation', bocCol3X, bocHeaderY);
  doc.text('SIGNATURE', bocCol4X, bocHeaderY);

  let officialRowY = bocHeaderY + 13;
  committeeRows.forEach((member, idx) => {
    doc.fontSize(8.5).font(fontBold);
    doc.text(`${idx + 1}`, bocCol1X, officialRowY);
    doc.text(member.name || '', bocCol2X, officialRowY, { width: bocCol2W - 4 });
    doc.text(member.designation || '', bocCol3X, officialRowY, { width: bocCol3W - 4 });
    doc.font(fontRegular);
    doc.text('..........................', bocCol4X, officialRowY, { width: bocCol4W });
    officialRowY += 14;
  });

  const receiptW = 290;
  const receiptX = marginLeftRight + contentWidth - receiptW;
  let rY = curY + 2;
  doc.fontSize(8.5).font(fontBold);
  doc.text('Received..............Originals &............... Duplicates of the above Tender.', receiptX, rY, { width: receiptW, align: 'right' });
  rY += 14;
  doc.text('Name        :............................................', receiptX, rY, { width: receiptW, align: 'right' });
  rY += 14;
  doc.text('Designation :............................................', receiptX, rY, { width: receiptW, align: 'right' });
  rY += 14;
  doc.text('Signature   :............................................', receiptX, rY, { width: receiptW, align: 'right' });

  const footerText = data.footerText || 'WPSII';
  if (footerText) {
    doc.fontSize(9).font(fontBold);
    doc.text(footerText, marginLeftRight, Math.min(pageHeight - marginTopBottom - 10, Math.max(officialRowY + 2, rY + 14)), {
      width: contentWidth,
      align: 'right'
    });
  }
}

/**
 * Formats a Date object or string to "dd.mm.yyyy"
 */
function formatDotDate(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return String(dateVal);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}.${month}.${year}`;
}

/**
 * Formats tender number formatted e.g. "WPSII / T/ 2026 / 076"
 */
function formatTenderNumberForSheet(tenderNumber) {
  if (!tenderNumber) return '';
  const parts = tenderNumber.split('/').map(p => p.trim());
  if (parts.length >= 4) {
    return `${parts[0]} / ${parts[1]}/ ${parts[2]} / ${parts[3]}`;
  }
  return parts.join(' / ');
}

/**
 * Generates Building Rental Opening Sheet PDF (A4 Landscape)
 */
function renderBuildingRentalPdf(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';
  const fontItalic = 'Times-Italic';
  const fontBoldItalic = 'Times-BoldItalic';

  // 1. Top Block
  const labelX = marginLeftRight;
  const colonX = marginLeftRight + 210;
  const valueX = colonX + 22;
  const valueWidth = contentWidth - (valueX - labelX);

  let curY = marginTopBottom + 6;
  const formattedTenderNo = formatTenderNumberForSheet(data.tenderNumber);
  const openingDateStr = data.openingDateFormatted || formatDotDate(data.openingDate);
  const openingDateTimeStr = formatOpeningDateTime({
    date: openingDateStr,
    time: data.openingTime,
    defaultTime: '10.00 A.M.',
    separator: ' - ',
    datePlaceholder: '[Date]',
    timePlaceholder: '10.00 A.M.'
  });

  const topFields = [
    { label: 'Name of the Tender', val: data.sheetDescription || data.tenderDescription || '' },
    { label: 'Tender No.', val: formattedTenderNo },
    { label: 'Date & Time of the Opening', val: openingDateTimeStr }
  ];

  topFields.forEach(field => {
    doc.fontSize(12).font(fontRegular);
    doc.text(field.label, labelX, curY, { width: colonX - labelX - 5 });
    doc.text(':', colonX, curY);

    doc.font(fontBold);
    const valHeight = doc.heightOfString(field.val, { width: valueWidth, lineGap: 1 });
    doc.text(field.val, valueX, curY, { width: valueWidth, lineGap: 1 });
    curY += Math.max(valHeight, 14) + 10;
  });

  curY += 8;

  // 2. Bidders Table
  const columns = Array.isArray(data.tableColumns) && data.tableColumns.length >= 2
    ? data.tableColumns
    : ['Name & Address of the Bidder', 'Monthly Rental', 'No. of saft.', 'Remarks'];

  const colCount = columns.length;
  const serialColWidth = 53;
  const remainingWidth = contentWidth - serialColWidth;

  const otherColWidths = [];
  if (colCount === 4) {
    otherColWidths.push(remainingWidth * (38 / 93));
    otherColWidths.push(remainingWidth * (17 / 93));
    otherColWidths.push(remainingWidth * (17 / 93));
    otherColWidths.push(remainingWidth * (21 / 93));
  } else if (colCount === 2) {
    otherColWidths.push(remainingWidth * 0.60, remainingWidth * 0.40);
  } else if (colCount === 3) {
    otherColWidths.push(remainingWidth * 0.46, remainingWidth * 0.27, remainingWidth * 0.27);
  } else {
    const firstCol = remainingWidth * 0.35;
    const perOther = (remainingWidth - firstCol) / (colCount - 1);
    otherColWidths.push(firstCol);
    for (let i = 1; i < colCount; i++) otherColWidths.push(perOther);
  }

  const allColWidths = [serialColWidth, ...otherColWidths];
  const headerHeight = 34;
  const totalRows = Math.max(3, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 3)));

  let rowHeight = 68;
  if (totalRows === 4) rowHeight = 54;
  else if (totalRows >= 5) rowHeight = 44;

  function drawTableHeader(y) {
    doc.lineWidth(1).strokeColor('#000000');
    let x = labelX;
    doc.rect(x, y, allColWidths[0], headerHeight).stroke();
    x += allColWidths[0];

    for (let i = 0; i < colCount; i++) {
      const w = allColWidths[i + 1];
      doc.rect(x, y, w, headerHeight).stroke();
      doc.fontSize(11).font(fontBoldItalic);
      doc.text(columns[i], x + 4, y + 10, { width: w - 8, align: 'center' });
      x += w;
    }
  }

  function drawTableRow(y, rowIndex, rowData) {
    doc.lineWidth(1).strokeColor('#000000');
    let x = labelX;
    doc.rect(x, y, allColWidths[0], rowHeight).stroke();
    const serialText = String(rowIndex + 1);
    if (serialText) {
      doc.fontSize(11).font(fontRegular);
      doc.text(serialText, x, y + (rowHeight / 2) - 6, { width: allColWidths[0], align: 'center' });
    }
    x += allColWidths[0];

    for (let i = 0; i < colCount; i++) {
      const w = allColWidths[i + 1];
      doc.rect(x, y, w, rowHeight).stroke();
      const cellText = rowData && rowData[i] ? String(rowData[i]) : '';
      if (cellText) {
        doc.fontSize(11).font(fontRegular);
        const isNumeric = /^[0-9,.]+(?:\s*(?:LKR|sqft|saft))?$/i.test(cellText.trim());
        doc.text(cellText, x + 6, y + 8, { width: w - 12, align: isNumeric ? 'right' : 'left' });
      }
      x += w;
    }
  }

  drawTableHeader(curY);
  curY += headerHeight;

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  for (let r = 0; r < totalRows; r++) {
    const committeeBlockSpace = 130;
    const isNearBottom = curY + rowHeight > pageHeight - marginTopBottom - (r === totalRows - 1 ? committeeBlockSpace : 20);

    if (isNearBottom) {
      doc.addPage();
      curY = marginTopBottom + 6;
      drawTableHeader(curY);
      curY += headerHeight;
    }

    const bData = bidders[r] || null;
    let cellValues = null;
    if (bData) {
      if (Array.isArray(bData)) cellValues = bData;
      else if (typeof bData === 'object') {
        cellValues = [
          bData.nameAndAddress || bData.name || '',
          bData.monthlyRental || bData.quotedPrice || '',
          bData.sqft || bData.saft || bData.deliveryPeriod || '',
          bData.remarks || ''
        ];
      }
    }
    drawTableRow(curY, r, cellValues);
    curY += rowHeight;
  }

  // 3. Committee Block
  curY += 23;
  if (curY + 120 > pageHeight - marginTopBottom) {
    doc.addPage();
    curY = marginTopBottom + 6;
  }

  doc.fontSize(12).font(fontBold);
  doc.text('Tender Opening Committee:', labelX, curY);
  curY += 22;

  const commCol1X = labelX;
  const commCol1W = 35;
  const commCol2X = commCol1X + commCol1W;
  const commCol2W = 230;
  const commCol3X = commCol2X + commCol2W + 20;
  const commCol3W = 230;
  const commCol4X = commCol3X + commCol3W + 20;
  const commCol4W = contentWidth - (commCol4X - labelX);

  const nameIndent = 5.7; // ~2mm left indent
  const committeeHeaders = [
    { title: 'Name', x: commCol2X + nameIndent },
    { title: 'Designation', x: commCol3X },
    { title: 'Signature', x: commCol4X }
  ];

  committeeHeaders.forEach(ch => {
    doc.fontSize(11.5).font(fontBoldItalic);
    doc.text(ch.title, ch.x, curY);
    const w = doc.widthOfString(ch.title);
    doc.moveTo(ch.x, curY + 14).lineTo(ch.x + w, curY + 14).lineWidth(0.75).stroke('#000000');
  });

  curY += 26;
  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [{ name: '', designation: '' }, { name: '', designation: '' }, { name: '', designation: '' }];

  committee.slice(0, 5).forEach((member, idx) => {
    doc.fontSize(11.5).font(fontBoldItalic);
    const nameH = doc.heightOfString(member.name || '', { width: commCol2W - 10 });
    const rowStep = Math.max(25.5, nameH + 6);
    doc.text(`${idx + 1}.`, commCol1X, curY);
    doc.text(member.name || '', commCol2X + nameIndent, curY, { width: commCol2W - 10, align: 'left' });
    doc.text(member.designation || '', commCol3X, curY, { width: commCol3W - 5 });
    doc.font(fontRegular);
    doc.text('.......................................................', commCol4X, curY, { width: commCol4W });
    curY += rowStep;
  });
}

/**
 * Generates Vehicle Hiring Opening Sheet PDF (A4 Landscape, matching sheet 2.jpg)
 */
function renderVehicleHiringPdf(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';
  const fontItalic = 'Times-Italic';
  const fontBoldItalic = 'Times-BoldItalic';

  let curY = marginTopBottom + 2;

  // 1. Heading: Centered, Bold, 14pt
  doc.fontSize(14).font(fontBold);
  doc.text('Electricity Distribution Lanka (Private) Limited', marginLeftRight, curY, {
    width: contentWidth,
    align: 'center'
  });
  curY += 22;

  // 2. Top block: colons aligned, labels in capitals / small-caps style 10pt
  const labelX = marginLeftRight;
  const colonX = marginLeftRight + 210;
  const valueX = colonX + 16;
  const valueWidth = contentWidth - (valueX - labelX);

  const formattedTenderNo = data.tenderNumber || '';
  const openingDateStr = data.openingDateFormatted || formatDotDate(data.openingDate);

  // Line 1: TENDER NUMBER
  doc.fontSize(10).font(fontRegular);
  doc.text('TENDER NUMBER', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  doc.text(formattedTenderNo, valueX, curY, { width: valueWidth });
  curY += 16;

  // Line 2: DISCRIPTION OF THE TENDER (preserve exact spelling)
  doc.fontSize(10).font(fontRegular);
  doc.text('DISCRIPTION OF THE TENDER', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  const vhDesc = data.sheetDescription || data.tenderDescription || '';
  curY += drawCompactDescriptionPdf(doc, vhDesc, valueX, curY, valueWidth, {
    fontBold,
    baseSize: 10,
    minSize: 9,
    lineGap: 1
  }) + 1;

  // Line 3: DATE & TIME OF THE OPENING : {date}   {time}
  doc.fontSize(10).font(fontRegular);
  doc.text('DATE & TIME OF THE OPENING', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  drawOpeningDateTimePdf(doc, valueX, curY, {
    date: openingDateStr,
    time: data.openingTime,
    defaultTime: '10.00A.M.',
    timePlaceholder: '10.00A.M.'
  });
  curY += 18;

  // 3. Bidders Table (14 columns, 2-level header with merged groups, Branch removed)
  const colWidths = [
    32,   // 0. OFFER NO
    contentWidth - (32 + 48 + 48 + 48 + 48 + 56 + 48 + 48 + 48 + 60 + 46 + 58), // 1. NAME & ADDRESS OF THE BIDDER
    48,   // 2. DUPLICATE RECEIVED
    48,   // 3. CAPITAL COST (CC)
    48,   // 4. RUNNING COST (RC)
    48,   // 5. FUEL ECONOMY (e)
    56,   // 6. BID PRICES PER.(2000KM)
    48,   // 7. VEHICLE NO
    48,   // 8. YEAR OF REGISTRA.
    48,   // 9. VEHICLE TYPE
    60,   // 10. BANK / PIV
    46,   // 11. BOND NO:
    58,   // 12. BID BOND EXPIERD ON
  ];

  const headerR1H = 15;
  const headerR2H = 22;
  const totalHeaderH = headerR1H + headerR2H;

  const totalRows = Math.max(4, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 4)));
  let rowHeight = 62;
  if (totalRows === 4) rowHeight = 48;
  else if (totalRows === 5) rowHeight = 38;
  else if (totalRows > 5) rowHeight = 34;

  const bidSecurityAmt = data.bidSecurityAmount || '5,000/-';

  function drawVehicleHeader(y) {
    doc.lineWidth(1).strokeColor('#000000');
    let x = labelX;

    const drawSpanningHeader = (colIndex, text) => {
      const w = colWidths[colIndex];
      doc.rect(x, y, w, totalHeaderH).stroke();
      doc.fontSize(7.5).font(fontBold);
      doc.text(text, x + 2, y + 6, { width: w - 4, align: 'center', lineGap: 0.5 });
      x += w;
    };

    drawSpanningHeader(0, 'OFFER\nNO');
    drawSpanningHeader(1, 'NAME & ADDRESS OF\nTHE BIDDER');
    drawSpanningHeader(2, 'DUPLICATE\nRECEIVED');
    drawSpanningHeader(3, 'CAPITAL\nCOST (CC)');
    drawSpanningHeader(4, 'RUNNING\nCOST (RC)');
    drawSpanningHeader(5, 'FUEL\nECONOMY\n(e) (km/L)');
    drawSpanningHeader(6, 'BID PRICES\nPER.(2000KM)');

    // Group 1: DETAILS OF THE VEHICLE
    const grp1W = colWidths[7] + colWidths[8] + colWidths[9];
    doc.rect(x, y, grp1W, headerR1H).stroke();
    doc.fontSize(7.5).font(fontBold);
    doc.text('DETAILS OF THE VEHICLE', x, y + 3.5, { width: grp1W, align: 'center' });

    let subX = x;
    const grp1Subs = [
      { col: 7, text: 'VEHICLE\nNO' },
      { col: 8, text: 'YEAR OF\nREGISTRA.' },
      { col: 9, text: 'VEHICLE\nTYPE' }
    ];
    grp1Subs.forEach(s => {
      const w = colWidths[s.col];
      doc.rect(subX, y + headerR1H, w, headerR2H).stroke();
      doc.fontSize(7.2).font(fontBold);
      doc.text(s.text, subX + 1, y + headerR1H + 3, { width: w - 2, align: 'center', lineGap: 0.5 });
      subX += w;
    });
    x += grp1W;

    // Group 2: VALUE OF THE BID SECURITY
    const grp2W = colWidths[10] + colWidths[11] + colWidths[12];
    doc.rect(x, y, grp2W, headerR1H).stroke();
    doc.fontSize(7.5).font(fontBold);
    doc.text(`VALUE OF THE BID SECURITY ${bidSecurityAmt}`, x, y + 3.5, { width: grp2W, align: 'center' });

    subX = x;
    const grp2Subs = [
      { col: 10, text: 'BANK /\nPIV' },
      { col: 11, text: 'BOND\nNO:' },
      { col: 12, text: 'BID BOND\nEXPIERD ON' }
    ];
    grp2Subs.forEach(s => {
      const w = colWidths[s.col];
      doc.rect(subX, y + headerR1H, w, headerR2H).stroke();
      doc.fontSize(7.2).font(fontBold);
      doc.text(s.text, subX + 1, y + headerR1H + 3, { width: w - 2, align: 'center', lineGap: 0.5 });
      subX += w;
    });
    x += grp2W;

  }

  function drawVehicleRow(y, rowIndex, rowData) {
    doc.lineWidth(1).strokeColor('#000000');
    let x = labelX;

    for (let c = 0; c < colWidths.length; c++) {
      const w = colWidths[c];
      doc.rect(x, y, w, rowHeight).stroke();

      let cellVal = '';
      if (c === 0) {
        cellVal = rowData?.offerNo || (rowData ? String(rowIndex + 1) : '');
      } else if (rowData) {
        if (Array.isArray(rowData)) {
          cellVal = rowData[c] || '';
        } else if (typeof rowData === 'object') {
          if (c === 10) {
            cellVal = resolveBidderBankPivDisplay(rowData, false);
          } else {
            const keys = [
              'offerNo', 'bidderNameAddress', 'duplicateReceived', 'capitalCost',
              'runningCost', 'fuelEconomy', 'bidPrices2000km', 'vehicleNo',
              'yearOfRegistra', 'vehicleType', 'bankPiv', 'bondNo',
              'bidBondExpierdOn'
            ];
            cellVal = rowData[keys[c]] || '';
          }
        }
      }

      if (cellVal) {
        doc.fontSize(8.5).font(fontRegular);
        doc.text(String(cellVal), x + 2, y + 4, {
          width: w - 4,
          align: c === 0 ? 'center' : (c === 1 ? 'left' : 'center')
        });
      }

      x += w;
    }
  }

  drawVehicleHeader(curY);
  curY += totalHeaderH;

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  for (let r = 0; r < totalRows; r++) {
    const bottomNeeded = 110;
    const isNearBottom = curY + rowHeight > pageHeight - marginTopBottom - (r === totalRows - 1 ? bottomNeeded : 15);

    if (isNearBottom) {
      doc.addPage();
      curY = marginTopBottom + 6;
      drawVehicleHeader(curY);
      curY += totalHeaderH;
    }

    drawVehicleRow(curY, r, bidders[r] || null);
    curY += rowHeight;
  }

  // 4. Bottom Section: BOC OFFICIALS (Left) + Receipt Block (Right)
  curY += 10;
  if (curY + 95 > pageHeight - marginTopBottom) {
    doc.addPage();
    curY = marginTopBottom + 6;
  }

  // Left: BOC OFFICIALS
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

  const nameIndent = 5.7; // ~2mm left indent
  doc.fontSize(9.5).font(fontBold);
  doc.text('NAME', bocCol2X + nameIndent, bocHeaderY, { width: bocCol2W - 10, align: 'left' });
  doc.text('DESIGNATION', bocCol3X, bocHeaderY);
  doc.text('SIGNATURE', bocCol4X, bocHeaderY);

  let officialRowY = bocHeaderY + 16;
  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Eng.(Ms) G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'AA (Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Procurement Clerk 1' }
      ];

  committee.slice(0, 5).forEach((member, idx) => {
    doc.fontSize(9.5).font(fontBold);
    const nameH = doc.heightOfString(member.name || '', { width: bocCol2W - 10 });
    const rowStep = Math.max(18, nameH + 5);
    doc.text(`${idx + 1}`, bocCol1X, officialRowY);
    doc.text(member.name || '', bocCol2X + nameIndent, officialRowY, { width: bocCol2W - 10, align: 'left' });
    doc.text(member.designation || '', bocCol3X, officialRowY, { width: bocCol3W - 4 });
    doc.font(fontRegular);
    doc.text('..........................', bocCol4X, officialRowY, { width: bocCol4W });
    officialRowY += rowStep;
  });

  // Right: Receipt block
  const receiptX = labelX + officialsW + 25;
  let rY = curY + 2;
  doc.fontSize(10).font(fontBold);
  doc.text('Received...............Originals', receiptX, rY);
  rY += 16;
  doc.text('&................ Duplicates of the Tender.', receiptX, rY);
  rY += 18;
  doc.text('Name :..............................', receiptX, rY);
  rY += 16;
  doc.text('Designation :.........................', receiptX, rY);
  rY += 16;
  doc.text('Signature :...........................', receiptX, rY);

  // 5. Unit Footer Text (bottom right, e.g. "WPSII")
  const footerText = data.footerText || 'WPSII';
  doc.fontSize(9).font(fontRegular);
  doc.text(footerText, marginLeftRight, pageHeight - marginTopBottom - 18, {
    width: contentWidth,
    align: 'right',
    lineBreak: false
  });
}

/**
 * Generates Security Services Opening Sheet PDF (A4 Landscape, matching sheet 4.jpg)
 */
function renderSecurityServicesPdf(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';

  let curY = marginTopBottom + 2;

  // 1. Heading: Centered, Bold, 13pt
  doc.fontSize(13).font(fontBold);
  doc.text('ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED', marginLeftRight, curY, {
    width: contentWidth,
    align: 'center'
  });
  curY += 20;

  // 2. Top block: colons aligned, capital labels, 10pt
  // TENDER NUMBER                : {tenderNumber}
  // DISCRIPTION OF THE TENDER    : {tenderDescription}
  // DATE & TIME OF THE OPENING   : {openingTime}   {openingDate}
  const labelX = marginLeftRight;
  const colonX = marginLeftRight + 200;
  const valueX = colonX + 16;
  const valueWidth = contentWidth - (valueX - labelX);

  const formattedTenderNo = data.tenderNumber || '';
  const openingDateStr = data.openingDateFormatted || formatDotDate(data.openingDate);

  // Line 1: TENDER NUMBER
  doc.fontSize(10).font(fontRegular);
  doc.text('TENDER NUMBER', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  doc.text(formattedTenderNo, valueX, curY, { width: valueWidth });
  curY += 15;

  // Line 2: DISCRIPTION OF THE TENDER (preserve exact spelling)
  doc.fontSize(10).font(fontRegular);
  doc.text('DISCRIPTION OF THE TENDER', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  const vhDesc = data.sheetDescription || data.tenderDescription || '';
  curY += drawCompactDescriptionPdf(doc, vhDesc, valueX, curY, valueWidth, {
    fontBold,
    baseSize: 10,
    minSize: 9,
    lineGap: 1
  }) + 1;

  // Line 3: DATE & TIME OF THE OPENING
  doc.fontSize(10).font(fontRegular);
  doc.text('DATE & TIME OF THE OPENING', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  drawOpeningDateTimePdf(doc, valueX, curY, {
    date: openingDateStr,
    time: data.openingTime,
    defaultTime: '10.00 A.M.',
    timePlaceholder: '10.00 A.M.'
  });
  curY += 16;

  // 3. 19-Column Table
  // Printable width contentWidth ~756.89 pt
  // Widths for 19 columns summing to contentWidth:
  const colWidths = [
    26,   // 0. OFFER NO
    78,   // 1. NAME & ADDRESS OF THE BIDDER
    42,   // 2. DUPLICATE RECEIVED
    74,   // 3. Description
    38,   // 4. Price Per 12 hr (with commission)(b)
    38,   // 5. Price Per 12 hr (c)
    33,   // 6. EPF (Paid to employee)(d)
    33,   // 7. ETF (Paid to employee)(e)
    33,   // 8. EPF (Paid from shift)(f)
    38,   // 9. Price Per 12 hr (Including EPF)(c-f)
    42,   // 10. Commission for 12 hrs
    38,   // 11. Total Cost excluding VAT
    35,   // 12. VAT Component
    33,   // 13. Bank / PIV
    33,   // 14. Branch
    33,   // 15. Bond No:
    40,   // 16. Bid Bond Expired On
    contentWidth - (26 + 78 + 42 + 74 + 38 + 38 + 33 + 33 + 33 + 38 + 42 + 38 + 35 + 33 + 33 + 33 + 40 + 27) // 18. Remaks (~42.9pt)
  ];

  const headerR1H = 15;
  const headerR2H = 29;
  const totalHeaderH = headerR1H + headerR2H; // 44 pt


  const rawCount = (Array.isArray(data.bidders) && data.bidders.length > 0)
      ? data.bidders.length
      : (parseInt(data.rowCount, 10) || 3);

  // Always render bidder blocks in groups of 3 (leaves unfilled blocks blank)
  const totalBlocks = Math.min(12, Math.ceil(Math.max(3, rawCount) / 3) * 3);

  const bidSecurityAmt = data.bidSecurityAmount || 'RS.70,000.00';
  const descRowA = data.descriptionRowA || 'Per Person per 12 hr. shift Without firearms';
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

  const committee = Array.isArray(data.committee) && data.committee.length > 0
      ? data.committee
      : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'AA (Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
      ];
  const committeeRows = committee.slice(0, 5);
  const secFooterReserve = Math.max(92, 36 + committeeRows.length * 18 + 12);
  const blocksPerPageSec = Math.min(3, totalBlocks);
  const availSecBody = pageHeight - marginTopBottom - (curY + totalHeaderH) - secFooterReserve - 10;
  const maxSecSubH = rowsPerBidder >= 4 ? 20 : 24;
  const rawSecSubH = availSecBody / Math.max(1, blocksPerPageSec * rowsPerBidder);
  const rowSubH = availSecBody >= 14 * blocksPerPageSec * rowsPerBidder
    ? Math.min(maxSecSubH, Math.max(14, rawSecSubH))
    : Math.min(maxSecSubH, Math.max(11, rawSecSubH));
  const blockHeight = rowSubH * rowsPerBidder;

  function drawSecurityHeader(y) {
    doc.lineWidth(1).strokeColor('#000000');
    let x = labelX;

    const drawSpanningHeader = (colIdx, text) => {
      const w = colWidths[colIdx];
      doc.rect(x, y, w, totalHeaderH).stroke();
      doc.fontSize(5.8).font(fontBold);
      doc.text(text, x + 1, y + 3, { width: w - 2, align: 'center', lineGap: 0.2 });
      x += w;
    };

    drawSpanningHeader(0, 'OFFER\nNO');
    drawSpanningHeader(1, 'NAME & ADDRESS OF\nTHE BIDDER');
    drawSpanningHeader(2, 'DUPLICATE\nRECEIVED');
    drawSpanningHeader(3, 'Description');
    drawSpanningHeader(4, 'Price Per 12 hr\nshift (with\ncommission)(b)');
    drawSpanningHeader(5, 'Price Per\n12 hr\nshift (c)');
    drawSpanningHeader(6, 'EPF\n(Paid to\nemployee)(d)');
    drawSpanningHeader(7, 'ETF\n(Paid to\nemployee)(e)');
    drawSpanningHeader(8, 'EPF\n(Paid from\nshift)(f)');
    drawSpanningHeader(9, 'Price Per 12 hr\nshift (Including\nEPF)(c-f)');
    drawSpanningHeader(10, 'Commission for\n12 hrs shift\n(per 1 day)\n(b-(c+d+e))');
    drawSpanningHeader(11, 'Total Cost\nexcluding\nVAT');
    drawSpanningHeader(12, 'VAT\nComponent');

    // Group Header: VALUE OF THE BID SECURITY RS.{amount} (cols 13, 14, 15)
    const grpW = colWidths[13] + colWidths[14] + colWidths[15];
    doc.rect(x, y, grpW, headerR1H).stroke();
    doc.fontSize(6.2).font(fontBold);
    doc.text(`VALUE OF THE BID SECURITY ${bidSecurityAmt}`, x, y + 4, { width: grpW, align: 'center' });

    let subX = x;
    const grpSubs = [
      { col: 13, text: 'Bank /\nPIV' },
      { col: 14, text: 'Bond\nNo:' },
      { col: 15, text: 'Bid Bond\nExpired On' }
    ];
    grpSubs.forEach(s => {
      const w = colWidths[s.col];
      doc.rect(subX, y + headerR1H, w, headerR2H).stroke();
      doc.fontSize(6).font(fontBold);
      doc.text(s.text, subX + 1, y + headerR1H + 4, { width: w - 2, align: 'center', lineGap: 0.2 });
      subX += w;
    });
    x += grpW;

    drawSpanningHeader(16, 'Remaks');
  }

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

  function drawBidderBlock(y, blockIndex, bidderData) {
    doc.lineWidth(1).strokeColor('#000000');
    let x = labelX;

    // Helper to draw a vertically merged cell spanning all rows in this bidder block
    const drawMergedCell = (colIdx, val, align = 'center') => {
      const w = colWidths[colIdx];
      doc.rect(x, y, w, blockHeight).stroke();
      if (val) {
        doc.fontSize(7.5).font(fontRegular);
        doc.text(String(val), x + 2, y + (blockHeight / 2) - 5, { width: w - 4, align });
      }
      x += w;
    };

    // Col 0: OFFER NO (numbered 1, 2, 3...)
    const w0 = colWidths[0];
    doc.rect(x, y, w0, blockHeight).stroke();
    doc.fontSize(7).font(fontRegular);
    if (bidderData) {
      doc.text(String(blockIndex + 1), x + 2, y + 3, {
        width: w0 - 4,
        align: 'center'
      });
    }
    x += w0;

    // Col 1: NAME & ADDRESS OF THE BIDDER
    const bidderName = bidderData?.bidderNameAddress || bidderData?.nameAndAddress || bidderData?.name || '';
    drawMergedCell(1, bidderName, 'left');

    // Col 2: DUPLICATE RECEIVED
    const dup = bidderData?.duplicateReceived || '';
    drawMergedCell(2, dup, 'center');

    // Cols 3 to 12: dynamic rows from rowTemplates (r1..r4)
    const rowStartX = x;
    const ratesTotalW = colWidths.slice(4, 13).reduce((a, b) => a + b, 0);
    const blockTotalMiddleW = colWidths[3] + ratesTotalW;

    for (let r = 0; r < rowsPerBidder; r++) {
      const rt = rowTemplates[r];
      const rowY = y + (r * rowSubH);
      let curSubX = rowStartX;

      const descText = String(rt.description || '')
          .replace(/\{days\}/gi, String(daysCount))
          .replace(/366/g, String(daysCount));

      // Col 3: Description
      doc.rect(curSubX, rowY, colWidths[3], rowSubH).stroke();
      doc.fontSize(6.2).font(fontRegular);
      doc.text(descText, curSubX + 1.5, rowY + 1.5, { width: colWidths[3] - 3, align: 'left', lineGap: 0.2 });
      curSubX += colWidths[3];

      if (rt.layout === 'merged') {
        doc.rect(curSubX, rowY, ratesTotalW, rowSubH).stroke();
        const mergedVal = resolveSecurityMergedTotal(bidderData, r);
        const formattedMerged = formatMoneyFixed2(mergedVal);
        if (formattedMerged) {
          let fontSize = 7;
          doc.font(fontRegular).fontSize(fontSize);
          while (fontSize > 5.5 && doc.widthOfString(formattedMerged) > ratesTotalW - 6) {
            fontSize -= 0.4;
            doc.fontSize(fontSize);
          }
          doc.text(formattedMerged, curSubX + 2, rowY + (rowSubH - fontSize) / 2, {
            width: ratesTotalW - 6,
            align: 'right',
            lineBreak: false
          });
        }
      } else {
        for (let c = 4; c <= 12; c++) {
          doc.rect(curSubX, rowY, colWidths[c], rowSubH).stroke();
          const colId = colIdByIndex[c];
          let rawVal = bidderData
              ? (bidderData[`row_${r}_${colId}`] ?? bidderData?.values?.[`row_${r}_${colId}`])
              : '';
          if ((rawVal === undefined || rawVal === '') && r === 0 && bidderData) {
            const legKey = legacyRow0Keys[c];
            rawVal = bidderData?.values?.[legKey] ?? bidderData?.[legKey] ?? '';
          }
          const strVal = formatMoneyFixed2(rawVal);
          if (strVal) {
            let fontSize = 6.5;
            doc.font(fontRegular).fontSize(fontSize);
            while (fontSize > 4.8 && doc.widthOfString(strVal) > colWidths[c] - 4) {
              fontSize -= 0.3;
              doc.fontSize(fontSize);
            }
            doc.text(strVal, curSubX + 1.5, rowY + (rowSubH - fontSize) / 2, {
              width: colWidths[c] - 4,
              align: 'right',
              lineBreak: false
            });
          }
          curSubX += colWidths[c];
        }
      }
    }

    x = rowStartX + blockTotalMiddleW;

    // Cols 13, 14, 15, 16: Vertically merged bid security cells
    const branchStr = isBidderPiv(bidderData) ? '' : (bidderData?.bidSecurity?.branch || bidderData?.branch || '');
    // Cols 13, 14, 15: Vertically merged bid security cells
    drawMergedCell(13, resolveBidderBankPivDisplay(bidderData, false), 'center');
    drawMergedCell(14, bidderData?.bondNo || '', 'center');
    drawMergedCell(15, bidderData?.bidBondExpiredDate || bidderData?.bidBondExpiredOn || '', 'center');

    // Col 16: Remaks
    drawMergedCell(16, bidderData?.remarks || bidderData?.remaks || '', 'left');
  }

  drawSecurityHeader(curY);
  curY += totalHeaderH;

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  for (let b = 0; b < totalBlocks; b++) {
    const isLastBlock = b === totalBlocks - 1;
    const needPageBreak = (b > 0 && b % 3 === 0) || (curY + blockHeight > pageHeight - marginTopBottom - (isLastBlock ? secFooterReserve : 10));

    if (needPageBreak) {
      doc.addPage();
      curY = marginTopBottom + 6;
      drawSecurityHeader(curY);
      curY += totalHeaderH;
    }

    drawBidderBlock(curY, b, bidders[b] || null);
    curY += blockHeight;
  }

  // 4. Bottom Section: BOC OFFICIALS (Left) + Receipt Block (Right)
  curY += 8;
  if (curY + secFooterReserve - 8 > pageHeight - marginTopBottom) {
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
  const bocCol1W = 18;
  const bocCol2X = bocCol1X + bocCol1W;
  const bocCol2W = 185;
  const bocCol3X = bocCol2X + bocCol2W + 6;
  const bocCol3W = 105;
  const bocCol4X = bocCol3X + bocCol3W + 6;
  const bocCol4W = officialsW - (bocCol4X - officialsX);

  const nameIndent = 5.7; // ~2mm left indent
  doc.fontSize(9.5).font(fontBold);
  doc.text('NAME', bocCol2X + nameIndent, bocHeaderY, { width: bocCol2W - 10, align: 'left' });
  doc.text('DESIGNATION', bocCol3X, bocHeaderY);
  doc.text('SIGNATURE', bocCol4X, bocHeaderY);

  let officialRowY = bocHeaderY + 16;

  committeeRows.forEach((member, idx) => {
    doc.fontSize(9).font(fontBold);
    const nameStr = member.name || '';
    const desigStr = member.designation || '';
    const nameH = doc.heightOfString(nameStr, { width: bocCol2W - 10 });
    const desigH = doc.heightOfString(desigStr, { width: bocCol3W - 4 });
    const rowStep = Math.max(17, nameH + 4, desigH + 4);

    doc.text(`${idx + 1}`, bocCol1X, officialRowY);
    doc.text(nameStr, bocCol2X + nameIndent, officialRowY, { width: bocCol2W - 10, align: 'left' });
    doc.text(desigStr, bocCol3X, officialRowY, { width: bocCol3W - 4 });
    doc.font(fontRegular);
    doc.text('..........................', bocCol4X, officialRowY, { width: bocCol4W });
    officialRowY += rowStep;
  });

  // Right: Receipt block
  const receiptX = labelX + officialsW + 25;
  let rY = curY + 2;
  doc.fontSize(9.5).font(fontBold);
  doc.text('Received...............Originals &............... Duplicates', receiptX, rY);
  rY += 14;
  doc.text('of the above Tender.', receiptX, rY);
  rY += 16;
  doc.text('Name        :..............................', receiptX, rY);
  rY += 16;
  doc.text('Designation :..............................', receiptX, rY);
  rY += 16;
  doc.text('Signature   :..............................', receiptX, rY);
}

/**
 * Generates Janitorial Services Opening Sheet PDF (A4 Landscape, matching sheet 5.jpg)
 *
 * Physical columns in the PDF (0-indexed), matching 5.jpg exactly:
 *  0:  Name & Address of the Bidder   (merged across all 7 rows of block)
 *  1:  Duplicate Received              (merged across all 7 rows)
 *  2:  Location label                  (one cell per location row; in total row merges to col 10)
 *  3:  Janitors                        (group "No. of employees to be employed")
 *  4:  Supervisors                     (group "No. of employees to be employed")
 *  5:  With commission                 (group "Rate per day per 1 employee")
 *  6:  Without commission              (group "Rate per day per 1 employee")
 *  7:  No of Days per month
 *  8:  Total Price per month (d)=a x c
 *  9:  Total Price for Materials (e)
 * 10:  Total Janitorial (f)=d+e
 * 11:  Total VAT Component (g)
 * 12:  Total Price per Year I=(f+g)x12   <- blank amount cell in total row
 * 13:  Bank/PIV                          (group "Value of Bid Security")
 * 14:  Bond No.                          (group "Value of Bid Security")
 * 15:  Bid Bond Expired Date             (group "Value of Bid Security")
 * 17:  REMAKS                            (merged across all 7 rows) [exact spelling]
 *
 * Total = 18 physical columns.
 * Heading: "Electricity Distribution Lanka (Private) Limied" [exact spelling kept]
 */
/**
 * Generates Janitorial Services Opening Sheet PDF (A4 Landscape, 14-column layout)
 */
function renderJanitorialServicesPdf(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';

  let curY = marginTopBottom + 2;

  // 1. Heading
  const headingText = (data.companyHeading && data.companyHeading.trim())
      ? data.companyHeading.trim()
      : 'Electricity Distribution Lanka (Private) Limited';

  doc.fontSize(13).font(fontBold);
  doc.text(headingText, marginLeftRight, curY, {
    width: contentWidth,
    align: 'center'
  });
  curY += 18;

  // 2. Top metadata block
  const labelX = marginLeftRight;
  const colonX = marginLeftRight + 200;
  const valueX = colonX + 16;
  const valueWidth = contentWidth - (valueX - labelX);

  const formattedTenderNo = data.tenderNumber || '';
  const openingDateStr = data.openingDateFormatted || formatDotDate(data.openingDate);

  doc.fontSize(10).font(fontRegular);
  doc.text('TENDER NUMBER', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  doc.text(formattedTenderNo, valueX, curY, { width: valueWidth });
  curY += 14;

  const tenderDesc = data.sheetDescription || data.tenderDescription || '';
  doc.fontSize(10).font(fontRegular);
  doc.text('DISCRIPTION OF THE TENDER', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  const descHeight = doc.heightOfString(tenderDesc, { width: valueWidth, lineGap: 1 });
  doc.text(tenderDesc, valueX, curY, { width: valueWidth, lineGap: 1 });
  curY += Math.max(descHeight, 12) + 3;

  doc.fontSize(10).font(fontRegular);
  doc.text('DATE & TIME OF THE OPENING', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  drawOpeningDateTimePdf(doc, valueX, curY, {
    date: openingDateStr,
    time: data.openingTime,
    defaultTime: '10.00A.M.',
    timePlaceholder: '10.00A.M.'
  });
  curY += 15;

  // 3. 14-Column Table Layout (tuned so header words never split mid-word or overflow)
  //  0: Bidder Name & Address (12.6%)
  //  1: Location              (14.6%)
  //  2: Duplicate Received    (5.8%)  -- wide enough for "DUPLICATE" / "RECEIVED"
  //  3: Janitors              (4.0%)
  //  4: Supervisors           (4.5%)
  //  5: Total Price / month   (7.3%)
  //  6: Materials & Equip     (7.3%)
  //  7: Janitorial Services   (7.6%)
  //  8: Total VAT Component   (7.3%)
  //  9: Total Price / Year    (7.3%)
  // 10: BANK / PIV            (4.6%)
  // 11: BOND NO:              (5.3%)
  // 12: BID BOND EXPIERED ON  (5.8%)  -- wide enough for "EXPIERED" without mid-word split
  // 13: REMARKS               (6.0% + rounding remainder)
  const pctWidths = [0.126, 0.146, 0.058, 0.04, 0.045, 0.073, 0.073, 0.076, 0.073, 0.073, 0.046, 0.053, 0.058];
  const colWidths = pctWidths.map(p => Math.round(contentWidth * p * 100) / 100);
  const fixedSum = colWidths.reduce((a, b) => a + b, 0);
  colWidths.push(Math.max(30, contentWidth - fixedSum));

  // Taller header heights (16 + 22 + 46 = 84pt) so the 8-line Janitorial Services header fits comfortably
  const headerR1H = 16;
  const headerR2H = 22;
  const headerR3H = 46;
  const totalHeaderH = headerR1H + headerR2H + headerR3H; // 84 pt

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  // Always render 2 bidder blocks per A4 landscape page (even when only 1 bidder exists)
  const totalBlocks = Math.max(2, Math.ceil(Math.max(bidders.length, 1) / 2) * 2);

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
  let rowH = 15.5;
  if (totalBlocks === 2 && numLocRows >= 6) rowH = 15;
  else if (totalBlocks > 2) rowH = 13.5;
  const totalRowH = 19;
  const blockHeight = (rowH * numLocRows) + totalRowH;

  const bidSecurityAmt = data.bidSecurityAmount || 'Rs.40,000.00';
  const totalRowLabelText = data.totalRowLabel || 'Total price for janitorial service per year including cost of materials, janitors and Supervisors (including VAT)';

  // Helper to draw vertically & horizontally centered text inside a rectangle
  const drawCenteredText = (text, boxX, boxY, boxW, boxH, opts = {}) => {
    const str = String(text ?? '').trim();
    if (!str) return;
    const padX = opts.padX ?? 2;
    const fontSize = opts.fontSize ?? 6.5;
    const font = opts.font ?? fontRegular;
    const align = opts.align ?? 'center';
    const lineGap = opts.lineGap ?? 0.2;

    doc.fontSize(fontSize).font(font);
    const textW = Math.max(4, boxW - padX * 2);
    const textH = doc.heightOfString(str, { width: textW, align, lineGap });
    const drawY = boxY + Math.max(1.5, (boxH - textH) / 2);
    doc.text(str, boxX + padX, drawY, { width: textW, align, lineGap });
  };

  const formatMoneyVal = (raw) => {
    return formatMoneyFixed2(raw);
  };

  const sumAmounts = (vals) => {
    let total = 0;
    let hasAny = false;
    vals.forEach(v => {
      if (v === undefined || v === null) return;
      const cleaned = String(v).replace(/,/g, '').trim();
      if (!cleaned) return;
      const num = Number(cleaned);
      if (!isNaN(num)) {
        total += num;
        hasAny = true;
      }
    });
    return hasAny
        ? total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : '';
  };

  const getLocationsForBidder = (bidderData) => {
    if (bidderData && Array.isArray(bidderData.locations) && bidderData.locations.length > 0) {
      return bidderData.locations.map((l, idx) => ({
        locationName: String(l.locationName ?? l.name ?? ''),
        janitors: String(l.janitors ?? ''),
        supervisors: String(l.supervisors ?? ''),
        totalPricePerMonth: String(l.totalPricePerMonth ?? ''),
        materialsPrice: String(l.materialsPrice ?? (idx === 0 ? bidderData.materialsPricePerMonth ?? '' : '')),
        janitorialPrice: String(l.janitorialPrice ?? ''),
        vatComponent: String(l.vatComponent ?? (idx === 0 ? bidderData.vatPerMonth ?? '' : '')),
        totalPerYear: String(l.totalPerYear ?? '')
      }));
    }
    return locationRows.map(l => ({
      locationName: String(l.name || ''),
      janitors: '',
      supervisors: '',
      totalPricePerMonth: '',
      materialsPrice: '',
      janitorialPrice: '',
      vatComponent: '',
      totalPerYear: ''
    }));
  };

  function drawJanitorialHeader(y) {
    doc.lineWidth(0.8).strokeColor('#000000');
    let x = labelX;

    // Cols 0 & 1 merged across all 3 header rows: NAME & ADDRESS OF THE BIDDER
    const nameW = colWidths[0] + colWidths[1];
    doc.rect(x, y, nameW, totalHeaderH).stroke();
    drawCenteredText('NAME & ADDRESS OF THE BIDDER', x, y, nameW, totalHeaderH, {
      fontSize: 7,
      font: fontBold
    });
    x += nameW;

    // Col 2 (rowSpan 3): DUPLICATE RECEIVED
    doc.rect(x, y, colWidths[2], totalHeaderH).stroke();
    drawCenteredText('DUPLICATE\nRECEIVED', x, y, colWidths[2], totalHeaderH, {
      fontSize: 6.2,
      font: fontBold,
      padX: 1.5
    });
    x += colWidths[2];

    // Cols 3..8 Row 1: blank top group header
    const midGroupW = colWidths[3] + colWidths[4] + colWidths[5] + colWidths[6] + colWidths[7] + colWidths[8];
    doc.rect(x, y, midGroupW, headerR1H).stroke();

    // Cols 3 & 4 Row 2: No. of persons wishes to be employed
    const empW = colWidths[3] + colWidths[4];
    doc.rect(x, y + headerR1H, empW, headerR2H).stroke();
    drawCenteredText('No. of persons wishes to be employed', x, y + headerR1H, empW, headerR2H, {
      fontSize: 6,
      font: fontBold,
      padX: 1.5,
      lineGap: 0.1
    });

    // Col 3 Row 3: Janitors
    doc.rect(x, y + headerR1H + headerR2H, colWidths[3], headerR3H).stroke();
    drawCenteredText('Janitors', x, y + headerR1H + headerR2H, colWidths[3], headerR3H, {
      fontSize: 6.2,
      font: fontBold,
      padX: 1
    });
    x += colWidths[3];

    // Col 4 Row 3: Supervisors
    doc.rect(x, y + headerR1H + headerR2H, colWidths[4], headerR3H).stroke();
    drawCenteredText('Supervisors', x, y + headerR1H + headerR2H, colWidths[4], headerR3H, {
      fontSize: 6.2,
      font: fontBold,
      padX: 1
    });
    x += colWidths[4];

    // Cols 5..8 Row 2+3 (rowSpan 2)
    const r2SpanH = headerR2H + headerR3H; // 68 pt
    const midHeaders = [
      { idx: 5, text: 'Total Price per month\n(Excluding VAT)' },
      { idx: 6, text: 'Total Price for Materials & Equipments per month (excluding VAT)' },
      { idx: 7, text: 'Total Price for Janitorial Services (including expenses of materials & employees) per month (Excluding VAT)' },
      { idx: 8, text: 'Total VAT\nComponent' }
    ];
    midHeaders.forEach(h => {
      const w = colWidths[h.idx];
      doc.rect(x, y + headerR1H, w, r2SpanH).stroke();
      drawCenteredText(h.text, x, y + headerR1H, w, r2SpanH, {
        fontSize: 5.9,
        font: fontBold,
        padX: 1.5,
        lineGap: 0.15
      });
      x += w;
    });

    // Col 9 (rowSpan 3): Total Price per Year With VAT (Rs.)
    doc.rect(x, y, colWidths[9], totalHeaderH).stroke();
    drawCenteredText('Total Price per Year\nWith VAT (Rs.)', x, y, colWidths[9], totalHeaderH, {
      fontSize: 6.3,
      font: fontBold,
      padX: 1.5
    });
    x += colWidths[9];

    // Cols 10..12 Row 1: Value of Bid Security
    const secW = colWidths[10] + colWidths[11] + colWidths[12];
    doc.rect(x, y, secW, headerR1H).stroke();
    drawCenteredText(`Value of Bid Security ${bidSecurityAmt}`, x, y, secW, headerR1H, {
      fontSize: 6.3,
      font: fontBold,
      padX: 1.5
    });

    const secSubs = [
      { idx: 10, text: 'BANK / PIV' },
      { idx: 11, text: 'BOND NO:' },
      { idx: 12, text: 'BID BOND\nEXPIERED ON' }
    ];
    secSubs.forEach(s => {
      const w = colWidths[s.idx];
      doc.rect(x, y + headerR1H, w, r2SpanH).stroke();
      drawCenteredText(s.text, x, y + headerR1H, w, r2SpanH, {
        fontSize: 6,
        font: fontBold,
        padX: 1.5
      });
      x += w;
    });

    // Col 13 (rowSpan 3): REMARKS
    doc.rect(x, y, colWidths[13], totalHeaderH).stroke();
    drawCenteredText('REMARKS', x, y, colWidths[13], totalHeaderH, {
      fontSize: 6.3,
      font: fontBold,
      padX: 1.5
    });
  }

  function drawJanitorialBidderBlock(y, bidderData) {
    doc.lineWidth(0.8).strokeColor('#000000');
    const bLocs = getLocationsForBidder(bidderData);
    const locAreaH = numLocRows * rowH;

    let x = labelX;

    // Col 0: NAME & ADDRESS OF THE BIDDER (vertically centered across full bidder block)
    const bidderName = bidderData?.nameAndAddress || bidderData?.bidderNameAddress || bidderData?.name || '';
    doc.rect(x, y, colWidths[0], blockHeight).stroke();
    drawCenteredText(bidderName, x, y, colWidths[0], blockHeight, {
      fontSize: 6.8,
      font: fontRegular,
      padX: 2.5,
      align: 'center'
    });
    x += colWidths[0];

    const locColX = x;

    // Col 2: DUPLICATE RECEIVED (spans only the location rows)
    const dupX = locColX + colWidths[1];
    doc.rect(dupX, y, colWidths[2], locAreaH).stroke();
    const dupVal = bidderData?.duplicateReceived || bidderData?.duplicate || '';
    drawCenteredText(dupVal, dupX, y, colWidths[2], locAreaH, {
      fontSize: 6.8,
      font: fontRegular
    });

    // Location rows (cols 1 and 3..9 per row)
    for (let r = 0; r < numLocRows; r++) {
      const bLoc = bLocs[r] || {};
      const rowY = y + (r * rowH);

      // Col 1: Location Name (vertically centered)
      doc.rect(locColX, rowY, colWidths[1], rowH).stroke();
      drawCenteredText(bLoc.locationName, locColX, rowY, colWidths[1], rowH, {
        fontSize: 6.1,
        font: fontRegular,
        padX: 2.5,
        align: 'center'
      });

      // Cols 3..9
      let cellX = dupX + colWidths[2];
      const rowCells = [
        { idx: 3, val: bLoc.janitors || '' },
        { idx: 4, val: bLoc.supervisors || '' },
        { idx: 5, val: formatMoneyVal(bLoc.totalPricePerMonth) },
        { idx: 6, val: formatMoneyVal(bLoc.materialsPrice) },
        { idx: 7, val: formatMoneyVal(bLoc.janitorialPrice) },
        { idx: 8, val: formatMoneyVal(bLoc.vatComponent) },
        { idx: 9, val: formatMoneyVal(bLoc.totalPerYear) }
      ];

      rowCells.forEach(c => {
        const w = colWidths[c.idx];
        doc.rect(cellX, rowY, w, rowH).stroke();
        drawCenteredText(c.val, cellX, rowY, w, rowH, {
          fontSize: 6.4,
          font: fontRegular,
          padX: 1.5,
          align: c.idx >= 5 ? 'right' : 'center'
        });
        cellX += w;
      });
    }

    // Total Row (spans Cols 1..8 for label, Col 9 for summed Total Price per Year)
    const totalRowY = y + locAreaH;
    const labelSpanW = colWidths.slice(1, 9).reduce((a, b) => a + b, 0);
    doc.rect(locColX, totalRowY, labelSpanW, totalRowH).stroke();
    drawCenteredText(totalRowLabelText, locColX, totalRowY, labelSpanW, totalRowH, {
      fontSize: 6.2,
      font: fontRegular,
      padX: 3,
      align: 'center'
    });

    const col9X = locColX + labelSpanW;
    doc.rect(col9X, totalRowY, colWidths[9], totalRowH).stroke();
    const yearTotalStr = bidderData ? sumAmounts(bLocs.map(l => l.totalPerYear)) : '';
    drawCenteredText(yearTotalStr, col9X, totalRowY, colWidths[9], totalRowH, {
      fontSize: 6.8,
      font: fontBold,
      padX: 2,
      align: 'right'
    });

    // Trailing Bid Security & Remarks columns (Cols 10..13, each spans full blockHeight)
    let trailX = col9X + colWidths[9];
    const trailingCols = [
      { idx: 10, val: resolveBidderBankPivDisplay(bidderData, true) },
      { idx: 11, val: bidderData?.bondNo || '' },
      { idx: 12, val: bidderData?.bidBondExpiredDate || bidderData?.bidBondExpiredOn || '' },
      { idx: 13, val: bidderData?.remarks || bidderData?.remaks || '' }
    ];

    trailingCols.forEach(tc => {
      const w = colWidths[tc.idx];
      doc.rect(trailX, y, w, blockHeight).stroke();
      drawCenteredText(tc.val, trailX, y, w, blockHeight, {
        fontSize: 6.6,
        font: fontRegular,
        padX: 2,
        align: 'center'
      });
      trailX += w;
    });
  }

  drawJanitorialHeader(curY);
  curY += totalHeaderH;

  for (let b = 0; b < totalBlocks; b++) {
    const isLastBlock = b === totalBlocks - 1;
    const bottomNeeded = isLastBlock ? 95 : 15;
    const isNearBottom = curY + blockHeight > pageHeight - marginTopBottom - bottomNeeded;

    if (isNearBottom) {
      doc.addPage();
      curY = marginTopBottom + 6;
      drawJanitorialHeader(curY);
      curY += totalHeaderH;
    }

    drawJanitorialBidderBlock(curY, bidders[b] || null);
    curY += blockHeight;
  }

  // 4. Bottom Section: BOC OFFICIALS (Left) + Receipt Block (Right)
  curY += 10;
  if (curY + 85 > pageHeight - marginTopBottom) {
    doc.addPage();
    curY = marginTopBottom + 6;
  }

  const officialsX = labelX;
  const officialsW = contentWidth * 0.61; // widened so long official names stay on 1 line

  doc.fontSize(10.5).font(fontBold);
  doc.text('BOC OFFICIALS', officialsX, curY);
  const bocW = doc.widthOfString('BOC OFFICIALS');
  doc.moveTo(officialsX, curY + 12.5).lineTo(officialsX + bocW, curY + 12.5).lineWidth(0.75).stroke('#000000');

  const bocHeaderY = curY + 17;
  const bocCol1X = officialsX;
  const bocCol1W = 18;
  const bocCol2X = bocCol1X + bocCol1W;
  const bocCol2W = 215; // wide enough for "Eng. K.A.N.Jayantha CE (Homagama)" without wrapping
  const bocCol3X = bocCol2X + bocCol2W + 6;
  const bocCol3W = 115;
  const bocCol4X = bocCol3X + bocCol3W + 6;
  const bocCol4W = Math.max(85, officialsW - (bocCol4X - officialsX));

  const nameIndent = 5.7; // ~2mm left indent
  doc.fontSize(9.5).font(fontBold);
  doc.text('NAME', bocCol2X + nameIndent, bocHeaderY, { width: bocCol2W - 10, align: 'left' });
  doc.text('Designation', bocCol3X, bocHeaderY, { width: bocCol3W, align: 'center' });
  doc.text('SIGNATURE', bocCol4X, bocHeaderY, { width: bocCol4W, align: 'center' });

  let officialRowY = bocHeaderY + 15;
  const committee = Array.isArray(data.committee) && data.committee.length > 0
      ? data.committee
      : [
        { name: 'Ms. (Eng.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'AA (Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Cl.I' }
      ];

  committee.slice(0, 5).forEach((member, idx) => {
    const memberName = member.name || '';
    const memberDesig = member.designation || '';

    doc.fontSize(9).font(fontBold);
    const nameH = doc.heightOfString(memberName, { width: bocCol2W - 10 });
    const desigH = doc.heightOfString(memberDesig, { width: bocCol3W });
    const lineH = Math.max(nameH, desigH, 11);

    doc.text(`${idx + 1}`, bocCol1X, officialRowY);
    doc.text(memberName, bocCol2X + nameIndent, officialRowY, { width: bocCol2W - 10, align: 'left' });
    doc.text(memberDesig, bocCol3X, officialRowY, { width: bocCol3W, align: 'center' });
    doc.font(fontRegular);
    doc.text('..........................', bocCol4X, officialRowY, { width: bocCol4W, align: 'center' });

    // Dynamic row spacing prevents multi-line names from ever colliding with the next row
    officialRowY += lineH + 5;
  });

  const receiptX = labelX + officialsW + 18;
  let rY = curY + 2;
  doc.fontSize(9.5).font(fontBold);
  doc.text('Received...............Originals &...............', receiptX, rY);
  rY += 13;
  doc.text('Duplicates of the above Tender.', receiptX, rY);
  rY += 15;
  doc.text('Name        :..............................', receiptX, rY);
  rY += 15;
  doc.text('Designation :..............................', receiptX, rY);
  rY += 15;
  doc.text('Signature   :..............................', receiptX, rY);
}

/**
 * Generates Materials Supply Opening Sheet PDF (A4 Landscape, matching sheet 6.jpg)
 */
function renderCircuitBreakersPdf(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';

  let curY = marginTopBottom;

  const headingText = (data.companyHeading && data.companyHeading.trim())
    ? data.companyHeading.trim().toUpperCase()
    : 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED';

  doc.fontSize(11.5).font(fontBold);
  doc.text(headingText, marginLeftRight, curY, {
    width: contentWidth,
    align: 'center'
  });
  curY += 16;

  const labelX = marginLeftRight;
  const valueX = labelX + 165;
  const valueWidth = contentWidth - 165;

  const formattedTenderNo = formatTenderNumberForSheet(data.tenderNumber);
  const openingDateStr = data.openingDateFormatted || formatDotDate(data.openingDate);
  const timeStr = (data.openingTime || '10.00am').trim();
  const dateTimeVal = openingDateStr ? `${timeStr}          ${openingDateStr}` : timeStr;
  const tenderDesc = (data.sheetDescription || data.tenderDescription || '').trim();

  doc.fontSize(9.5).font(fontRegular);
  doc.text('Tender No', labelX, curY, { width: 160 });
  doc.text(formattedTenderNo, valueX, curY, { width: valueWidth });
  curY += 13;

  doc.fontSize(9.5).font(fontRegular);
  doc.text('Description of the Tender', labelX, curY, { width: 160 });
  curY += drawCompactDescriptionPdf(doc, tenderDesc, valueX, curY, valueWidth, {
    fontBold: fontRegular,
    baseSize: 9.5,
    minSize: 8.5,
    lineGap: 1
  }) + 1;

  doc.fontSize(9.5).font(fontRegular);
  doc.text('Date & Time of the Opening', labelX, curY, { width: 160 });
  doc.text(dateTimeVal, valueX, curY, { width: valueWidth });
  curY += 15;

  const CB_COL_DXA = [580, 2350, 2050, 720, 1120, 1150, 1180, 1550, 920, 720, 960, 650, 1188];
  const colWidths = CB_COL_DXA.map((w) => (w / 15138) * contentWidth);

  const headerR1H = 16;
  const headerR2H = 44;
  const totalHeaderH = headerR1H + headerR2H;

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const requestedRows = parseInt(data.rowCount, 10) || 4;
  const totalBlocks = Math.max(4, Math.min(12, Math.max(bidders.length, requestedRows)));

  const rawItems = Array.isArray(data.items) && data.items.length > 0
    ? data.items
    : [{ description: 'Moulded Case Circuit Breakers (MCCB) 1600A - 4 Pole (Without Enclosure) with Cable Extension', qty: '10', unit: 'Nos' }];

  const itemsList = rawItems.map((it) => ({
    description: it.description || '',
    qtyFormatted: `${it.qty ?? ''}`.trim()
  }));

  const itemsPerBlock = Math.max(1, itemsList.length);
  const matCommittee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Ms.(Eng.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Ass.(Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro.Clerk 1' }
      ];
  const matCommitteeRows = matCommittee.slice(0, 5);
  const matFooterReserve = Math.max(88, 36 + matCommitteeRows.length * 16 + 14);
  const blocksOnPage1 = Math.min(4, totalBlocks);
  const itemRowH = computeDynamicPdfRowHeight({
    pageHeight,
    marginTopBottom,
    curY: curY + totalHeaderH,
    footerHeight: matFooterReserve,
    rowCount: blocksOnPage1 * itemsPerBlock,
    minRowH: 26,
    maxRowH: 72,
    gapPt: 8
  });
  const blockHeight = itemRowH * itemsPerBlock;

  const bidSecurityAmt = data.bidSecurityAmount || '5,000/-';
  const deliveryPlace = (data.deliveryPlace || 'a) WPS II stores at Kolonnawa').trim();

  function drawCbHeader(y) {
    doc.lineWidth(0.75).strokeColor('#000000');
    let x = labelX;

    const drawSpanningHeader = (colIdx, text) => {
      const w = colWidths[colIdx];
      doc.rect(x, y, w, totalHeaderH).stroke();
      doc.fontSize(6.5).font(fontBold);
      const tH = doc.heightOfString(text, { width: w - 4, lineGap: 0.5 });
      const tY = y + Math.max(2, (totalHeaderH - tH) / 2);
      doc.text(text, x + 2, tY, { width: w - 4, align: 'center', lineGap: 0.5 });
      x += w;
    };

    drawSpanningHeader(0, 'Offer\nNo');
    drawSpanningHeader(1, "Bidder's Name & Address");
    drawSpanningHeader(2, 'Item Description');
    drawSpanningHeader(3, 'Total\nQuantity\n(Nos)');
    drawSpanningHeader(4, 'Part / Model\nNo of the\noffered item as\nstated in the\ncatalogue');
    drawSpanningHeader(5, 'Unit Ex-\nFactory Price\n(in Bid\nCurrency),\nExcluding\nVAT');
    drawSpanningHeader(6, 'Total Ex-\nFactory Price\nin Bid\nCurrency, (in\nLKR)\nExcluding\nVAT');
    drawSpanningHeader(7, `Transport Charges to the\nplaces of delivery stated in\nthe Bid Data Sheet , (in\nLKR)\n${deliveryPlace}`);

    const grpW = colWidths[8] + colWidths[9] + colWidths[10];
    doc.rect(x, y, grpW, headerR1H).stroke();
    doc.fontSize(6.5).font(fontBold);
    doc.text(`Value of the Bid Security ${bidSecurityAmt}`, x + 2, y + 4, { width: grpW - 4, align: 'center' });

    const subHeaders = ['Bank/PIV', 'Bond No', 'Bid Bond\nExpired on'];
    let subX = x;
    subHeaders.forEach((sh, idx) => {
      const w = colWidths[8 + idx];
      doc.rect(subX, y + headerR1H, w, headerR2H).stroke();
      const tH = doc.heightOfString(sh, { width: w - 4, lineGap: 0.5 });
      const tY = y + headerR1H + Math.max(2, (headerR2H - tH) / 2);
      doc.text(sh, subX + 2, tY, { width: w - 4, align: 'center', lineGap: 0.5 });
      subX += w;
    });
    x += grpW;

    drawSpanningHeader(12, 'Remarks');
  }

  function drawCbBidderBlock(y, blockIndex, bData) {
    doc.lineWidth(0.75).strokeColor('#000000');
    let x = labelX;

    const hasBidder = Boolean(
      bData && (
        (bData.nameAndAddress || bData.name || '').trim() ||
        (bData.bondNo || '').trim() ||
        (bData.remarks || '').trim() ||
        (Array.isArray(bData.items) && bData.items.length > 0)
      )
    );

    const drawMergedCell = (colIdx, val, align = 'center') => {
      const w = colWidths[colIdx];
      doc.rect(x, y, w, blockHeight).stroke();
      if (val !== undefined && val !== null && String(val) !== '') {
        doc.fontSize(7.5).font(fontRegular);
        const textStr = String(val);
        const tH = doc.heightOfString(textStr, { width: w - 6, lineGap: 0.5 });
        const tY = y + Math.max(2, (blockHeight - tH) / 2);
        doc.text(textStr, x + 3, tY, { width: w - 6, align, lineGap: 0.5 });
      }
      x += w;
    };

    drawMergedCell(0, hasBidder ? `${blockIndex + 1}` : '', 'center');
    drawMergedCell(1, bData?.nameAndAddress || bData?.name || '', 'left');

    const bodyXStart = x;
    for (let r = 0; r < itemsPerBlock; r++) {
      const it = itemsList[r];
      const itemOffer = Array.isArray(bData?.items) ? bData.items[r] : null;
      const rowY = y + (r * itemRowH);
      let subX = bodyXStart;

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

      const drawItemCell = (colIdx, val, align) => {
        const w = colWidths[colIdx];
        doc.rect(subX, rowY, w, itemRowH).stroke();
        if (val !== undefined && val !== null && String(val) !== '') {
          doc.fontSize(7.5).font(fontRegular);
          const textStr = String(val);
          const tH = doc.heightOfString(textStr, { width: w - 6, lineGap: 0.5 });
          const tY = rowY + Math.max(2, (itemRowH - tH) / 2);
          doc.text(textStr, subX + 3, tY, { width: w - 6, align, lineGap: 0.5 });
        }
        subX += w;
      };

      drawItemCell(2, hasBidder ? (it.description || '') : '', 'left');
      drawItemCell(3, hasBidder ? (it.qtyFormatted || '') : '', 'center');
      drawItemCell(4, pickVal('partModelNo', 'partNo', 'modelNo', 'catalogueModelNo', 'col_4'), 'center');
      drawItemCell(5, pickVal('unitExFactoryPrice', 'unitPriceWithoutVat', 'unitPriceExclVat', 'unitPrice', 'col_5'), 'right');
      drawItemCell(6, pickVal('totalExFactoryPrice', 'totalExFactoryPriceLkr', 'totalPriceWithoutVat', 'totalPriceExclVat', 'totalWithoutVat', 'totalPrice', 'col_6'), 'right');
      drawItemCell(7, pickVal('transportCharges', 'transportChargesLkr', 'transportCost', 'deliveryCharges', 'col_7'), 'right');
    }

    x = bodyXStart + colWidths[2] + colWidths[3] + colWidths[4] + colWidths[5] + colWidths[6] + colWidths[7];

    drawMergedCell(8, hasBidder ? resolveBidderBankPivDisplay(bData, false) : '', 'center');
    drawMergedCell(9, bData?.bondNo || '', 'center');
    drawMergedCell(10, bData?.bidBondExpiredDate || bData?.bidBondExpiredOn || bData?.bidBondExpieredOn || '', 'center');
    drawMergedCell(12, bData?.remarks || bData?.remaks || '', 'left');
  }

  drawCbHeader(curY);
  curY += totalHeaderH;

  for (let b = 0; b < totalBlocks; b++) {
    const isLastBlock = b === totalBlocks - 1;
    const bottomNeeded = isLastBlock ? matFooterReserve : 12;
    const isNearBottom = curY + blockHeight > pageHeight - marginTopBottom - bottomNeeded;

    if (isNearBottom) {
      doc.addPage();
      curY = marginTopBottom + 6;
      drawCbHeader(curY);
      curY += totalHeaderH;
    }

    drawCbBidderBlock(curY, b, bidders[b] || null);
    curY += blockHeight;
  }

  curY += 8;
  if (curY + matFooterReserve - 8 > pageHeight - marginTopBottom) {
    doc.addPage();
    curY = marginTopBottom + 6;
  }

  const officialsX = labelX;
  const officialsW = contentWidth * 0.58;

  doc.fontSize(10).font(fontBold);
  doc.text('BOC OFFICIALS', officialsX, curY);
  const bocW = doc.widthOfString('BOC OFFICIALS');
  doc.moveTo(officialsX, curY + 12).lineTo(officialsX + bocW, curY + 12).lineWidth(0.75).stroke('#000000');

  const bocHeaderY = curY + 16;
  const bocCol1X = officialsX;
  const bocCol1W = 20;
  const bocCol2X = bocCol1X + bocCol1W;
  const bocCol2W = 160;
  const bocCol3X = bocCol2X + bocCol2W + 5;
  const bocCol3W = 120;
  const bocCol4X = bocCol3X + bocCol3W + 5;
  const bocCol4W = officialsW - (bocCol4X - officialsX);
  const nameIndent = 5.7;

  doc.fontSize(9).font(fontBold);
  doc.text('NAME', bocCol2X + nameIndent, bocHeaderY, { width: bocCol2W - 10, align: 'left' });
  doc.text('DESIGNATION', bocCol3X, bocHeaderY);
  doc.text('SIGNATURE', bocCol4X, bocHeaderY);

  let officialRowY = bocHeaderY + 14;

  matCommitteeRows.forEach((member, idx) => {
    doc.fontSize(9).font(fontBold);
    const nameH = doc.heightOfString(member.name || '', { width: bocCol2W - 10 });
    const rowStep = Math.max(15, nameH + 3);
    doc.text(`${idx + 1}`, bocCol1X, officialRowY);
    doc.text(member.name || '', bocCol2X + nameIndent, officialRowY, { width: bocCol2W - 10, align: 'left' });
    doc.text(member.designation || '', bocCol3X, officialRowY, { width: bocCol3W - 4 });
    doc.font(fontRegular);
    doc.text('..........................', bocCol4X, officialRowY, { width: bocCol4W });
    officialRowY += rowStep;
  });

  const receiptX = labelX + officialsW + 25;
  let rY = curY + 2;
  doc.fontSize(9).font(fontBold);
  doc.text('Received ................originals & duplicates of the above tender.', receiptX, rY);
  rY += 14;
  doc.text('Name        :..............................', receiptX, rY);
  rY += 14;
  doc.text('Designation :..............................', receiptX, rY);
  rY += 14;
  doc.text('Signature   :..............................', receiptX, rY);

  const footerText = data.footerText || 'WPSII';
  if (footerText) {
    doc.fontSize(9.5).font(fontBold);
    doc.text(footerText, marginLeftRight, pageHeight - marginTopBottom - 12, {
      width: contentWidth,
      align: 'right',
      lineBreak: false
    });
  }
}

function renderMaterialsSupplyPdf(doc, data, metrics) {
  if (data.sheetType === 'circuit_breakers') {
    return renderCircuitBreakersPdf(doc, data, metrics);
  }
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
  const openingDateStr = data.openingDateFormatted || formatDotDate(data.openingDate);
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
  curY += drawCompactDescriptionPdf(doc, tenderDesc, valueX, curY, valueWidth, {
    fontBold,
    baseSize: 10,
    minSize: 9,
    lineGap: 1
  }) + 1;

  doc.fontSize(10).font(fontRegular);
  doc.text('DATE & TIME OF THE OPENING', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  drawOpeningDateTimePdf(doc, valueX, curY, {
    date: openingDateStr,
    time: data.openingTime,
    defaultTime: data.sheetType === 'circuit_breakers' ? '10.00am' : '10.00A.M.',
    timePlaceholder: data.sheetType === 'circuit_breakers' ? '10.00am' : '10.00A.M.'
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

  const isCb = data.sheetType === 'circuit_breakers';
  const defaultBlocks = isCb ? 4 : 2;
  const totalBlocks = Math.max(1, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || defaultBlocks)));
  const rawItems = Array.isArray(data.items) && data.items.length > 0
    ? data.items
    : [
        { description: 'Wearable Medium Voltage Detectors', qty: '15', unit: 'Nos' }
      ];

  const itemsList = rawItems.map(it => ({
    description: it.description || '',
    qtyFormatted: `${it.qty || ''} ${it.unit || 'Nos'}`.trim()
  }));

  const itemsPerBlock = Math.max(1, itemsList.length);
  const matCommittee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'AA (Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
      ];
  const matCommitteeRows = matCommittee.slice(0, 5);
  const matFooterReserve = Math.max(96, 40 + matCommitteeRows.length * 18 + 16);
  const blocksPerPageMat = isCb ? 4 : 3;
  const blocksOnPage1 = Math.min(blocksPerPageMat, totalBlocks);
  const itemRowH = computeDynamicPdfRowHeight({
    pageHeight,
    marginTopBottom,
    curY: curY + totalHeaderH,
    footerHeight: matFooterReserve,
    rowCount: blocksOnPage1 * itemsPerBlock,
    minRowH: 26,
    maxRowH: 72,
    gapPt: 10
  });
  const blockHeight = itemRowH * itemsPerBlock;

  const bidSecurityAmt = data.bidSecurityAmount || '20,000/-';

  function drawMaterialsHeader(y) {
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

  function drawMaterialsBidderBlock(y, blockIndex, bidderData) {
    doc.lineWidth(1).strokeColor('#000000');
    let x = labelX;

    const drawMergedBlockCell = (colIdx, val, align = 'center') => {
      const w = colWidths[colIdx];
      doc.rect(x, y, w, blockHeight).stroke();
      if (val) {
        doc.fontSize(8.5).font(fontRegular);
        doc.text(String(val), x + 2, y + (blockHeight / 2) - 5, { width: w - 4, align });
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

      for (let c = 4; c <= 7; c++) {
        doc.rect(subX, rowY, colWidths[c], itemRowH).stroke();
        subX += colWidths[c];
      }
    }

    x = bodyXStart + colWidths[2] + colWidths[3] + colWidths[4] + colWidths[5] + colWidths[6] + colWidths[7];

    const matBranch = isBidderPiv(bidderData) ? '' : (bidderData?.bidSecurity?.branch || bidderData?.branch || '');
    drawMergedBlockCell(8, resolveBidderBankPivDisplay(bidderData, false), 'center');
    drawMergedBlockCell(9, matBranch, 'center');
    drawMergedBlockCell(10, bidderData?.bondNo || '', 'center');
    drawMergedBlockCell(11, bidderData?.bidBondExpiredDate || bidderData?.bidBondExpiredOn || bidderData?.bidBondExpieredOn || '', 'center');
    drawMergedBlockCell(12, bidderData?.remarks || bidderData?.remaks || '', 'left');
  }

  drawMaterialsHeader(curY);
  curY += totalHeaderH;

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  for (let b = 0; b < totalBlocks; b++) {
    const isLastBlock = b === totalBlocks - 1;
    const bottomNeeded = isLastBlock ? matFooterReserve : 12;
    const isNearBottom = curY + blockHeight > pageHeight - marginTopBottom - bottomNeeded;

    if (isNearBottom) {
      doc.addPage();
      curY = marginTopBottom + 6;
      drawMaterialsHeader(curY);
      curY += totalHeaderH;
    }

    drawMaterialsBidderBlock(curY, b, bidders[b] || null);
    curY += blockHeight;
  }

  curY += 8;
  if (curY + matFooterReserve - 8 > pageHeight - marginTopBottom) {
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

  matCommitteeRows.forEach((member, idx) => {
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

/**
 * Generates Lot-wise Bids (Unserviceable Items) Opening Sheet PDF (A4 Landscape)
 * 11 columns, multi-lot bidder blocks with merged offer, bidder, duplicate, pages, remarks.
 * Bid prices (Lot No, Excl VAT, Incl VAT) and Bid Security (BANK/PIV, BOND NO:, BID BOND EXPIERED ON)
 * are separate per lot row.
 */
function renderLotWiseBidsPdf(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';

  const headingText = data.companyHeading || 'Electricity Distribution Lanka (Private) Limited';
  const labelX = marginLeftRight;
  const colonX = marginLeftRight + 225;
  const valueX = colonX + 16;
  const valueWidth = contentWidth - (valueX - labelX);

  let curY = marginTopBottom + 4;

  // 1. Centered Company Heading
  doc.fontSize(12).font(fontBold);
  doc.text(headingText, marginLeftRight, curY, {
    width: contentWidth,
    align: 'center'
  });
  curY += 19;

  // 2. Top Block: Aligned colons, exact spelling "DISCRIPTION"
  const formattedTenderNo = formatTenderNumberForSheet(data.tenderNumber);
  const openingDateStr = data.openingDateFormatted || formatDotDate(data.openingDate);
  const displayDescription = (data.sheetDescription || data.tenderDescription || '').trim();

  const topFields = [
    { label: 'TENDER NUMBER', val: formattedTenderNo, isBold: false },
    { label: 'DISCRIPTION OF THE TENDER', val: displayDescription, isBold: true }
  ];

  doc.fontSize(10);
  topFields.forEach(field => {
    doc.font(fontBold).text(field.label, labelX, curY);
    doc.text(':', colonX, curY);
    doc.font(field.isBold ? fontBold : fontRegular).text(field.val, valueX, curY, { width: valueWidth });
    curY += 13.5;
  });
  doc.font(fontBold).text('DATE & TIME OF THE OPENING', labelX, curY);
  doc.text(':', colonX, curY);
  doc.font(fontRegular);
  drawOpeningDateTimePdf(doc, valueX, curY, {
    date: openingDateStr,
    time: data.openingTime,
    defaultTime: '10.00A.M',
    timePlaceholder: '10.00A.M'
  });
  curY += 13.5;

  curY += 6;

  // 3. Table Layout
  // 11 logical columns (0-10); NO OF PAGES removed (check the extra 0.08 col below to confirm labels):
  // 0: OFFER NO (5.0%)
  // 1: NAME & ADDRESS OF THE BIDDER (23.0%)
  // 2: DUPLICATE RECEIVED (6.5%)
  // Group BID PRICES:
  // 3: Lot No. (3.5%)
  // 4: Price (Excluding VAT) (10.0%)
  // 5: Price (Including VAT) (10.0%)
  // Group VALUE OF THE BID SECURITY {bidSecurityAmount}:
  // 6: BANK / PIV (6.5%)
  // 7: BOND NO: (8.5%)
  // 8: (verify label for this 8.0% col in the header code below)
  // 9: BID BOND EXPIERED ON (8.0%) [exact spelling]
  // 10: REMAKS (11.0%) [exact spelling]
  const pctWidths = [0.05, 0.23, 0.065, 0.035, 0.10, 0.10, 0.065, 0.085, 0.08, 0.08, 0.11];
  const colWidths = pctWidths.map(p => Math.floor(contentWidth * p));
  let allocated = colWidths.reduce((a, b) => a + b, 0);
  colWidths[1] += (contentWidth - allocated); // assign rounding diff to bidder name

  const perPage = 4;
  const bidderCount = Array.isArray(data.bidders) ? data.bidders.length : 0;
  const totalBlocks = Math.ceil(Math.max(bidderCount, 1) / perPage) * perPage; // 4, 8, 12
  const lotsPerBlock = Math.max(1, Math.min(20, parseInt(data.lotCount, 10) || 6));

  const headerH1 = 15;
  const headerH2 = 22;
  const totalHeaderH = headerH1 + headerH2;

  const maxY = pageHeight - marginTopBottom;
  const committeeCount = Math.min(5, data.committee?.length || 3);
  const footerH = 44 + committeeCount * 15.5; // officials + WPSII

  const availH = maxY - curY - totalHeaderH - footerH - 8;
  const lotRowH = Math.max(10, Math.min(18, availH / (perPage * lotsPerBlock)));
  const blockHeight = lotRowH * lotsPerBlock;

  function drawLotWiseHeader(y) {
    doc.lineWidth(0.5).strokeColor('#000000');
    let x = labelX;

    // Col 0: OFFER NO (spans 2 rows)
    doc.rect(x, y, colWidths[0], totalHeaderH).stroke();
    doc.fontSize(7.5).font(fontBold);
    doc.text('OFFER NO', x + 2, y + 13, { width: colWidths[0] - 4, align: 'center' });
    x += colWidths[0];

    // Col 1: NAME & ADDRESS OF THE BIDDER (spans 2 rows)
    doc.rect(x, y, colWidths[1], totalHeaderH).stroke();
    doc.text('NAME & ADDRESS OF THE BIDDER', x + 2, y + 13, { width: colWidths[1] - 4, align: 'center' });
    x += colWidths[1];

    // Col 2: DUPLICATE RECEIVED (spans 2 rows)
    doc.rect(x, y, colWidths[2], totalHeaderH).stroke();
    doc.text('DUPLICATE\nRECEIVED', x + 2, y + 9, { width: colWidths[2] - 4, align: 'center' });
    x += colWidths[2];

    // Group 1: BID PRICES (spans cols 3, 4, 5)
    const bidPricesGroupW = colWidths[3] + colWidths[4] + colWidths[5];
    doc.rect(x, y, bidPricesGroupW, headerH1).stroke();
    doc.text('BID PRICES', x + 2, y + 4, { width: bidPricesGroupW - 4, align: 'center' });

    // Sub-col 3: Lot No.
    doc.rect(x, y + headerH1, colWidths[3], headerH2).stroke();
    doc.fontSize(7).text('Lot\nNo.', x + 1, y + headerH1 + 3, { width: colWidths[3] - 2, align: 'center' });
    x += colWidths[3];

    // Sub-col 4: Price (Excluding VAT)
    doc.rect(x, y + headerH1, colWidths[4], headerH2).stroke();
    doc.text('Price\n(Excluding VAT)', x + 2, y + headerH1 + 3, { width: colWidths[4] - 4, align: 'center' });
    x += colWidths[4];

    // Sub-col 5: Price (Including VAT)
    doc.rect(x, y + headerH1, colWidths[5], headerH2).stroke();
    doc.text('Price\n(Including VAT)', x + 2, y + headerH1 + 3, { width: colWidths[5] - 4, align: 'center' });
    x += colWidths[5];

    // Group 2: VALUE OF THE BID SECURITY {bidSecurityAmount} (spans cols 6, 7, 8, 9)
    const secGroupW = colWidths[6] + colWidths[7] + colWidths[8] + colWidths[9];
    const secLabel = data.bidSecurityAmount && data.bidSecurityAmount.trim()
      ? `VALUE OF THE BID SECURITY ${data.bidSecurityAmount.trim()}`
      : 'VALUE OF THE BID SECURITY';
    doc.rect(x, y, secGroupW, headerH1).stroke();
    doc.fontSize(7.5).text(secLabel, x + 2, y + 4, { width: secGroupW - 4, align: 'center' });

    // Sub-col 6: BANK / PIV
    doc.rect(x, y + headerH1, colWidths[6], headerH2).stroke();
    doc.fontSize(7).text('BANK / PIV', x + 2, y + headerH1 + 7, { width: colWidths[6] - 4, align: 'center' });
    x += colWidths[6];

    // Sub-col 7: Branch
    doc.rect(x, y + headerH1, colWidths[7], headerH2).stroke();
    doc.text('Branch', x + 2, y + headerH1 + 7, { width: colWidths[7] - 4, align: 'center' });
    x += colWidths[7];

    // Sub-col 8: BOND NO:
    doc.rect(x, y + headerH1, colWidths[8], headerH2).stroke();
    doc.text('BOND NO:', x + 2, y + headerH1 + 7, { width: colWidths[8] - 4, align: 'center' });
    x += colWidths[8];

    // Sub-col 9: BID BOND EXPIRED ON
    doc.rect(x, y + headerH1, colWidths[9], headerH2).stroke();
    doc.text('BID BOND\nEXPIRED ON', x + 2, y + headerH1 + 3, { width: colWidths[9] - 4, align: 'center' });
    x += colWidths[9];



    // Col 11: REMAKS (spans 2 rows, exact spelling)
    doc.rect(x, y, colWidths[10], totalHeaderH).stroke();
    doc.text('REMAKS', x + 2, y + 13, { width: colWidths[10] - 4, align: 'center' });
  }

  function drawLotWiseBidderBlock(blockY, blockIdx, bidderData) {
    doc.lineWidth(0.5).strokeColor('#000000');
    let x = labelX;

    const offerNoStr = bidderData ? String(bidderData.offerNo || blockIdx + 1) : '';
    const bidderNameStr = bidderData?.nameAndAddress || bidderData?.bidderNameAddress || bidderData?.name || '';
    const dupStr = bidderData?.duplicateReceived !== undefined && bidderData?.duplicateReceived !== null
      ? (bidderData.duplicateReceived === true || bidderData.duplicateReceived === 'Yes' || bidderData.duplicateReceived === 'Y' ? 'Yes' : (bidderData.duplicateReceived === false || bidderData.duplicateReceived === 'No' || bidderData.duplicateReceived === 'N' ? 'No' : String(bidderData.duplicateReceived)))
      : '';
    const remarksStr = bidderData?.remarks || bidderData?.remaks || '';

    // Col 0: OFFER NO (vertically merged across lots)
    doc.rect(x, blockY, colWidths[0], blockHeight).stroke();
    doc.fontSize(8.5).font(fontBold);
    doc.text(offerNoStr, x + 2, blockY + (blockHeight / 2) - 5, { width: colWidths[0] - 4, align: 'center' });
    x += colWidths[0];

    // Col 1: NAME & ADDRESS (vertically merged)
    doc.rect(x, blockY, colWidths[1], blockHeight).stroke();
    if (bidderNameStr) {
      doc.fontSize(8).font(fontRegular);
      doc.text(bidderNameStr, x + 3, blockY + 3, { width: colWidths[1] - 6, align: 'left' });
    }
    x += colWidths[1];

    // Col 2: DUPLICATE RECEIVED (vertically merged)
    doc.rect(x, blockY, colWidths[2], blockHeight).stroke();
    if (dupStr) {
      doc.fontSize(8).font(fontRegular);
      doc.text(dupStr, x + 2, blockY + (blockHeight / 2) - 5, { width: colWidths[2] - 4, align: 'center' });
    }
    x += colWidths[2];

    const middleColsXStart = x;
    const middleColsTotalW = colWidths[3] + colWidths[4] + colWidths[5] + colWidths[6] + colWidths[7] + colWidths[8] + colWidths[9];

    // Draw lot rows for middle columns (cols 3..9)
    const bLots = require('./lotWiseCalc').getBidderLots(bidderData, lotsPerBlock);
    for (let l = 0; l < lotsPerBlock; l++) {
      const lot = bLots[l] || { lotNo: l + 1 };
      const rowY = blockY + (l * lotRowH);
      let subX = middleColsXStart;

      // Col 3: Lot No. (1..N)
      doc.rect(subX, rowY, colWidths[3], lotRowH).stroke();
      doc.fontSize(7.5).font(fontBold);
      doc.text(String(lot.lotNo || l + 1), subX + 1, rowY + (lotRowH / 2) - 4, { width: colWidths[3] - 2, align: 'center' });
      subX += colWidths[3];

      // Cols 4-9: Per-lot values
      const lotVals = [
        lot.priceExclVat || '',
        lot.priceInclVat || '',
        formatBondTypeDisplay(lot.bondType, lot.bank),
        lot.bondType === 'piv' ? '' : (lot.branch || ''),
        lot.bondNo || '',
        lot.bidBondExpiredOn || ''
      ];
      for (let c = 4; c <= 9; c++) {
        doc.rect(subX, rowY, colWidths[c], lotRowH).stroke();
        const v = lotVals[c - 4];
        if (v) {
          doc.fontSize(7).font(fontRegular);
          doc.text(String(v), subX + 1, rowY + (lotRowH / 2) - 4, { width: colWidths[c] - 2, align: 'center' });
        }
        subX += colWidths[c];
      }
    }

    x = middleColsXStart + middleColsTotalW;

    // Col 11: REMAKS (vertically merged across lots)
    doc.rect(x, blockY, colWidths[10], blockHeight).stroke();
    if (remarksStr) {
      doc.fontSize(8).font(fontRegular);
      doc.text(remarksStr, x + 3, blockY + 3, { width: colWidths[10] - 6, align: 'left' });
    }
  }

  drawLotWiseHeader(curY);
  curY += totalHeaderH;

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  for (let b = 0; b < totalBlocks; b++) {
    const reserve = b === totalBlocks - 1 ? footerH + 8 : 0;
    const newPage = b > 0 && (b % perPage === 0 || curY + blockHeight > maxY - reserve);

    if (newPage) {
      doc.addPage();
      curY = marginTopBottom + 6;
      doc.fontSize(9).font(fontBold).fillColor('#000000');
      doc.text(`TENDER NUMBER: ${formattedTenderNo}  (Continuation)`, labelX, curY);
      curY += 16;
      drawLotWiseHeader(curY);
      curY += totalHeaderH;
    }

    drawLotWiseBidderBlock(curY, b, bidders[b] || null);
    curY += blockHeight;
  }

  curY += 8;
  if (curY + footerH > maxY) {
    doc.addPage();
    curY = marginTopBottom + 6;
  }
  const officialsX = labelX;
  const officialsW = contentWidth * 0.58;

  doc.fontSize(10.5).font(fontBold);
  doc.text('BOC OFFICIALS', officialsX, curY);
  const bocW = doc.widthOfString('BOC OFFICIALS');
  doc.moveTo(officialsX, curY + 12).lineTo(officialsX + bocW, curY + 12).lineWidth(0.75).stroke('#000000');

  const bocHeaderY = curY + 16;
  const bocCol1X = officialsX;
  const bocCol1W = 20;
  const bocCol2X = bocCol1X + bocCol1W;
  const bocCol2W = 160;
  const bocCol3X = bocCol2X + bocCol2W + 5;
  const bocCol3W = 120;
  const bocCol4X = bocCol3X + bocCol3W + 5;
  const bocCol4W = officialsW - (bocCol4X - officialsX);

  const nameIndent = 5.7; // ~2mm left indent
  doc.fontSize(9).font(fontBold);
  doc.text('NAME', bocCol2X + nameIndent, bocHeaderY, { width: bocCol2W - 10, align: 'left' });
  doc.text('DESIGNATION', bocCol3X, bocHeaderY);
  doc.text('SIGNATURE', bocCol4X, bocHeaderY);

  let officialRowY = bocHeaderY + 14;
  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
      ];

  committee.slice(0, 5).forEach((member, idx) => {
    doc.fontSize(9).font(fontBold);
    const nameH = doc.heightOfString(member.name || '', { width: bocCol2W - 10 });
    const rowStep = Math.max(15.5, nameH + 4);
    doc.text(`${idx + 1}`, bocCol1X, officialRowY);
    doc.text(member.name || '', bocCol2X + nameIndent, officialRowY, { width: bocCol2W - 10, align: 'left' });
    doc.text(member.designation || '', bocCol3X, officialRowY, { width: bocCol3W - 4 });
    doc.font(fontRegular);
    doc.text('..........................', bocCol4X, officialRowY, { width: bocCol4W });
    officialRowY += rowStep;
  });

  // Right: Receipt block
  const receiptX = labelX + officialsW + 25;
  let rY = curY + 2;
  doc.fontSize(9).font(fontBold);
  doc.text('Received ................originals & duplicates of the above tender.', receiptX, rY);
  rY += 15;
  doc.text('Name        :..............................', receiptX, rY);
  rY += 15;
  doc.text('Designation :..............................', receiptX, rY);
  rY += 15;
  doc.text('Signature   :..............................', receiptX, rY);

  // Bottom right: Unit footer text ("WPSII")
  const footerText = data.footerText || 'WPSII';
  if (footerText) {
    doc.fontSize(9.5).font(fontBold);
    doc.text(footerText, marginLeftRight, pageHeight - marginTopBottom - 14, {
      width: contentWidth,
      align: 'right'
    });
  }
}

const { calcCivilBoqTotals, paginateCivilBoqSlices } = require('./civilBoqCalc');

function formatCivilDotDate(dateVal) {
  if (!dateVal) return '';
  if (typeof dateVal === 'string') {
    const m = dateVal.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}.${m[2]}.${m[3]}`;
  }
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return '';
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}.${mo}.${day}`;
}

function getCivilBidderHeaderText(bidder) {
  if (!bidder) return '';
  const combined = String(bidder.nameAndAddress || '').trim();
  if (combined) return combined;
  return [bidder.name, bidder.address].filter(Boolean).join('\n').trim();
}

function resolveCivilCellValue(bidder, item, totals) {
  if (!bidder || !item) return '';
  const id = String(item.id || '');
  const rowType = String(item.rowType || '');
  const desc = String(item.description || '').toLowerCase();

  const explicit = bidder?.amounts?.[id] ?? bidder?.values?.[id];
  if (explicit !== undefined && explicit !== null && String(explicit).trim() !== '') {
    return String(explicit);
  }

  if (!totals?.hasAnyAmount) return '';

  if (rowType === 'sub_total_1' || id === 'sub_total_1' || id === 'sub_total_01' || id === 'c1_st1' || id === 'c2_st1' || desc.startsWith('sub total 01') || desc.startsWith('sub total . 01')) {
    return totals.subTotal01;
  }
  if (rowType === 'discount' || id === 'discount' || id === 'c1_disc' || id === 'c2_disc' || desc.includes('discount')) {
    return totals.discountAmount;
  }
  if (rowType === 'sub_total_2' || id === 'sub_total_2' || id === 'sub_total_02' || id === 'c1_st2' || id === 'c2_st2' || desc.startsWith('sub total 02') || desc.includes('sub total') && desc.endsWith('2')) {
    return totals.subTotal02;
  }
  if (rowType === 'provisional' || rowType === 'provisional_sum' || id === 'provisional_sum' || id === 'c1_prov' || id === 'c2_cont' || desc.includes('provisional sum') || desc.includes('contingencies')) {
    return totals.provisionalSum;
  }
  if (rowType === 'sub_total_3' || id === 'sub_total_3' || id === 'sub_total_03' || id === 'c1_st3' || id === 'c2_st3' || desc.startsWith('sub total 03') || desc.includes('sub total') && desc.endsWith('3')) {
    return totals.subTotal03;
  }
  if (rowType === 'total_excl_vat' || id === 'total_excl_vat' || id === 'c1_tot_ex' || desc.includes('excluding value added tax')) {
    return totals.totalInclNbtExclVat;
  }
  if (rowType === 'vat' || id === 'vat' || id === 'c1_vat' || id === 'c2_vat' || desc.startsWith('add: value added tax') || desc === 'add vat') {
    return totals.vatAmount;
  }
  if (rowType === 'total_incl_vat' || id === 'total_incl_vat' || id === 'c1_tot_in' || id === 'c2_tot' || desc.includes('including value added tax') || desc.includes('total bid amount with vat')) {
    return totals.totalInclVat;
  }
  if (rowType === 'in_words' || id === 'in_words' || id === 'c1_words' || desc.includes('in words')) {
    return totals.inWords;
  }

  return '';
}

function formatCivilItemDescription(item, vatPct, formOfBidPageNo) {
  let desc = String(item.description || '');
  const rowType = String(item.rowType || '');
  const id = String(item.id || '');

  if (formOfBidPageNo && (rowType === 'total_excl_vat' || id === 'total_excl_vat' || id === 'c1_tot_ex' || desc.includes('Page No'))) {
    desc = desc.replace(/Page No\.{2,}/i, `Page No. ${formOfBidPageNo}`);
  }
  if (rowType === 'vat' || id === 'vat' || id === 'c1_vat' || desc.toLowerCase().includes('value added tax (vat)')) {
    desc = desc.replace(/\(VAT\)\s*\.{2,}\s*%/i, `(VAT) ${vatPct}%`);
  }
  return desc;
}

function renderCivilBoqPdf(doc, data, metrics) {
  const { pageHeight, marginLeftRight, marginTopBottom, contentWidth } = metrics;
  const openingConfig = require('../config/openingSheetConfig');
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';

  const sheetType = data.sheetType === 'civil_boq_named' ? 'civil_boq_named' : 'civil_boq_numbered';
  const isNumbered = sheetType === 'civil_boq_numbered';
  const tplConfig = openingConfig.TEMPLATES[sheetType];

  const perPage = Math.max(1, Math.min(8, parseInt(data.civilBiddersPerPage, 10) || tplConfig.defaultBiddersPerPage || (isNumbered ? 6 : 4)));
  const firstBidderNo = Math.max(1, parseInt(data.civilFirstBidderNo, 10) || 1);
  const remarksTall = (data.civilRemarksHeight || tplConfig.defaultRemarksHeight) === 'tall';
  const showBidBond = data.civilShowBidBond !== false;
  const showDuplicate = data.civilShowDuplicate !== false;
  const showRemarks = data.civilShowRemarks !== false;
  const showDiscount = data.civilShowDiscount !== false;
  const showProvisional = data.civilShowProvisional !== false;
  const showVat = data.civilShowVat !== false;
  const vatPct = data.civilVatPct !== undefined && data.civilVatPct !== '' ? Number(data.civilVatPct) : 18;
  const formOfBidPageNo = String(data.civilFormOfBidPageNo || '').trim();

  const rawBillItems = Array.isArray(data.civilBillItems) && data.civilBillItems.length > 0
      ? data.civilBillItems
      : (tplConfig.defaultBillItems || []);

  const billItems = rawBillItems.filter((item) => {
    if (!item) return false;
    const rt = String(item.rowType || '');
    const id = String(item.id || '');
    const d = String(item.description || '').toLowerCase();
    if (!showDiscount && (rt === 'discount' || rt === 'sub_total_2' || id === 'discount' || id === 'sub_total_2' || id === 'sub_total_02' || id === 'c1_disc' || id === 'c1_st2' || id === 'c2_disc' || id === 'c2_st2' || d.includes('discount') || d.startsWith('sub total 02'))) {
      return false;
    }
    if (!showProvisional && (rt === 'provisional' || rt === 'provisional_sum' || rt === 'sub_total_3' || id === 'provisional_sum' || id === 'sub_total_3' || id === 'sub_total_03' || id === 'c1_prov' || id === 'c1_st3' || id === 'c2_cont' || id === 'c2_st3' || d.includes('provisional sum') || d.includes('contingencies') || d.startsWith('sub total 03'))) {
      return false;
    }
    if (!showVat && (rt === 'vat' || rt === 'total_incl_vat' || id === 'vat' || id === 'total_incl_vat' || id === 'c1_vat' || id === 'c1_tot_in' || id === 'c2_vat' || id === 'c2_tot' || d.startsWith('add: value added tax') || d.includes('including value added tax'))) {
      return false;
    }
    return true;
  });

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const totalPages = Math.max(1, Math.ceil(bidders.length / perPage));

  const tenderDesc = openingConfig.buildSheetDescription(data.sheetDescription || data.tenderDescription || '');
  const tenderNo = String(data.tenderNumber || '').trim();
  const dateStr = formatCivilDotDate(data.openingDate);
  const civilDateTimeVal = formatOpeningDateTime({
    date: dateStr,
    time: data.openingTime,
    defaultTime: tplConfig.defaultOpeningTime || '10.00am',
    separator: isNumbered ? '     ' : ' at ',
    datePlaceholder: '..........',
    timePlaceholder: tplConfig.defaultOpeningTime || '10.00am'
  });
  const dateTimeLine = `Tender Opening Date & Time : ${civilDateTimeVal}`;

  const committee = Array.isArray(data.committee) && data.committee.length > 0
      ? data.committee
      : [
        { name: 'Eng (Ms) G.C. Chandrasekara', designation: 'EE (EM)', order: 1 },
        { name: 'Mrs. K.A.D.S. Gayani', designation: 'AA (Exp.)', order: 2 },
        { name: 'Mrs. T.A.T.E. Premathilaka', designation: 'Pro.Clerk 1', order: 3 }
      ];

  const billColW = Math.round(contentWidth * 0.075);
  const descColW = Math.round(contentWidth * 0.25);
  const leftTotalW = billColW + descColW;
  const bidderAreaW = contentWidth - leftTotalW;
  const bidderColW = bidderAreaW / perPage;

  const verticalSlices = paginateCivilBoqSlices(billItems, {
    showBidBond,
    showDuplicate,
    showRemarks,
    remarksTall,
    maxUnitsWithFooter: 27,
    maxUnitsCont: 35
  });

  for (let p = 0; p < totalPages; p += 1) {
    const pageBidders = Array.from({ length: perPage }).map((_, i) => {
      const globalIdx = p * perPage + i;
      const bidder = bidders[globalIdx] || null;
      return {
        globalIdx,
        bidder,
        totals: calcCivilBoqTotals(bidder, rawBillItems, { vatPct })
      };
    });

    for (let vIdx = 0; vIdx < verticalSlices.length; vIdx += 1) {
      const slice = verticalSlices[vIdx];
      const sliceItems = [...slice.bills, ...slice.summaries];

      if (p > 0 || vIdx > 0) {
        doc.addPage({
          size: 'A4',
          layout: 'landscape',
          margins: { top: marginTopBottom, bottom: marginTopBottom, left: marginLeftRight, right: marginLeftRight }
        });
      }

      let curY = marginTopBottom;

      // Header block
      doc.font(fontBold).fontSize(9.5).fillColor('#000000');
      doc.text(tenderDesc, marginLeftRight, curY, { width: contentWidth, align: 'center' });
      curY = doc.y + 3;
      doc.fontSize(9).text(`Tender No : ${tenderNo}`, marginLeftRight, curY, { width: contentWidth, align: 'center' });
      curY = doc.y + 4;
      doc.fontSize(8.5).text(dateTimeLine, marginLeftRight, curY, { width: contentWidth, align: 'left' });
      curY = doc.y + 4;

      // Calculate row heights (shrink down to min 12pt before flowing onto next page)
      const committeeBlockH = slice.includeCommittee ? (26 + committee.length * 14) : 0;
      const availTableH = (pageHeight - marginTopBottom) - curY - committeeBlockH - 8;
      const headerH = 44;
      const baseRowH = Math.max(12, Math.min(18, (availTableH - headerH) / Math.max(1, slice.bodyUnits)));

      doc.lineWidth(0.5).strokeColor('#000000');

      // Header row (repeated on every continuation page)
      doc.rect(marginLeftRight, curY, billColW, headerH).stroke();
      doc.rect(marginLeftRight + billColW, curY, descColW, headerH).stroke();
      doc.font(fontBold).fontSize(7.5);
      doc.text(isNumbered ? 'Bill No.' : 'Bill No', marginLeftRight + 2, curY + headerH / 2 - 4, { width: billColW - 4, align: 'center' });
      doc.text('Description', marginLeftRight + billColW + 2, curY + headerH / 2 - 4, { width: descColW - 4, align: 'center' });

      pageBidders.forEach(({ globalIdx, bidder }, i) => {
        const bx = marginLeftRight + leftTotalW + i * bidderColW;
        doc.rect(bx, curY, bidderColW, headerH).stroke();
        const hdrLabel = isNumbered
            ? `Bidder No. ${String(firstBidderNo + globalIdx).padStart(2, '0')}`
            : "Bidder's Name & Address";
        doc.font(fontBold).fontSize(7.5).text(hdrLabel, bx + 3, curY + 3, {
          width: bidderColW - 6,
          align: isNumbered ? 'left' : 'center'
        });
        const nameAddr = getCivilBidderHeaderText(bidder);
        if (nameAddr) {
          doc.font(fontRegular).fontSize(7).text(nameAddr, bx + 3, curY + 13, {
            width: bidderColW - 6,
            height: headerH - 15
          });
        }
      });

      curY += headerH;

      // Bill items & calculated summary rows for this vertical slice
      sliceItems.forEach((item) => {
        const descText = formatCivilItemDescription(item, vatPct, formOfBidPageNo);
        const isWordsRow = item.rowType === 'in_words' || item.id === 'in_words' || item.id === 'c1_words' || descText.toLowerCase().includes('in words');
        const charsPerLine = item.spansLeft ? 64 : 42;
        const wrapLines = Math.max(1, Math.ceil(descText.length / charsPerLine));
        const rowH = (item.tall || isWordsRow)
          ? baseRowH * 1.7
          : (wrapLines > 1 ? baseRowH * (1 + (wrapLines - 1) * 0.55) : baseRowH);
        const font = item.bold ? fontBold : fontRegular;

        if (item.spansLeft) {
          doc.rect(marginLeftRight, curY, leftTotalW, rowH).stroke();
          doc.font(font).fontSize(7.2);
          const th = doc.heightOfString(descText, { width: leftTotalW - 6 });
          const ty = curY + Math.max(2, (rowH - th) / 2);
          if (item.underlinePrefix && descText.startsWith(item.underlinePrefix)) {
            const rest = descText.slice(item.underlinePrefix.length);
            doc.text(item.underlinePrefix, marginLeftRight + 3, ty, { continued: true, underline: true });
            doc.text(rest, { underline: false, width: leftTotalW - 6 });
          } else {
            doc.text(descText, marginLeftRight + 3, ty, { width: leftTotalW - 6 });
          }
        } else {
          doc.rect(marginLeftRight, curY, billColW, rowH).stroke();
          doc.rect(marginLeftRight + billColW, curY, descColW, rowH).stroke();
          doc.font(fontRegular).fontSize(7.2).text(item.billNo || '', marginLeftRight + 3, curY + Math.max(2, (rowH - 8) / 2), { width: billColW - 6 });
          doc.font(font).fontSize(7.2);
          const th = doc.heightOfString(descText, { width: descColW - 6 });
          doc.text(descText, marginLeftRight + billColW + 3, curY + Math.max(2, (rowH - th) / 2), { width: descColW - 6 });
        }

        pageBidders.forEach(({ bidder, totals }, i) => {
          const bx = marginLeftRight + leftTotalW + i * bidderColW;
          doc.rect(bx, curY, bidderColW, rowH).stroke();
          const val = resolveCivilCellValue(bidder, item, totals);
          if (val) {
            const cellFontSize = isWordsRow ? 5.8 : 7.2;
            const cellFont = item.bold ? fontBold : fontRegular;
            doc.font(cellFont).fontSize(cellFontSize);
            const valH = doc.heightOfString(String(val), { width: bidderColW - 4, align: 'center', lineGap: 0.2 });
            const valY = curY + Math.max(1.5, (rowH - valH) / 2);
            doc.text(String(val), bx + 2, valY, {
              width: bidderColW - 4,
              align: 'center',
              lineGap: 0.2
            });
          }
        });

        curY += rowH;
      });

      if (slice.includeTail) {
        // Bid Bond 3-row block (kept together on final slice)
        if (showBidBond) {
          const bondH = baseRowH * 3;
          doc.rect(marginLeftRight, curY, billColW, bondH).stroke();
          doc.font(fontRegular).fontSize(7.2).text('Bid Bond', marginLeftRight + 3, curY + 3, { width: billColW - 6 });

          const bondRows = [
            { label: 'Bank/PIV', getVal: (b) => b?.bidBondBank || b?.bankPiv || b?.values?.bidBondBank || '' },
            { label: 'Bond No.', getVal: (b) => b?.bidBondNo || b?.bondNo || b?.values?.bidBondNo || '' },
            { label: 'Expire On', getVal: (b) => b?.bidBondExpiry || b?.bidBondExpiredDate || b?.bidBondExpiredOn || b?.values?.bidBondExpiry || '' }
          ];
          bondRows.forEach((bm) => {
            doc.rect(marginLeftRight + billColW, curY, descColW, baseRowH).stroke();
            doc.font(fontRegular).fontSize(7.2).text(bm.label, marginLeftRight + billColW + 3, curY + baseRowH - 9, { width: descColW - 6 });
            pageBidders.forEach(({ bidder }, i) => {
              const bx = marginLeftRight + leftTotalW + i * bidderColW;
              doc.rect(bx, curY, bidderColW, baseRowH).stroke();
              const val = bm.label === 'Bank/PIV'
                ? (resolveBidderBankPivDisplay(bidder) || bm.getVal(bidder))
                : bm.getVal(bidder);
              if (val) {
                doc.font(fontRegular).fontSize(7.2).text(String(val), bx + 2, curY + Math.max(2, (baseRowH - 8) / 2), { width: bidderColW - 4, align: 'center' });
              }
            });
            curY += baseRowH;
          });
        }

        // Duplicate row
        if (showDuplicate) {
          doc.rect(marginLeftRight, curY, leftTotalW, baseRowH).stroke();
          doc.font(fontRegular).fontSize(7.2).text('Duplicate', marginLeftRight + 3, curY + baseRowH - 9, { width: leftTotalW - 6 });
          pageBidders.forEach(({ bidder }, i) => {
            const bx = marginLeftRight + leftTotalW + i * bidderColW;
            doc.rect(bx, curY, bidderColW, baseRowH).stroke();
            const val = bidder?.duplicate || bidder?.duplicateReceived || bidder?.values?.duplicate || '';
            if (val) {
              doc.font(fontRegular).fontSize(7.2).text(String(val), bx + 2, curY + Math.max(2, (baseRowH - 8) / 2), { width: bidderColW - 4, align: 'center' });
            }
          });
          curY += baseRowH;
        }

        // Remarks row
        if (showRemarks) {
          const remH = remarksTall ? baseRowH * 2.4 : baseRowH;
          doc.rect(marginLeftRight, curY, leftTotalW, remH).stroke();
          doc.font(fontRegular).fontSize(7.2).text('Remarks', marginLeftRight + 3, curY + remH - 9, { width: leftTotalW - 6 });
          pageBidders.forEach(({ bidder }, i) => {
            const bx = marginLeftRight + leftTotalW + i * bidderColW;
            doc.rect(bx, curY, bidderColW, remH).stroke();
            const val = bidder?.remarks || bidder?.remaks || bidder?.values?.remarks || '';
            if (val) {
              doc.font(fontRegular).fontSize(7.2).text(String(val), bx + 2, curY + 3, { width: bidderColW - 4, align: 'center' });
            }
          });
          curY += remH;
        }
      }

      // BOC Committee block on final slice
      if (slice.includeCommittee) {
        curY += 10;
        doc.font(fontBold).fontSize(7.5).text('BOC Committee', marginLeftRight, curY);
        curY += 11;
        doc.text('Name', marginLeftRight, curY);
        doc.text('Designation', marginLeftRight + 160, curY);
        doc.text('Signature', marginLeftRight + 290, curY);
        curY += 11;

        doc.font(fontRegular).fontSize(7.5);
        committee.forEach((m) => {
          doc.text(m.name || '', marginLeftRight, curY, { width: 155 });
          doc.text(m.designation || '', marginLeftRight + 160, curY, { width: 125 });
          doc.text('........................................', marginLeftRight + 290, curY);
          curY += 12;
        });
      }
    }
  }
}

/**
 * Generates Poles Supply Opening Sheet PDF (A4 Landscape, matching sheet 8.jpg)
 */
function renderPolesSupplyPdf(doc, data, metrics) {
  const { marginLeftRight, marginTopBottom, contentWidth, pageHeight } = metrics;
  const fontRegular = 'Times-Roman';
  const fontBold = 'Times-Bold';

  let curY = marginTopBottom + 2;

  // 1. Heading: Centered, Bold, 13pt
  const headingText = (data.companyHeading && data.companyHeading.trim())
    ? data.companyHeading.trim()
    : 'Electricity Distribution Lanka (Private) Limited';

  doc.fontSize(13).font(fontBold);
  doc.text(headingText, marginLeftRight, curY, {
    width: contentWidth,
    align: 'center'
  });
  curY += 18;

  // 2. Top block: colons aligned, capital labels, 10pt
  const labelX = marginLeftRight;
  const colonX = marginLeftRight + 200;
  const valueX = colonX + 16;
  const valueWidth = contentWidth - (valueX - labelX);

  const formattedTenderNo = data.tenderNumber || '';
  const openingDateStr = data.openingDateFormatted || formatDotDate(data.openingDate);
  const openingTimeStr = data.openingTime || '10.00am';
  const tenderDesc = data.sheetDescription || data.tenderDescription || '';

  // Line 1: TENDER NUMBER
  doc.fontSize(10).font(fontRegular);
  doc.text('TENDER NUMBER', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  doc.text(formattedTenderNo, valueX, curY, { width: valueWidth });
  curY += 14;

  // Line 2: DISCRIPTION OF THE TENDER (keep exact spelling DISCRIPTION)
  doc.fontSize(10).font(fontRegular);
  doc.text('DISCRIPTION OF THE TENDER', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  curY += drawCompactDescriptionPdf(doc, tenderDesc, valueX, curY, valueWidth, {
    fontBold,
    baseSize: 10,
    minSize: 9,
    lineGap: 1
  }) + 1;

  // Line 3: DATE & TIME OF THE OPENING "dd.mm.yyyy at 10.00am"
  doc.fontSize(10).font(fontRegular);
  doc.text('DATE & TIME OF THE OPENING', labelX, curY, { width: colonX - labelX - 5 });
  doc.text(':', colonX, curY);
  doc.font(fontBold);
  const dateTimeStr = formatOpeningDateTime({
    date: openingDateStr,
    time: data.openingTime,
    defaultTime: '10.00am',
    separator: ' at ',
    timePlaceholder: '10.00am'
  });
  doc.text(dateTimeStr, valueX, curY);
  curY += 16;

  // 3. 11-Column Poles Supply Table (Unit Price in words, Branch & No of Pages removed)
  // Total printable width ~756.89 pt on A4 landscape
  // Col 0: Offer No (4.5%)
  // Col 1: NAME & ADDRESS OF THE BIDDER (24.5%)
  // Col 2: Duplicate (5.0%)
  // Col 3: Unit Price in Figures (10.0%)
  // Col 4: Total Amount Without VAT (10.0%)
  // Col 5: Total VAT Component (9.5%)
  // Col 6: Total Amount with VAT (10.0%)
  // Col 7: Bank/PIV (5.5%)
  // Col 8: Bond No. (5.5%)
  // Col 9: Bid Bond Expired on (6.0%)
  // Col 10: Remarks (9.5%)
  const colPcts = [0.045, 0.245, 0.05, 0.10, 0.10, 0.095, 0.10, 0.055, 0.055, 0.06, 0.095];
  const colWidths = colPcts.map(p => Math.round(contentWidth * p));
  let wSum = colWidths.reduce((a, b) => a + b, 0);
  colWidths[10] += (contentWidth - wSum); // adjust rounding on last column (Remarks)

  const colX = [];
  let currX = labelX;
  for (let c = 0; c < colWidths.length; c++) {
    colX.push(currX);
    currX += colWidths[c];
  }

  const headerH1 = 20;
  const headerH2 = 22;
  const totalHeaderH = headerH1 + headerH2;

  const bidSecurityAmt = data.bidSecurityAmount || 'Rs.815,000.00';

  const drawPolesHeader = (topY) => {
    doc.lineWidth(0.5).strokeColor('#000000');

    // Spanned cols (0..6, 10, 11) across totalHeaderH
    const drawSpannedCol = (colIdx, text) => {
      doc.rect(colX[colIdx], topY, colWidths[colIdx], totalHeaderH).stroke();
      doc.fontSize(7).font(fontBold);
      doc.text(text, colX[colIdx] + 2, topY + 4, {
        width: colWidths[colIdx] - 4,
        align: 'center'
      });
    };

    drawSpannedCol(0, 'Offer No');
    drawSpannedCol(1, 'NAME & ADDRESS OF THE BIDDER');
    drawSpannedCol(2, 'Duplicate');
    drawSpannedCol(3, 'Unit Price per Pole in Figures Rs. (with transport, loading & unloading cost)');
    drawSpannedCol(4, 'Total Amount Without VAT Rs. (with transport, loading & unloading cost)');
    drawSpannedCol(5, 'Total VAT Component Rs.');
    drawSpannedCol(6, 'Total Amount with VAT Rs. (with transport, loading & unloading cost)');

    // Group header: Value of the Bid Security {bidSecurityAmount} (cols 7..9)
    const grpX = colX[7];
    const grpW = colWidths[7] + colWidths[8] + colWidths[9];
    doc.rect(grpX, topY, grpW, headerH1).stroke();
    doc.fontSize(7).font(fontBold);
    doc.text(`Value of the Bid Security ${bidSecurityAmt}`, grpX + 2, topY + 4, {
      width: grpW - 4,
      align: 'center'
    });

    // Sub-columns for Bid Security (Row 2)
    const subCols = [
      { colIdx: 7, label: 'Bank/PIV' },
      { colIdx: 8, label: 'Bond No.' },
      { colIdx: 9, label: 'Bid Bond Expired on' }
    ];
    subCols.forEach(sc => {
      doc.rect(colX[sc.colIdx], topY + headerH1, colWidths[sc.colIdx], headerH2).stroke();
      doc.fontSize(7).font(fontBold);
      doc.text(sc.label, colX[sc.colIdx] + 1, topY + headerH1 + 4, {
        width: colWidths[sc.colIdx] - 2,
        align: 'center'
      });
    });

    drawSpannedCol(10, 'Remarks');
  };

  drawPolesHeader(curY);
  curY += totalHeaderH;

  // Body rows (one row per bidder, default 4, tall row ~48-52pt for hand writing)
  const totalRows = Math.max(4, Math.min(12, (Array.isArray(data.bidders) && data.bidders.length > 0) ? data.bidders.length : (parseInt(data.rowCount, 10) || 4)));
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];

  let rowHeight = 52;
  if (totalRows <= 4) rowHeight = 54;
  else if (totalRows === 5) rowHeight = 44;
  else rowHeight = 32;

  for (let r = 0; r < totalRows; r++) {
    const bData = bidders[r] || null;
    const y = curY;

    // Draw all 12 cells
    for (let c = 0; c < colWidths.length; c++) {
      doc.rect(colX[c], y, colWidths[c], rowHeight).stroke();
    }

    // Col 0: Offer No (pre-numbered 1, 2, 3...)
    doc.fontSize(8.5).font(fontBold);
    doc.text(String(r + 1), colX[0], y + (rowHeight / 2) - 5, {
      width: colWidths[0],
      align: 'center'
    });

    // Col 1: Name & Address
    if (bData && (bData.nameAndAddress || bData.name)) {
      doc.fontSize(8).font(fontRegular);
      doc.text(bData.nameAndAddress || bData.name || '', colX[1] + 3, y + 4, {
        width: colWidths[1] - 6
      });
    }

    // Col 2: Duplicate
    if (bData && (bData.duplicate || bData.duplicateReceived)) {
      doc.fontSize(8).font(fontRegular);
      doc.text(bData.duplicate || bData.duplicateReceived || '', colX[2], y + (rowHeight / 2) - 5, {
        width: colWidths[2],
        align: 'center'
      });
    }

    // Cols 3..6: Price / VAT amounts if entered
    [
      { colIdx: 3, val: bData?.unitPriceFigures },
      { colIdx: 4, val: bData?.totalWithoutVat },
      { colIdx: 5, val: bData?.totalVat },
      { colIdx: 6, val: bData?.totalWithVat }
    ].forEach(({ colIdx, val }) => {
      if (val !== undefined && val !== null && val !== '') {
        doc.fontSize(7.5).font(fontRegular);
        doc.text(String(val), colX[colIdx] + 2, y + (rowHeight / 2) - 5, {
          width: colWidths[colIdx] - 4,
          align: 'center'
        });
      }
    });

    // Col 7: Bank/PIV
    const polesBankPiv = resolveBidderBankPivDisplay(bData, false);
    if (polesBankPiv) {
      doc.fontSize(7.5).font(fontRegular);
      doc.text(polesBankPiv, colX[7], y + (rowHeight / 2) - 5, {
        width: colWidths[7],
        align: 'center'
      });
    }

    // Col 8: Bond No.
    if (bData && bData.bondNo) {
      doc.fontSize(7.5).font(fontRegular);
      doc.text(bData.bondNo, colX[8], y + (rowHeight / 2) - 5, {
        width: colWidths[8],
        align: 'center'
      });
    }

    // Col 9: Bid Bond Expired on
    if (bData && (bData.bidBondExpiredDate || bData.bidBondExpiredOn)) {
      doc.fontSize(7.5).font(fontRegular);
      doc.text(bData.bidBondExpiredDate || bData.bidBondExpiredOn, colX[9], y + (rowHeight / 2) - 5, {
        width: colWidths[9],
        align: 'center'
      });
    }



    // Col 11: Remarks
    if (bData && bData.remarks) {
      doc.fontSize(7.5).font(fontRegular);
      doc.text(bData.remarks, colX[10] + 2, y + 4, {
        width: colWidths[10] - 4
      });
    }

    curY += rowHeight;
  }

  // 4. Bottom Section: BOC OFFICIALS (Left) + Receipt Block (Right)
  curY += 8;
  const officialsX = labelX;
  const officialsW = contentWidth * 0.58;

  doc.fontSize(10.5).font(fontBold);
  doc.text('BOC OFFICIALS', officialsX, curY);
  const bocW = doc.widthOfString('BOC OFFICIALS');
  doc.moveTo(officialsX, curY + 12).lineTo(officialsX + bocW, curY + 12).lineWidth(0.75).stroke('#000000');

  const bocHeaderY = curY + 16;
  const bocCol1X = officialsX;
  const bocCol1W = 20;
  const bocCol2X = bocCol1X + bocCol1W;
  const bocCol2W = 160;
  const bocCol3X = bocCol2X + bocCol2W + 5;
  const bocCol3W = 120;
  const bocCol4X = bocCol3X + bocCol3W + 5;
  const bocCol4W = officialsW - (bocCol4X - officialsX);

  const nameIndent = 5.7; // ~2mm left indent
  doc.fontSize(9).font(fontBold);
  doc.text('NAME', bocCol2X + nameIndent, bocHeaderY, { width: bocCol2W - 10, align: 'left' });
  doc.text('DESIGNATION', bocCol3X, bocHeaderY);
  doc.text('SIGNATURE', bocCol4X, bocHeaderY);

  let officialRowY = bocHeaderY + 14;
  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
      ];

  committee.slice(0, 5).forEach((member, idx) => {
    doc.fontSize(9).font(fontBold);
    const nameH = doc.heightOfString(member.name || '', { width: bocCol2W - 10 });
    const rowStep = Math.max(15.5, nameH + 4);
    doc.text(`${idx + 1}`, bocCol1X, officialRowY);
    doc.text(member.name || '', bocCol2X + nameIndent, officialRowY, { width: bocCol2W - 10, align: 'left' });
    doc.text(member.designation || '', bocCol3X, officialRowY, { width: bocCol3W - 4 });
    doc.font(fontRegular);
    doc.text('..........................', bocCol4X, officialRowY, { width: bocCol4W });
    officialRowY += rowStep;
  });

  // Right: Receipt block
  const receiptX = labelX + officialsW + 25;
  let rY = curY + 2;
  doc.fontSize(9).font(fontBold);
  doc.text('Received ................originals & duplicates of the above tender.', receiptX, rY);
  rY += 15;
  doc.text('Name        :..............................', receiptX, rY);
  rY += 15;
  doc.text('Designation :..............................', receiptX, rY);
  rY += 15;
  doc.text('Signature   :..............................', receiptX, rY);

  // Bottom right: Unit footer text ("WPSII")
  const footerText = data.footerText || 'WPSII';
  if (footerText) {
    doc.fontSize(9.5).font(fontBold);
    doc.text(footerText, marginLeftRight, pageHeight - marginTopBottom - 6, {
      width: contentWidth,
      align: 'right'
    });
  }
}

/**
 * Main PDF Entrypoint
 */
function generateOpeningSheetPdf(data) {
  return new Promise((resolve, reject) => {
    try {
      const resolvedSheetType = normalizeSheetType(data.sheetType || 'building_rental') || 'building_rental';
      const isPortraitSheet = resolvedSheetType === 'canteen_services';
      const marginLeftRight = isPortraitSheet ? 34 : 42.5; // ~12mm portrait, ~15mm landscape
      const marginTopBottom = isPortraitSheet ? 34 : 34;   // ~12 mm

      const doc = new PDFDocument({
        size: 'A4',
        layout: isPortraitSheet ? 'portrait' : 'landscape',
        margins: {
          top: marginTopBottom,
          bottom: marginTopBottom,
          left: marginLeftRight,
          right: marginLeftRight
        },
        bufferPages: true,
        info: {
          Title: `Tender Opening Sheet - ${data.tenderNumber || 'Tender'}`,
          Author: 'Electricity Distribution Lanka (Private) Limited',
          Subject: 'Tender Opening Sheet'
        }
      });

      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const metrics = {
        pageWidth: doc.page.width,
        pageHeight: doc.page.height,
        marginLeftRight,
        marginTopBottom,
        contentWidth: doc.page.width - (marginLeftRight * 2)
      };

      const formattedData = require('./amountFormat').formatOpeningSheetAmountsForExport(data);
      const sheetType = normalizeSheetType(formattedData.sheetType || 'building_rental') || 'building_rental';
      if (sheetType === 'civil_boq_numbered' || sheetType === 'civil_boq_named') {
        renderCivilBoqPdf(doc, formattedData, metrics);
      } else if (sheetType === 'bolts_nuts' || sheetType === 'material_2') {
        renderBoltsNutsPdf(doc, formattedData, metrics);
      } else if (sheetType === 'poles_supply') {
        renderPolesSupplyPdf(doc, formattedData, metrics);
      } else if (sheetType === 'lot_wise_bids') {
        renderLotWiseBidsPdf(doc, formattedData, metrics);
      } else if (sheetType === 'it_related_items') {
        renderItRelatedItemsPdf(doc, formattedData, metrics);
      } else if (sheetType === 'material_1' || sheetType === 'materials_supply' || sheetType === 'circuit_breakers') {
        renderMaterialsSupplyPdf(doc, formattedData, metrics);
      } else if (sheetType === 'canteen_services') {
        renderCanteenServicesPdf(doc, formattedData, metrics);
      } else if (sheetType === 'janitorial_services') {
        renderJanitorialServicesPdf(doc, formattedData, metrics);
      } else if (sheetType === 'security_services') {
        renderSecurityServicesPdf(doc, formattedData, metrics);
      } else if (sheetType === 'vehicle_hiring') {
        renderVehicleHiringPdf(doc, formattedData, metrics);
      } else {
        renderBuildingRentalPdf(doc, formattedData, metrics);
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

module.exports = {
  generateOpeningSheetPdf,
  formatDotDate,
  formatTenderNumberForSheet,
  formatSpacedTenderNumber: formatTenderNumberForSheet
};
