const {
  PRINTABLE_WIDTH_DXA,
  allBorders,
  noBorder,
  noneBorders,
  Paragraph,
  TextRun,
  TableRow,
  Table,
  TableCell,
  WidthType,
  AlignmentType,
  UnderlineType,
  BorderStyle,
  formatDotDate,
  formatTenderNumberForSheet
} = require('./shared');
const { VerticalAlign, HeightRule } = require('docx');

/**
 * Helper to create a compact, vertically-centered table cell for A4 Landscape printing
 */
function jCell(text, opts = {}) {
  const fontName = opts.font || 'Times New Roman';
  const size = opts.size || 15; // 7.5pt in half-points
  const lines = String(text ?? '').split('\n');

  const runs = [];
  lines.forEach((line, idx) => {
    if (idx > 0) runs.push(new TextRun({ break: 1 }));
    runs.push(
        new TextRun({
          text: line,
          bold: !!opts.bold,
          italics: !!opts.italics,
          underline: opts.underline,
          font: fontName,
          size
        })
    );
  });

  const cellConfig = {
    borders: opts.borders || allBorders,
    verticalAlign: opts.verticalAlign || VerticalAlign.CENTER,
    margins: opts.margins || { top: 28, bottom: 28, left: 45, right: 45 },
    children: [
      new Paragraph({
        alignment: opts.alignment ?? AlignmentType.CENTER,
        spacing: { before: 0, after: 0, line: 220 },
        children: runs
      })
    ]
  };

  if (opts.width) {
    cellConfig.width = { size: opts.width, type: WidthType.DXA };
  }
  if (opts.columnSpan && opts.columnSpan > 1) {
    cellConfig.columnSpan = opts.columnSpan;
  }
  if (opts.rowSpan && opts.rowSpan > 1) {
    cellConfig.rowSpan = opts.rowSpan;
  }

  return new TableCell(cellConfig);
}

