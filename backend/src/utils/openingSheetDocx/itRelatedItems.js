const { BorderStyle, VerticalAlign } = require('docx');
const {
  PRINTABLE_WIDTH_DXA,
  PRINTABLE_HEIGHT_DXA,
  estimateWrappedLines,
  computeDocxDynamicRowHeightDxa,
  buildOfficialsAndReceipt,
  textCell,
  formatDocxDateTime,
  Paragraph,
  TextRun,
  TableRow,
  Table,
  TableCell,
  WidthType,
  AlignmentType
} = require('./shared');

// 9 columns totaling 100.0%
const IT_COL_PCT = [25.0, 12.0, 4.5, 8.0, 9.5, 10.5, 8.5, 11.0, 11.0];

function computeItDxaWidths(pcts, totalWidth) {
  const widths = pcts.map((p) => Math.round((p / 100) * totalWidth));
  const diff = totalWidth - widths.reduce((a, b) => a + b, 0);
  widths[widths.length - 1] += diff;
  return widths;
}

function formatItMoney(val) {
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

function buildItTopBlock(data) {
  const fontName = 'Times New Roman';
  const noBorderStyle = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const cellBorders = { top: noBorderStyle, bottom: noBorderStyle, left: noBorderStyle, right: noBorderStyle };
  const descStr = data.sheetDescription || data.tenderDescription || '';
  const descLines = estimateWrappedLines(descStr, 80);
  const descSize = descStr.length > 260 ? 18 : (descLines >= 3 ? 19 : 21);
  const cellPadTopBottom = descLines >= 3 ? 8 : 14;

  const makeCell = (text, width, bold = false, align = AlignmentType.LEFT, size = 21) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: cellBorders,
      margins: { top: cellPadTopBottom, bottom: cellPadTopBottom, left: 20, right: 20 },
      children: [
        new Paragraph({
          alignment: align,
          spacing: { before: 0, after: 0 },
          children: [new TextRun({ text: text || '', font: fontName, size, bold })]
        })
      ]
    });

  const labelW = 3600;
  const colonW = 260;
  const valW = PRINTABLE_WIDTH_DXA - labelW - colonW;
  const dateTimeStr = formatDocxDateTime(data, {
    defaultTime: '10.00 A.M.',
    timePlaceholder: '10.00 A.M.'
  });

  const dateTimeRow = new TableRow({
    cantSplit: true,
    children: [
      makeCell('DATE & TIME OF THE OPENING', labelW, false),
      makeCell(':', colonW, false),
      makeCell(dateTimeStr, valW, true)
    ]
  });

  return new Table({
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell('TENDER NUMBER', labelW, false),
          makeCell(':', colonW, false),
          makeCell(data.tenderNumber || '', valW, true)
        ]
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell('DISCRIPTION OF THE TENDER', labelW, false),
          makeCell(':', colonW, false),
          makeCell(descStr, valW, true, AlignmentType.LEFT, descSize)
        ]
      }),
      dateTimeRow
    ]
  });
}

function buildItOfficialsBlock(data) {
  const fontName = 'Times New Roman';
  const noBorderStyle = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const cellBorders = { top: noBorderStyle, bottom: noBorderStyle, left: noBorderStyle, right: noBorderStyle };

  const committee = Array.isArray(data.committee) && data.committee.length > 0
    ? data.committee
    : [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)' },
        { name: 'Mrs.D.H.G.A.Ariyadasa', designation: 'AA (Exp.)' },
        { name: 'Mrs.T.A.T.E.Preathilaka', designation: 'Pro. Clerk 1' }
      ];

  const c0 = 400;
  const c1 = Math.round(PRINTABLE_WIDTH_DXA * 0.25);
  const c2 = Math.round(PRINTABLE_WIDTH_DXA * 0.15);
  const c3 = PRINTABLE_WIDTH_DXA - c0 - c1 - c2;

  const makeCell = (text, width, bold = false) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: cellBorders,
      margins: { top: 20, bottom: 20, left: 20, right: 20 },
      children: [
        new Paragraph({
          spacing: { before: 0, after: 0 },
          children: [new TextRun({ text: text || '', font: fontName, size: 19, bold })]
        })
      ]
    });

  const rows = [
    new TableRow({
      children: [
        makeCell('', c0, true),
        makeCell('NAME', c1, true),
        makeCell('DESIGNATION', c2, true),
        makeCell('SIGNATURE', c3, true)
      ]
    })
  ];

  committee.slice(0, 5).forEach((m, idx) => {
    rows.push(
      new TableRow({
        children: [
          makeCell(`${idx + 1}`, c0, true),
          makeCell(m.name || '', c1, true),
          makeCell(m.designation || '', c2, true),
          makeCell('..............................', c3, false)
        ]
      })
    );
  });

  return new Table({
    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
    rows
  });
}

