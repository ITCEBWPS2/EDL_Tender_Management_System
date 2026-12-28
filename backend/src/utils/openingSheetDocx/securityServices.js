const {
  PRINTABLE_WIDTH_DXA,
  estimateWrappedLines,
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

const FONT = 'Times New Roman';
const DEFAULT_HEADING = 'Electricity Distribution Lanka (Private) Limited';
const BIDDERS_PER_PAGE = 3;
const MAX_BIDDERS = 12;

// Total height shared by the 3 bidder blocks on a page. Lower these if a page overflows.
const TABLE_BODY_DXA = 5000;
const TABLE_BODY_DXA_LONG_DESCRIPTION = 4600;
const MIN_ROW_DXA = 300;

const COL_DXA = [
  495,  // 0. Offer No
  1900, // 1. Name & address of the bidder
  685,  // 2. Duplicate received
  1820, // 3. Description
  750,  // 4. With commission
  750,  // 5. Without commission
  635,  // 6. EPF (paid to employee)
  635,  // 7. ETF (paid to employee)
  635,  // 8. EPF (paid from shift)
  750,  // 9. Price per 12 hr. incl. EPF & ETF
  785,  // 10. Commission for 12 hrs
  785,  // 11. Total cost excl. VAT
  675,  // 12. VAT component
  780,  // 13. Bank / PIV
  720,  // 14. Bond No
  850,  // 15. Bid bond expired on
  1488  // 16. Remarks
];

// Columns 4 to 12 hold the rate values
const RATE_COLUMNS = [
  { col: 4, id: 'price_with_comm', legacyKey: 'ratesShiftWithoutFirearms' },
  { col: 5, id: 'price_c', legacyKey: 'priceC' },
  { col: 6, id: 'epf_paid_to_emp', legacyKey: 'epfEmployeeD' },
  { col: 7, id: 'etf_paid_to_emp', legacyKey: 'etfEmployeeE' },
  { col: 8, id: 'epf_paid_from_emp', legacyKey: 'epfShiftF' },
  { col: 9, id: 'price_incl_epf', legacyKey: 'priceInclEpfCF' },
  { col: 10, id: 'commission_12hr', legacyKey: 'commission12Hr' },
  { col: 11, id: 'total_excl_vat', legacyKey: 'totalCostExclVat' },
  { col: 12, id: 'vat_component', legacyKey: 'vatComponent' }
];

const sumWidths = (from, to) => COL_DXA.slice(from, to + 1).reduce((sum, w) => sum + w, 0);

const headerCell = (text, options) =>
    textCell(text, {
      bold: true,
      font: FONT,
      size: 13,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      spacing: { before: 30, after: 30 },
      ...options
    });

// Must return new cells on every call: docx modifies rows that contain rowSpan cells
function buildHeaderRows(bidSecurityAmount) {
  const spanned = (col, text) =>
      headerCell(text, { width: COL_DXA[col], rowSpan: 2, spacing: { before: 40, after: 40 } });

  const group = (from, to, text) =>
      headerCell(text, { width: sumWidths(from, to), columnSpan: to - from + 1 });

  const sub = (col, text, size = 12) =>
      headerCell(text, { width: COL_DXA[col], size, spacing: { before: 25, after: 25 } });

  const topRow = [
    spanned(0, 'OFFER\nNO'),
    spanned(1, 'NAME & ADDRESS OF\nTHE BIDDER'),
    spanned(2, 'DUPLICATE\nRECEIVED'),
    spanned(3, 'DISCRIPTION'),
    group(4, 5, 'Price per person per 12-hr. shift'),
    group(6, 8, 'Statutory Payments'),
    spanned(9, 'Price Per 12\nhr. Including\nEPF & ETF'),
    spanned(10, 'Commission\nfor 12 hrs'),
    spanned(11, 'Total Cost\nexcluding\nVAT'),
    spanned(12, 'VAT\nComponent'),
    group(13, 15, `VALUE OF THE BID SECURITY ${bidSecurityAmount}`),
    spanned(16, 'Remaks')
  ];

  const bottomRow = [
    sub(4, 'With\nCommission'),
    sub(5, 'Without\nCommission'),
    sub(6, 'EPF\n(Paid to\nemployee)', 11),
    sub(7, 'ETF\n(Paid to\nemployee)', 11),
    sub(8, 'EPF\n(Paid from\nshift)', 11),
    sub(13, 'Bank/PIV'),
    sub(14, 'Bond No:'),
    sub(15, 'Bid Bond\nExpired On')
  ];

  return [
    new TableRow({ tableHeader: true, children: topRow }),
    new TableRow({ tableHeader: true, children: bottomRow })
  ];
}

function buildBidderRows(bidder, index, { rowTemplates, daysCount, rowHeight, spacing, margins }) {
  const rowSpan = rowTemplates.length;

  const blockCell = (col, text, options = {}) =>
      textCell(text, {
        width: COL_DXA[col],
        rowSpan,
        font: FONT,
        size: 13,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        spacing,
        ...options
      });

  const amountCell = (text, options) =>
      textCell(text, {
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        font: FONT,
        spacing,
        ...options
      });

  return rowTemplates.map((template, r) => {
    const isFirst = r === 0;
    const cells = [];

    if (isFirst) {
      cells.push(
          blockCell(0, bidder ? `${index + 1}` : '', { size: 14, margins }),
          blockCell(1, bidder?.bidderNameAddress || bidder?.nameAndAddress || bidder?.name || ''),
          blockCell(2, bidder?.duplicateReceived || '', { size: 14 })
      );
    }

    const description = String(template.description || '')
        .replace(/\{days\}/gi, String(daysCount))
        .replace(/366/g, String(daysCount));

    cells.push(textCell(description, {
      width: COL_DXA[3],
      font: FONT,
      size: 12,
      alignment: AlignmentType.CENTER,
      verticalAlign: VerticalAlign.CENTER,
      spacing
    }));

    if (template.layout === 'merged') {
      const total = formatMoneyFixed2(resolveSecurityMergedTotal(bidder, r));

      cells.push(amountCell(total, {
        width: sumWidths(4, 12),
        columnSpan: RATE_COLUMNS.length,
        size: total.length > 20 ? 12 : 13,
        margins: { top: 15, bottom: 15, left: 30, right: 60 }
      }));
    } else {
      RATE_COLUMNS.forEach(({ col, id, legacyKey }) => {
        const key = `row_${r}_${id}`;
        let value = bidder ? (bidder[key] ?? bidder.values?.[key]) : '';

        // Older saved sheets stored the first row under different keys
        if (isFirst && bidder && (value === undefined || value === '')) {
          value = bidder.values?.[legacyKey] ?? bidder[legacyKey] ?? '';
        }

        const text = formatMoneyFixed2(value);

        cells.push(amountCell(text, {
          width: COL_DXA[col],
          size: text.length > 13 ? 11 : 13,
          margins: { top: 15, bottom: 15, left: 20, right: 45 }
        }));
      });
    }

    if (isFirst) {
      cells.push(
          blockCell(13, resolveBidderBankPivDisplay(bidder, false)),
          blockCell(14, bidder?.bondNo || ''),
          blockCell(15, bidder?.bidBondExpiredDate || bidder?.bidBondExpiredOn || ''),
          blockCell(16, bidder?.remarks || bidder?.remaks || '')
      );
    }

    return new TableRow({
      cantSplit: true,
      height: { value: rowHeight, rule: 'atLeast' },
      children: cells
    });
  });
}

function buildSecurityServicesDocx(data) {
  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const bidderCount = bidders.length || parseInt(data.rowCount, 10) || BIDDERS_PER_PAGE;
  const totalPages = Math.ceil(
      Math.min(MAX_BIDDERS, Math.max(BIDDERS_PER_PAGE, bidderCount)) / BIDDERS_PER_PAGE
  );

  const configuredRows = data.security_config?.rowTemplates;
  const rowTemplates = Array.isArray(configuredRows) && configuredRows.length > 0
      ? configuredRows
      : [
        { description: data.descriptionRowA || 'Per Person per 12 hr. shift Without firearms', layout: 'separate' },
        { description: 'Total amount for 366 days (Excluding Taxes)', layout: 'merged' },
        { description: 'Per Person per 9 hr. shift With firearms', layout: 'separate' },
        { description: 'Total amount for 366 days (Excluding Taxes)', layout: 'merged' }
      ];

  const descLines = estimateWrappedLines(data.sheetDescription || data.tenderDescription || '', 88);
  const isLongDescription = descLines >= 3;
  const tableBodyDxa = isLongDescription ? TABLE_BODY_DXA_LONG_DESCRIPTION : TABLE_BODY_DXA;

  const rowOptions = {
    rowTemplates,
    daysCount: data.security_config?.labels?.daysCount || 366,
    rowHeight: Math.max(MIN_ROW_DXA, Math.floor(tableBodyDxa / (BIDDERS_PER_PAGE * rowTemplates.length))),
    spacing: isLongDescription ? { before: 10, after: 10 } : { before: 15, after: 15 },
    margins: isLongDescription ? { top: 15, bottom: 15, left: 30, right: 30 } : undefined
  };

  const paragraphs = [];

  for (let page = 0; page < totalPages; page++) {
    paragraphs.push(
        new Paragraph({
          pageBreakBefore: page > 0,
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 60 },
          children: [
            new TextRun({ text: data.companyHeading || DEFAULT_HEADING, bold: true, font: FONT, size: 24 })
          ]
        }),
        buildTopBlock(data, { boldValues: true }),
        new Paragraph({ spacing: { before: 40, after: 40 } })
    );

    const rows = buildHeaderRows(data.bidSecurityAmount || 'RS.70,000.00');
    const start = page * BIDDERS_PER_PAGE;

    for (let i = start; i < start + BIDDERS_PER_PAGE; i++) {
      rows.push(...buildBidderRows(bidders[i] || null, i, rowOptions));
    }

    paragraphs.push(
        new Table({
          rows,
          columnWidths: COL_DXA,
          width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
        })
    );
  }

  // Officials and receipt block go on the last page only
  paragraphs.push(
      new Paragraph({ keepNext: true, spacing: { before: 60, after: 40 } }),
      buildOfficialsAndReceipt(data)
  );

  const footer = buildFooter(data.footerText || 'WPSII');
  if (footer) paragraphs.push(footer);

  return paragraphs;
}

module.exports = {
  buildSecurityServicesDocx,
  generateOpeningSheetDocx: buildSecurityServicesDocx
};