function formatMoneyVal(raw) {
  if (raw === undefined || raw === null) return '';
  const s = String(raw).trim();
  if (!s) return '';
  const num = Number(s.replace(/,/g, ''));
  if (!isNaN(num) && s !== '-') {
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  return s;
}

function sumAmounts(vals) {
  let total = 0;
  let hasAny = false;
  vals.forEach((v) => {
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
}

function getIndependentLocations(bidder, templateLocs) {
  if (bidder && Array.isArray(bidder.locations) && bidder.locations.length > 0) {
    return bidder.locations.map((l, idx) => ({
      locationName: String(l.locationName ?? l.name ?? ''),
      janitors: String(l.janitors ?? ''),
      supervisors: String(l.supervisors ?? ''),
      totalPricePerMonth: String(l.totalPricePerMonth ?? ''),
      materialsPrice: String(l.materialsPrice ?? (idx === 0 ? bidder.materialsPricePerMonth ?? '' : '')),
      janitorialPrice: String(l.janitorialPrice ?? ''),
      vatComponent: String(l.vatComponent ?? (idx === 0 ? bidder.vatPerMonth ?? '' : '')),
      totalPerYear: String(l.totalPerYear ?? '')
    }));
  }
  return templateLocs.map((l) => ({
    locationName: String(l.name || ''),
    janitors: '',
    supervisors: '',
    totalPricePerMonth: '',
    materialsPrice: '',
    janitorialPrice: '',
    vatComponent: '',
    totalPerYear: ''
  }));
}

function buildJanitorialHeaderParagraphs(data, isFirstPage, pageIdx, totalPages) {
  const fontName = 'Times New Roman';
  const out = [];

  if (isFirstPage) {
    const headingText = (data.companyHeading && data.companyHeading.trim())
        ? data.companyHeading.trim()
        : 'Electricity Distribution Lanka (Private) Limited';

    out.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 80 },
          children: [
            new TextRun({
              text: headingText,
              bold: true,
              font: fontName,
              size: 26 // 13pt
            })
          ]
        })
    );

    const formattedTenderNo = formatTenderNumberForSheet(data.tenderNumber);
    const openingDateStr = formatDotDate(data.openingDate);
    const openingTimeStr = (data.openingTime || '10.00A.M.').trim();
    const dateTimeVal = openingDateStr ? `${openingTimeStr}          ${openingDateStr}` : openingTimeStr;
    const tenderDesc = (data.sheetDescription !== undefined && data.sheetDescription !== null)
        ? String(data.sheetDescription).trim()
        : String(data.defaultSheetDescription || data.tenderDescription || '').trim();

    const metaRows = [
      { label: 'TENDER NUMBER', val: formattedTenderNo },
      { label: 'DISCRIPTION OF THE TENDER', val: tenderDesc },
      { label: 'DATE & TIME OF THE OPENING', val: dateTimeVal }
    ].map(
        (r) =>
            new TableRow({
              cantSplit: true,
              children: [
                jCell(r.label, {
                  width: 3600,
                  borders: noneBorders,
                  bold: false,
                  size: 19,
                  alignment: AlignmentType.LEFT,
                  margins: { top: 15, bottom: 15, left: 0, right: 40 }
                }),
                jCell(':', {
                  width: 350,
                  borders: noneBorders,
                  bold: false,
                  size: 19,
                  alignment: AlignmentType.CENTER,
                  margins: { top: 15, bottom: 15, left: 0, right: 0 }
                }),
                jCell(r.val, {
                  width: 11188,
                  borders: noneBorders,
                  bold: true,
                  size: 19,
                  alignment: AlignmentType.LEFT,
                  margins: { top: 15, bottom: 15, left: 40, right: 0 }
                })
              ]
            })
    );

    out.push(
        new Table({
          rows: metaRows,
          width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
        })
    );
    out.push(new Paragraph({ spacing: { before: 40, after: 40 } }));
  } else {
    out.push(
        new Paragraph({
          spacing: { before: 0, after: 60 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000' } },
          children: [
            new TextRun({ text: 'TENDER NUMBER: ', bold: true, font: fontName, size: 18 }),
            new TextRun({ text: `${formatTenderNumberForSheet(data.tenderNumber)}  |  `, font: fontName, size: 18 }),
            new TextRun({ text: 'DISCRIPTION: ', bold: true, font: fontName, size: 18 }),
            new TextRun({ text: `${data.sheetDescription || data.tenderDescription || ''}   `, italics: true, font: fontName, size: 18 }),
            new TextRun({ text: `(Page ${pageIdx + 1} of ${totalPages} - Continuation)`, bold: true, italics: true, font: fontName, size: 18 })
          ]
        })
    );
  }

  return out;
}