function buildItRelatedItemsDocx(data) {
  const fontName = 'Times New Roman';
  const paragraphs = [];

  const headingText = data.companyHeading || 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED';
  paragraphs.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 100 },
      children: [new TextRun({ text: headingText, bold: true, font: fontName, size: 28 })]
    })
  );

  paragraphs.push(buildItTopBlock(data));
  paragraphs.push(
    new Paragraph({
      spacing: { before: 40, after: 40 },
      children: [new TextRun({ text: '', font: fontName, size: 4 })]
    })
  );

  const colDxa = computeItDxaWidths(IT_COL_PCT, PRINTABLE_WIDTH_DXA);
  const thickBorder = { style: BorderStyle.SINGLE, size: 12, color: '000000' };
  const thinVert = { style: BorderStyle.SINGLE, size: 6, color: '000000' };

  const headers = [
    'NAME & ADDRESS OF THE BIDDER',
    'Description of Items',
    'Qty',
    'Make/Model',
    'Unit Price without VAT Rs.',
    'Total Price without VAT Rs.',
    'Total VAT Rs.',
    'Total Price with VAT',
    'REMAKS'
  ];

  const headerRow = new TableRow({
    tableHeader: true,
    height: { value: 850, rule: 'atLeast' },
    children: headers.map((label, idx) =>
      textCell(label, {
        width: colDxa[idx],
        bold: true,
        font: fontName,
        size: 18,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        borders: {
          top: thickBorder,
          bottom: thickBorder,
          left: idx === 0 ? thickBorder : thinVert,
          right: idx === headers.length - 1 ? thickBorder : thinVert
        },
        spacing: { before: 40, after: 40 }
      })
    )
  });

  const firstItem = Array.isArray(data.items) && data.items.length > 0
    ? data.items[0]
    : { description: 'Desktop Computer', qty: '4', unit: 'Nos' };
  const itemDesc = firstItem?.description || 'Desktop Computer';
  const itemQty = `${firstItem?.qty || '4'} ${firstItem?.unit || 'Nos'}`.trim();

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const rowsPerPage = 5;
  const totalPages = Math.max(1, Math.ceil(Math.max(bidders.length, 1) / rowsPerPage));

  const descStr = data.sheetDescription || data.tenderDescription || '';
  const descLines = estimateWrappedLines(descStr, 80);
  const committeeLen = Array.isArray(data.committee) && data.committee.length > 0 ? Math.min(5, data.committee.length) : 3;
  const titleAndTopDxa = 1550 + descLines * 260;
  const footerDxa = Math.max(1950, 750 + committeeLen * 340);
  const rowHeightDxa = computeDocxDynamicRowHeightDxa({
    printableHeightDxa: PRINTABLE_HEIGHT_DXA,
    titleAndTopDxa,
    tableHeaderDxa: 860,
    footerDxa,
    gapDxa: 450,
    rowCount: rowsPerPage,
    minRowDxa: 680,
    maxRowDxa: 1100
  });
  const tightMargins = descLines >= 3 ? { top: 20, bottom: 20, left: 40, right: 40 } : { top: 35, bottom: 35, left: 45, right: 45 };
  const rowCellSpacing = descLines >= 3 ? { before: 15, after: 15 } : { before: 30, after: 30 };

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    if (pageIdx > 0) {
      paragraphs.push(new Paragraph({ pageBreakBefore: true }));
      paragraphs.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 80 },
          children: [new TextRun({ text: headingText, bold: true, font: fontName, size: 26 })]
        })
      );
      paragraphs.push(buildItTopBlock(data));
      paragraphs.push(new Paragraph({ spacing: { before: 30, after: 30 } }));
    }

    const tableRows = [headerRow];
    for (let r = 0; r < rowsPerPage; r++) {
      const bData = bidders[pageIdx * rowsPerPage + r] || null;
      const nameAddr = bData?.nameAndAddress || bData?.bidderNameAddress || bData?.name || '';
      const makeModel = bData?.makeModel || bData?.values?.makeModel || '';
      const unitPrice = formatItMoney(bData?.unitPriceWithoutVat || bData?.values?.unitPriceWithoutVat || '');
      const totalExcl = formatItMoney(bData?.totalPriceWithoutVat || bData?.values?.totalPriceWithoutVat || '');
      const totalVat = formatItMoney(bData?.totalVat || bData?.values?.totalVat || '');
      const totalIncl = formatItMoney(bData?.totalPriceWithVat || bData?.values?.totalPriceWithVat || '');
      const remarks = bData?.remarks || bData?.remaks || bData?.values?.remarks || '';
      const hasBidder = Boolean(
        nameAddr.trim() || makeModel || unitPrice || totalExcl || totalVat || totalIncl || remarks
      );

      const vals = [nameAddr, hasBidder ? itemDesc : '', hasBidder ? itemQty : '', makeModel, unitPrice, totalExcl, totalVat, totalIncl, remarks];
      tableRows.push(
        new TableRow({
          cantSplit: true,
          height: { value: rowHeightDxa, rule: 'atLeast' },
          children: vals.map((val, cIdx) => {
            return textCell(val, {
              width: colDxa[cIdx],
              font: fontName,
              size: cIdx === 0 ? 18 : 16,
              alignment: AlignmentType.CENTER,
              verticalAlign: VerticalAlign.CENTER,
              margins: tightMargins,
              borders: {
                top: thickBorder,
                bottom: thickBorder,
                left: cIdx === 0 ? thickBorder : thinVert,
                right: cIdx === vals.length - 1 ? thickBorder : thinVert
              },
              spacing: rowCellSpacing
            });
          })
        })
      );
    }

    paragraphs.push(
      new Table({
        rows: tableRows,
        width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
      })
    );

    paragraphs.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 40, after: 20 },
        children: [new TextRun({ text: '', font: fontName, size: 4 })]
      })
    );
    paragraphs.push(buildOfficialsAndReceipt(data));
  }

  return paragraphs;
}

module.exports = {
  buildItRelatedItemsDocx,
  IT_COL_PCT
};
