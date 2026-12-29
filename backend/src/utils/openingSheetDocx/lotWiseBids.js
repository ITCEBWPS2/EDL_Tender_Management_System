const {
  PRINTABLE_WIDTH_DXA,
  PRINTABLE_HEIGHT_DXA,
  textCell,
  formatBondTypeDisplay,
  formatTenderNumberForSheet,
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
const { HeightRule } = require('docx');
const { getBidderLots } = require('../lotWiseCalc');

const BIDDERS_PER_PAGE = 4;
const FONT = 'Times New Roman';
const BODY_SIZE = 16;   // 8pt
const HEADER_SIZE = 14; // 7pt

// 11 columns, total 15138 DXA
const COL = [750, 3488, 950, 550, 1500, 1500, 1000, 1100, 1300, 1250, 1750];

const TIGHT = { before: 0, after: 0, line: 240 };

// Small paragraph used only as a gap, so it doesn't take a full 12pt line
const gap = (height) => new Paragraph({ spacing: { before: 0, after: 0, line: height, lineRule: 'exact' } });

const cell = (text, col, opts = {}) => textCell(text, {
  width: COL[col],
  font: FONT,
  size: BODY_SIZE,
  alignment: AlignmentType.CENTER,
  ...opts
});

const head = (text, col, opts = {}) => cell(text, col, {
  bold: true,
  size: HEADER_SIZE,
  spacing: { before: 30, after: 30 },
  ...opts
});

function buildHeaderRows(data) {
  const amount = String(data.bidSecurityAmount || '').trim();
  const secLabel = amount ? `VALUE OF THE BID SECURITY ${amount}` : 'VALUE OF THE BID SECURITY';

  return [
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: [
        head('OFFER NO', 0, { rowSpan: 2 }),
        head('NAME & ADDRESS OF THE BIDDER', 1, { rowSpan: 2 }),
        head('DUPLICATE RECEIVED', 2, { rowSpan: 2 }),
        head('BID PRICES', 3, { width: COL[3] + COL[4] + COL[5], columnSpan: 3 }),
        head(secLabel, 6, { width: COL[6] + COL[7] + COL[8] + COL[9], columnSpan: 4 }),
        head('REMAKS', 10, { rowSpan: 2 })
      ]
    }),
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: [
        head('Lot No.', 3),
        head('Price (Excluding VAT)', 4),
        head('Price (Including VAT)', 5),
        head('BANK / PIV', 6),
        head('Branch', 7),
        head('BOND NO:', 8),
        head('BID BOND EXPIRED ON', 9)
      ]
    })
  ];
}

function buildBidderRows(bData, index, lotsPerBlock, rowHeight) {
  const lots = getBidderLots(bData || {}, lotsPerBlock);
  const span = lots.length;

  const offerNo = bData ? String(bData.offerNo || index + 1) : '';
  const name = bData?.nameAndAddress || bData?.bidderNameAddress || bData?.name || bData?.bidderName || '';
  const dup = bData?.duplicateReceived ?? bData?.duplicate ?? '';
  const dupText = dup === true || dup === 'Y' ? 'Yes' : (dup === false || dup === 'N' ? 'No' : String(dup));
  const remarks = bData?.remarks || bData?.remaks || '';

  return lots.map((lot, l) => {
    const lotCell = (text, col, opts = {}) => cell(text, col, { spacing: TIGHT, ...opts });
    const cells = [];

    if (l === 0) {
      cells.push(cell(offerNo, 0, { rowSpan: span, bold: true }));
      cells.push(cell(name, 1, { rowSpan: span }));
      cells.push(cell(dupText, 2, { rowSpan: span }));
    }

    cells.push(
        lotCell(String(lot.lotNo), 3, { bold: true }),
        lotCell(lot.priceExclVat || '', 4),
        lotCell(lot.priceInclVat || '', 5),
        lotCell(formatBondTypeDisplay(lot.bondType, lot.bank), 6),
        lotCell(lot.bondType === 'piv' ? '' : (lot.branch || ''), 7),
        lotCell(lot.bondNo || '', 8),
        lotCell(lot.bidBondExpiredOn || '', 9)
    );

    if (l === 0) {
      cells.push(cell(remarks, 10, { rowSpan: span }));
    }

    return new TableRow({
      cantSplit: true,
      height: { value: rowHeight, rule: HeightRule.ATLEAST },
      children: cells
    });
  });
}

function buildLotWiseBidsDocx(data) {
  const content = [];
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const lotsPerBlock = Math.max(1, Math.min(20, parseInt(data.lotCount, 10) || 6));
  const pageCount = Math.max(1, Math.ceil(bidders.length / BIDDERS_PER_PAGE));

  // About 4800 DXA is used by the heading, table header, officials and footer
  const rowHeight = Math.max(200, Math.min(300,
      Math.floor((PRINTABLE_HEIGHT_DXA - 4800) / (BIDDERS_PER_PAGE * lotsPerBlock))));

  for (let page = 0; page < pageCount; page++) {
    if (page === 0) {
      content.push(new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 100 },
        children: [new TextRun({
          text: data.companyHeading || 'Electricity Distribution Lanka (Private) Limited',
          bold: true,
          font: FONT,
          size: 24
        })]
      }));
      content.push(buildTopBlock(data, {
        labelWidth: 3600,
        colonWidth: 300,
        valWidth: 11238,
        boldValues: false
      }));
      content.push(gap(160));
    } else {
      content.push(new Paragraph({
        pageBreakBefore: true,
        spacing: { before: 0, after: 100 },
        children: [new TextRun({
          text: `TENDER NUMBER: ${formatTenderNumberForSheet(data.tenderNumber)}  (Continuation)`,
          bold: true,
          font: FONT,
          size: 18
        })]
      }));
    }

    const rows = buildHeaderRows(data);
    for (let i = 0; i < BIDDERS_PER_PAGE; i++) {
      const index = page * BIDDERS_PER_PAGE + i;
      rows.push(...buildBidderRows(bidders[index] || null, index, lotsPerBlock, rowHeight));
    }

    content.push(new Table({
      rows,
      columnWidths: COL,
      width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
    }));
  }

  content.push(gap(160));
  content.push(buildOfficialsAndReceipt(data));

  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) content.push(footer);

  return content;
}

module.exports = {
  buildLotWiseBidsDocx,
  generateOpeningSheetDocx: buildLotWiseBidsDocx
};