function buildJanitorialTable(pageBidders, locList, bidSecurityAmt, totalLabel) {
  // 14 columns matching OpeningSheetEditor.tsx (13%, 15%, 5%, 4%, 4.5%, 7.4% x5, 4.5%, 5.5%, 5.5%, 6%)
  // Sum = 15138 DXA (PRINTABLE_WIDTH_DXA)
  const colDxa = [1968, 2271, 757, 606, 681, 1120, 1120, 1120, 1120, 1120, 681, 833, 833, 908];

  const headerRow1 = new TableRow({
    tableHeader: true,
    cantSplit: true,
    height: { value: 280, rule: HeightRule.ATLEAST },
    children: [
      jCell('NAME & ADDRESS OF THE BIDDER', {
        width: colDxa[0] + colDxa[1],
        columnSpan: 2,
        rowSpan: 3,
        bold: true,
        size: 14
      }),
      jCell('DUPLICATE\nRECEIVED', {
        width: colDxa[2],
        rowSpan: 3,
        bold: true,
        size: 14
      }),
      jCell('', {
        width: colDxa[3] + colDxa[4] + colDxa[5] + colDxa[6] + colDxa[7] + colDxa[8],
        columnSpan: 6,
        bold: true,
        size: 14
      }),
      jCell('Total Price per Year\nWith VAT (Rs.)', {
        width: colDxa[9],
        rowSpan: 3,
        bold: true,
        size: 14
      }),
      jCell(`Value of Bid Security ${bidSecurityAmt}`, {
        width: colDxa[10] + colDxa[11] + colDxa[12],
        columnSpan: 3,
        bold: true,
        size: 14
      }),
      jCell('REMARKS', {
        width: colDxa[13],
        rowSpan: 3,
        bold: true,
        size: 14
      })
    ]
  });

  const headerRow2 = new TableRow({
    tableHeader: true,
    cantSplit: true,
    height: { value: 340, rule: HeightRule.ATLEAST },
    children: [
      jCell('No. of persons wishes to be employed', {
        width: colDxa[3] + colDxa[4],
        columnSpan: 2,
        bold: true,
        size: 13
      }),
      jCell('Total Price per month\n(Excluding VAT)', {
        width: colDxa[5],
        rowSpan: 2,
        bold: true,
        size: 13
      }),
      jCell('Total Price for Materials & Equipments per month (excluding VAT)', {
        width: colDxa[6],
        rowSpan: 2,
        bold: true,
        size: 13
      }),
      jCell('Total Price for Janitorial Services (including expenses of materials & employees) per month (Excluding VAT)', {
        width: colDxa[7],
        rowSpan: 2,
        bold: true,
        size: 13
      }),
      jCell('Total VAT\nComponent', {
        width: colDxa[8],
        rowSpan: 2,
        bold: true,
        size: 13
      }),
      jCell('BANK / PIV', {
        width: colDxa[10],
        rowSpan: 2,
        bold: true,
        size: 13
      }),
      jCell('BOND NO:', {
        width: colDxa[11],
        rowSpan: 2,
        bold: true,
        size: 13
      }),
      jCell('BID BOND\nEXPIERED ON', {
        width: colDxa[12],
        rowSpan: 2,
        bold: true,
        size: 13
      })
    ]
  });

  const headerRow3 = new TableRow({
    tableHeader: true,
    cantSplit: true,
    height: { value: 780, rule: HeightRule.ATLEAST },
    children: [
      jCell('Janitors', { width: colDxa[3], bold: true, size: 13 }),
      jCell('Supervisors', { width: colDxa[4], bold: true, size: 13 })
    ]
  });

  const rows = [headerRow1, headerRow2, headerRow3];

  // Always render 2 bidder blocks per A4 landscape page (even when only 1 bidder is entered)
  for (let bIdx = 0; bIdx < 2; bIdx++) {
    const bidder = pageBidders[bIdx] || null;
    const locs = getIndependentLocations(bidder, locList);
    const nLocs = locs.length;
    const rowsInBlock = nLocs + 1;
    const yearTotal = bidder ? sumAmounts(locs.map((l) => l.totalPerYear)) : '';

    const bidderName = bidder?.nameAndAddress || bidder?.bidderNameAddress || bidder?.name || '';
    const dupVal = bidder?.duplicateReceived || bidder?.duplicate || '';
    const bankPiv = bidder?.bankPiv || '';
    const bondNo = bidder?.bondNo || '';
    const expiry = bidder?.bidBondExpiredDate || bidder?.bidBondExpiredOn || '';
    const remarks = bidder?.remarks || bidder?.remaks || '';

    locs.forEach((loc, lIdx) => {
      const cells = [];

      if (lIdx === 0) {
        cells.push(
            jCell(bidderName, {
              width: colDxa[0],
              rowSpan: rowsInBlock,
              size: 14,
              alignment: AlignmentType.CENTER
            })
        );
      }

      cells.push(
          jCell(loc.locationName || '', {
            width: colDxa[1],
            size: 13,
            alignment: AlignmentType.CENTER
          })
      );

      if (lIdx === 0) {
        cells.push(
            jCell(dupVal, {
              width: colDxa[2],
              rowSpan: nLocs,
              size: 14,
              alignment: AlignmentType.CENTER
            })
        );
      }

      cells.push(
          jCell(loc.janitors || '', { width: colDxa[3], size: 14 }),
          jCell(loc.supervisors || '', { width: colDxa[4], size: 14 }),
          jCell(formatMoneyVal(loc.totalPricePerMonth), { width: colDxa[5], size: 14 }),
          jCell(formatMoneyVal(loc.materialsPrice), { width: colDxa[6], size: 14 }),
          jCell(formatMoneyVal(loc.janitorialPrice), { width: colDxa[7], size: 14 }),
          jCell(formatMoneyVal(loc.vatComponent), { width: colDxa[8], size: 14 }),
          jCell(formatMoneyVal(loc.totalPerYear), { width: colDxa[9], size: 14 })
      );

      if (lIdx === 0) {
        cells.push(
            jCell(bankPiv, { width: colDxa[10], rowSpan: rowsInBlock, size: 14 }),
            jCell(bondNo, { width: colDxa[11], rowSpan: rowsInBlock, size: 14 }),
            jCell(expiry, { width: colDxa[12], rowSpan: rowsInBlock, size: 14 }),
            jCell(remarks, { width: colDxa[13], rowSpan: rowsInBlock, size: 14 })
        );
      }

      rows.push(
          new TableRow({
            cantSplit: true,
            height: { value: 260, rule: HeightRule.ATLEAST },
            children: cells
          })
      );
    });

    // Bottom Total Row for this bidder block (spans Cols 1..8, value in Col 9)
    const totalLabelWidth = colDxa.slice(1, 9).reduce((a, b) => a + b, 0);
    rows.push(
        new TableRow({
          cantSplit: true,
          height: { value: 330, rule: HeightRule.ATLEAST },
          children: [
            jCell(totalLabel, {
              width: totalLabelWidth,
              columnSpan: 8,
              size: 13,
              alignment: AlignmentType.CENTER
            }),
            jCell(formatMoneyVal(yearTotal), {
              width: colDxa[9],
              bold: true,
              size: 14,
              alignment: AlignmentType.CENTER
            })
          ]
        })
    );
  }

  return new Table({
    rows,
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
  });
}

function buildCompactOfficialsAndReceipt(data) {
  const fontName = 'Times New Roman';
  const committee = Array.isArray(data.committee) && data.committee.length > 0
      ? data.committee
      : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.K.A.D.S.Gayani', designation: 'Acc. Assist.(Exp.)' },
        { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1' }
      ];

  const bocHeaderRow = new TableRow({
    cantSplit: true,
    children: [
      jCell('', { width: 450, borders: noneBorders, size: 17 }),
      jCell('NAME', { width: 4100, borders: noneBorders, bold: true, size: 17, alignment: AlignmentType.LEFT, margins: { top: 28, bottom: 28, left: 113, right: 45 } }),
      jCell('Designation', { width: 2300, borders: noneBorders, bold: true, size: 17, alignment: AlignmentType.CENTER }),
      jCell('SIGNATURE', { width: 2250, borders: noneBorders, bold: true, size: 17, alignment: AlignmentType.CENTER })
    ]
  });

  const bocRows = [bocHeaderRow];
  committee.slice(0, 5).forEach((member, idx) => {
    bocRows.push(
        new TableRow({
          cantSplit: true,
          children: [
            jCell(`${idx + 1}`, { width: 450, borders: noneBorders, bold: true, size: 17, alignment: AlignmentType.LEFT }),
            jCell(member.name || '', { width: 4100, borders: noneBorders, bold: true, size: 17, alignment: AlignmentType.LEFT, margins: { top: 28, bottom: 28, left: 113, right: 45 } }),
            jCell(member.designation || '', { width: 2300, borders: noneBorders, bold: true, size: 17, alignment: AlignmentType.CENTER }),
            jCell('..........................', { width: 2250, borders: noneBorders, bold: false, size: 17, alignment: AlignmentType.CENTER })
          ]
        })
    );
  });

  const leftReceiptBorder = {
    top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    left: { style: BorderStyle.SINGLE, size: 2, color: 'E2E8F0' }
  };

  return new Table({
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 9100, type: WidthType.DXA },
            borders: noneBorders,
            children: [
              new Paragraph({
                spacing: { before: 20, after: 40 },
                children: [
                  new TextRun({
                    text: 'BOC OFFICIALS',
                    bold: true,
                    underline: { type: UnderlineType.SINGLE },
                    font: fontName,
                    size: 19
                  })
                ]
              }),
              new Table({
                rows: bocRows,
                width: { size: 9100, type: WidthType.DXA }
              })
            ]
          }),
          new TableCell({
            width: { size: 6038, type: WidthType.DXA },
            borders: leftReceiptBorder,
            margins: { top: 20, bottom: 20, left: 260, right: 40 },
            children: [
              new Paragraph({
                spacing: { before: 10, after: 25 },
                children: [new TextRun({ text: 'Received...............Originals &...............', bold: true, font: fontName, size: 17 })]
              }),
              new Paragraph({
                spacing: { before: 10, after: 55 },
                children: [new TextRun({ text: 'Duplicates of the above Tender.', bold: true, font: fontName, size: 17 })]
              }),
              new Paragraph({
                spacing: { before: 15, after: 35 },
                children: [new TextRun({ text: 'Name        :..............................', bold: true, font: fontName, size: 17 })]
              }),
              new Paragraph({
                spacing: { before: 15, after: 35 },
                children: [new TextRun({ text: 'Designation :..............................', bold: true, font: fontName, size: 17 })]
              }),
              new Paragraph({
                spacing: { before: 15, after: 15 },
                children: [new TextRun({ text: 'Signature   :..............................', bold: true, font: fontName, size: 17 })]
              })
            ]
          })
        ]
      })
    ]
  });
}

function buildJanitorialServicesDocx(data) {
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const locList = Array.isArray(data.locationRows) && data.locationRows.length > 0
      ? data.locationRows
      : [
        { name: 'Office of Area Engineer', janitors: '02', supervisors: '-', daysPerMonth: '26' },
        { name: 'Area Maintenance Unit', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Avissawell CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Hanwella CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Padukka CSC', janitors: '01', supervisors: '', daysPerMonth: '26' },
        { name: 'Avissawella Area', janitors: '-', supervisors: '01', daysPerMonth: '26' }
      ];

  const bidSecurityAmt = data.bidSecurityAmount || 'Rs.40,000.00';
  const totalLabel = data.totalRowLabel ||
      'Total price for janitorial service per year including cost of materials, janitors and Supervisors (including VAT)';

  // Always 2 bidder blocks per A4 Landscape page (minimum 1 page = 2 blocks even if 0 or 1 bidder)
  const totalPages = Math.max(1, Math.ceil(Math.max(bidders.length, 1) / 2));
  const children = [];

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const isFirstPage = pageIdx === 0;
    const isLastPage = pageIdx === totalPages - 1;
    const pageBidders = bidders.slice(pageIdx * 2, (pageIdx + 1) * 2);

    if (pageIdx > 0) {
      children.push(new Paragraph({ pageBreakBefore: true }));
    }

    children.push(...buildJanitorialHeaderParagraphs(data, isFirstPage, pageIdx, totalPages));
    children.push(buildJanitorialTable(pageBidders, locList, bidSecurityAmt, totalLabel));

    if (isLastPage) {
      children.push(new Paragraph({ spacing: { before: 120, after: 40 } }));
      children.push(buildCompactOfficialsAndReceipt(data));
    }
  }

  return children;
}

module.exports = {
  buildJanitorialServicesDocx,
  generateOpeningSheetDocx: buildJanitorialServicesDocx
};