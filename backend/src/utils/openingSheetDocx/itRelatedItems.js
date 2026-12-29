const { BorderStyle, VerticalAlign, TableLayoutType, HeightRule, LineRuleType } = require('docx');
const {
  TEMPLATES,
  IT_COL_PCT,
  resolveMultiItemColumns,
  buildItemRows,
  resolveItBidderNameAndAddress,
  buildSheetDescription
} = require('../../config/openingSheetConfig');
const {
  estimateWrappedLines,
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

// Narrow A4 landscape margins (top/bottom 454 dxa, left/right 567 dxa -> 15704 x 10998 twips printable)
const IT_PRINTABLE_WIDTH_DXA = 15704;
const IT_PRINTABLE_HEIGHT_DXA = 10998;
const MM_TO_TWIPS = 56.7;

function computeItDxaWidths(pcts, totalWidth) {
  const widths = pcts.map((p) => Math.round((p / 100) * totalWidth));
  const diff = totalWidth - widths.reduce((a, b) => a + b, 0);
  widths[widths.length - 1] += diff;
  return widths;
}

function buildItBidderNameCell(rawName, opts = {}) {
  const fontName = opts.font || 'Times New Roman';
  const size = opts.size || 16;
  const str = String(rawName || '').trim();
  const lines = str ? str.split(/\r?\n/) : [''];
  const firstLine = lines[0] || '';
  const restLines = lines.slice(1);
  const lineSpacing = { before: 0, after: 0, line: 240, lineRule: LineRuleType.AUTO };

  const children = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      keepNext: !!opts.keepNext,
      spacing: lineSpacing,
      children: [new TextRun({ text: firstLine, bold: true, font: fontName, size })]
    })
  ];

  restLines.forEach((line) => {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        keepNext: !!opts.keepNext,
        spacing: lineSpacing,
        children: [new TextRun({ text: line, bold: false, font: fontName, size })]
      })
    );
  });

  const cellConfig = {
    width: { size: opts.width, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    margins: opts.margins || { top: 30, bottom: 30, left: 30, right: 30 },
    borders: opts.borders,
    children
  };
  if (opts.rowSpan && opts.rowSpan > 1) {
    cellConfig.rowSpan = opts.rowSpan;
  }
  return new TableCell(cellConfig);
}

function buildItTopBlock(data, compact = false) {
  const fontName = 'Times New Roman';
  const noBorderStyle = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const cellBorders = { top: noBorderStyle, bottom: noBorderStyle, left: noBorderStyle, right: noBorderStyle };
  const rawDesc = data.sheetDescription || data.tenderDescription || '';
  const descStr = rawDesc ? buildSheetDescription(rawDesc) : '';
  const descLines = estimateWrappedLines(descStr, 80);
  const descSize = compact ? 18 : (descStr.length > 260 ? 18 : (descLines >= 3 ? 19 : 21));
  const cellPadTopBottom = compact ? 6 : (descLines >= 3 ? 8 : 12);

  const makeCell = (text, width, bold = false, align = AlignmentType.LEFT, size = compact ? 19 : 21) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      borders: cellBorders,
      margins: { top: cellPadTopBottom, bottom: cellPadTopBottom, left: 20, right: 20 },
      children: [
        new Paragraph({
          alignment: align,
          spacing: { before: 0, after: 0, line: 240, lineRule: LineRuleType.AUTO },
          children: [new TextRun({ text: text || '', font: fontName, size, bold })]
        })
      ]
    });

  const labelW = 3600;
  const colonW = 260;
  const valW = IT_PRINTABLE_WIDTH_DXA - labelW - colonW;
  const dateTimeStr = formatDocxDateTime(data, {
    defaultTime: '10.00 A.M.',
    timePlaceholder: '10.00 A.M.'
  });

  return new Table({
    layout: TableLayoutType.FIXED,
    columnWidths: [labelW, colonW, valW],
    width: { size: IT_PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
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
      new TableRow({
        cantSplit: true,
        children: [
          makeCell('DATE & TIME OF THE OPENING', labelW, false),
          makeCell(':', colonW, false),
          makeCell(dateTimeStr, valW, true)
        ]
      })
    ]
  });
}

function buildItRelatedItemsDocxPage(data) {
  const fontName = 'Times New Roman';
  const paragraphs = [];

  const visibleCols = resolveMultiItemColumns(TEMPLATES.it_related_items, data.itConfig);
  const colDxa = computeItDxaWidths(visibleCols.map((c) => c.widthPct), IT_PRINTABLE_WIDTH_DXA);
  const thickBorder = { style: BorderStyle.SINGLE, size: 12, color: '000000' }; // 1.5pt
  const thinBorder = { style: BorderStyle.SINGLE, size: 4, color: '000000' }; // 0.5pt

  const legacyFirstItem = data.isSaved && Array.isArray(data.items) && data.items.length > 0
    ? data.items[0]
    : { description: '', qty: '', unit: 'Nos' };

  const builtRows = buildItemRows(data.bidders, {
    defaultItem: legacyFirstItem,
    padItem: { description: '', qty: '', unit: 'Nos' },
    padToMinRows: 5
  });

  const totalBodyRows = Math.max(1, builtRows.length);
  const descStr = data.sheetDescription || data.tenderDescription || '';
  const descLines = estimateWrappedLines(descStr, 80);
  const committeeLen = Array.isArray(data.committee) && data.committee.length > 0 ? Math.min(5, data.committee.length) : 3;

  // Estimate fixed vertical heights in twips and shrink row heights -> margins -> fonts (min 7pt / 14 half-pt) to guarantee 1 page
  let isDense = totalBodyRows >= 10;
  let cellMargins = { top: 30, bottom: 30, left: 30, right: 30 };
  let cellFontHalfPt = 16; // 8pt
  let bidderFontHalfPt = 18; // 9pt
  let headerHeightDxa = 760;
  let headerFontHalfPt = 18;

  const minMmTwips = Math.round(9 * MM_TO_TWIPS); // 510 twips (9mm)
  const maxMmTwips = Math.round(30 * MM_TO_TWIPS); // 1701 twips (30mm)

  const titleAndTopDxa = (isDense ? 1100 : 1380) + descLines * (isDense ? 200 : 230);
  const footerDxa = Math.max(1520, 620 + committeeLen * 290);
  const safetyBuffer = 340;

  let availForRows = IT_PRINTABLE_HEIGHT_DXA - titleAndTopDxa - headerHeightDxa - footerDxa - safetyBuffer;
  let rowHeightDxa = Math.floor(availForRows / totalBodyRows);

  if (data.measuredLayout && Number(data.measuredLayout.rowHeightMm) > 0 && Number(data.measuredLayout.fitScale || 1) >= 0.99) {
    const requested = Math.round(Number(data.measuredLayout.rowHeightMm) * MM_TO_TWIPS);
    if (requested <= rowHeightDxa) {
      rowHeightDxa = Math.max(minMmTwips, Math.min(maxMmTwips, requested));
    }
  } else {
    rowHeightDxa = Math.max(minMmTwips, Math.min(maxMmTwips, rowHeightDxa));
  }

  // Compute actual required line height per row for wrapped descriptions
  const descColIdx = visibleCols.findIndex((c) => c.key === 'description');
  const descCharsPerLine = descColIdx >= 0 ? Math.max(12, Math.floor((colDxa[descColIdx] - 60) / 105)) : 22;

  const estimateTotalPageHeight = (trH, fHalfPt, padTopBottom) => {
    const lineH = Math.round((fHalfPt / 2) * 20 * 1.18);
    let bodySum = 0;
    builtRows.forEach((row) => {
      const descLinesCount = estimateWrappedLines(row.cells.description || '', descCharsPerLine);
      const minContentH = descLinesCount * lineH + padTopBottom * 2 + 24;
      bodySum += Math.max(trH, minContentH);
    });
    return titleAndTopDxa + headerHeightDxa + bodySum + footerDxa + safetyBuffer;
  };

  if (estimateTotalPageHeight(rowHeightDxa, cellFontHalfPt, cellMargins.top) > IT_PRINTABLE_HEIGHT_DXA) {
    isDense = true;
    // Step 1: reduce row height first (down to 9mm, then lower if >14 rows exceed printable height)
    const targetTrH = Math.floor(
      (IT_PRINTABLE_HEIGHT_DXA - titleAndTopDxa - headerHeightDxa - footerDxa - safetyBuffer) / totalBodyRows
    );
    rowHeightDxa = Math.max(240, Math.min(rowHeightDxa, targetTrH));

    // Step 2: tighten cell margins & header height if still over budget
    if (estimateTotalPageHeight(rowHeightDxa, cellFontHalfPt, cellMargins.top) > IT_PRINTABLE_HEIGHT_DXA) {
      cellMargins = { top: 14, bottom: 14, left: 26, right: 26 };
      headerHeightDxa = 580;
      headerFontHalfPt = 16;
    }
    if (estimateTotalPageHeight(rowHeightDxa, cellFontHalfPt, cellMargins.top) > IT_PRINTABLE_HEIGHT_DXA) {
      cellMargins = { top: 6, bottom: 6, left: 22, right: 22 };
      headerHeightDxa = 520;
      headerFontHalfPt = 15;
    }

    // Step 3: reduce font size (never below 7pt = 14 half-pt)
    if (estimateTotalPageHeight(rowHeightDxa, cellFontHalfPt, cellMargins.top) > IT_PRINTABLE_HEIGHT_DXA) {
      cellFontHalfPt = 15; // 7.5pt
      bidderFontHalfPt = 16; // 8pt
    }
    if (estimateTotalPageHeight(rowHeightDxa, cellFontHalfPt, cellMargins.top) > IT_PRINTABLE_HEIGHT_DXA) {
      cellFontHalfPt = 14; // 7pt minimum
      bidderFontHalfPt = 14; // 7pt minimum
      rowHeightDxa = Math.max(210, rowHeightDxa - 25);
    }
  }

  // Cap row height so the BOC Officials block stays on the same page
  rowHeightDxa = Math.min(rowHeightDxa, Math.floor(5250 / totalBodyRows));

  const headingText = data.companyHeading || 'ELECTRICITY DISTRIBUTION LANKA (PRIVATE) LIMITED';
  paragraphs.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: isDense ? 30 : 80, line: 240, lineRule: LineRuleType.AUTO },
      children: [new TextRun({ text: headingText, bold: true, font: fontName, size: isDense ? 24 : 28 })]
    })
  );

  paragraphs.push(buildItTopBlock(data, isDense));
  paragraphs.push(
    new Paragraph({
      spacing: { before: 0, after: isDense ? 20 : 40 },
      children: [new TextRun({ text: '', font: fontName, size: 4 })]
    })
  );

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    height: { value: headerHeightDxa, rule: HeightRule.ATLEAST },
    children: visibleCols.map((col, idx) =>
      textCell(col.label || '', {
        width: colDxa[idx],
        bold: true,
        font: fontName,
        size: headerFontHalfPt,
        alignment: AlignmentType.CENTER,
        verticalAlign: VerticalAlign.CENTER,
        margins: isDense ? { top: 15, bottom: 15, left: 22, right: 22 } : { top: 25, bottom: 25, left: 30, right: 30 },
        borders: {
          top: thickBorder,
          bottom: thickBorder,
          left: idx === 0 ? thickBorder : thinBorder,
          right: idx === visibleCols.length - 1 ? thickBorder : thinBorder
        },
        spacing: { before: 0, after: 0, line: 240, lineRule: LineRuleType.AUTO }
      })
    )
  });

  const rowCellSpacing = { before: 0, after: 0, line: 240, lineRule: LineRuleType.AUTO };
  const tableRows = [headerRow];

  const isMergedCol = (col) => {
    return col.mergeRows !== undefined ? Boolean(col.mergeRows) : col.key === 'bidder_name_address';
  };

  builtRows.forEach((row) => {
    const isFirstRow = row.isFirstOfBlock;
    const isLastRow = row.isLastOfBlock;
    const blockSize = row.blockSize;
    const keepWithNextRow = !isLastRow;
    const nameAddr = resolveItBidderNameAndAddress(row.bidder);
    const remarks = row.cells.remarks || '';
    const fin = row.financials;
    const rowCells = [];

    visibleCols.forEach((col, cIdx) => {
      const isFirstCol = cIdx === 0;
      const isLastCol = cIdx === visibleCols.length - 1;
      const merged = isMergedCol(col);
      const colLeftBorder = isFirstCol ? thickBorder : thinBorder;
      const colRightBorder = isLastCol ? thickBorder : thinBorder;

      if (merged) {
        if (!isFirstRow) return; // docx automatically emits <w:vMerge/> + empty <w:p> in spanned rows
        const mergedBorders = {
          top: thickBorder,
          bottom: thickBorder,
          left: colLeftBorder,
          right: colRightBorder
        };

        if (col.key === 'bidder_name_address') {
          rowCells.push(
            buildItBidderNameCell(nameAddr, {
              width: colDxa[cIdx],
              rowSpan: blockSize,
              font: fontName,
              size: bidderFontHalfPt,
              margins: cellMargins,
              borders: mergedBorders,
              keepNext: keepWithNextRow
            })
          );
          return;
        }

        let mVal = '';
        let mAlign = AlignmentType.CENTER;
        let mVAlign = VerticalAlign.CENTER;
        if (col.key === 'remarks') {
          mVal = remarks;
          mAlign = AlignmentType.LEFT;
          mVAlign = VerticalAlign.TOP;
        } else {
          mVal = String(row.cells[col.key] || '');
        }

        rowCells.push(
          textCell(mVal, {
            width: colDxa[cIdx],
            rowSpan: blockSize,
            font: fontName,
            size: cellFontHalfPt,
            alignment: AlignmentType.CENTER,
            verticalAlign: VerticalAlign.CENTER,
            margins: cellMargins,
            borders: mergedBorders,
            spacing: rowCellSpacing,
            keepNext: keepWithNextRow
          })
        );
        return;
      }

      const itemBorders = {
        top: isFirstRow ? thickBorder : thinBorder,
        bottom: isLastRow ? thickBorder : thinBorder,
        left: colLeftBorder,
        right: colRightBorder
      };

      let val = '';
      let align = AlignmentType.CENTER;
      let vAlign = VerticalAlign.CENTER;
      let useSize = cellFontHalfPt;

      switch (col.key) {
        case 'bidder_name_address':
          val = isFirstRow ? nameAddr : '';
          align = AlignmentType.LEFT;
          vAlign = VerticalAlign.TOP;
          useSize = bidderFontHalfPt;
          break;
        case 'description':
          val = row.cells.description || '';
          align = AlignmentType.LEFT;
          if (val.length > 65) useSize = Math.max(14, Math.min(useSize, 14));
          break;
        case 'qty':
          val = row.cells.qty || '';
          align = AlignmentType.CENTER;
          break;
        case 'make_model':
          val = fin.makeModel;
          align = AlignmentType.CENTER;
          break;
        case 'unit_price_no_vat':
          val = fin.unitPrice;
          align = AlignmentType.RIGHT;
          break;
        case 'total_price_no_vat':
          val = fin.totalExcl;
          align = AlignmentType.RIGHT;
          break;
        case 'total_vat':
          val = fin.totalVat;
          align = AlignmentType.RIGHT;
          break;
        case 'total_price_with_vat':
          val = fin.totalIncl;
          align = AlignmentType.RIGHT;
          break;
        case 'remarks':
          val = row.cells.remarks || '';
          align = AlignmentType.LEFT;
          vAlign = VerticalAlign.TOP;
          break;
        default:
          val = String(row.cells[col.key] ?? '');
          align = col.align === 'right' ? AlignmentType.RIGHT : col.align === 'left' ? AlignmentType.LEFT : AlignmentType.CENTER;
          break;
      }

      rowCells.push(
        textCell(val, {
          width: colDxa[cIdx],
          font: fontName,
          size: useSize,
          alignment: AlignmentType.CENTER,
          verticalAlign: VerticalAlign.CENTER,
          margins: cellMargins,
          borders: itemBorders,
          spacing: rowCellSpacing,
          keepNext: keepWithNextRow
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
  });

  paragraphs.push(
    new Table({
      layout: TableLayoutType.FIXED,
      rows: tableRows,
      columnWidths: colDxa,
      width: { size: IT_PRINTABLE_WIDTH_DXA, type: WidthType.DXA }
    })
  );

  paragraphs.push(
    new Paragraph({
      keepNext: true,
      spacing: { before: isDense ? 10 : 30, after: isDense ? 10 : 20 },
      children: [new TextRun({ text: '', font: fontName, size: 4 })]
    })
  );
  paragraphs.push(buildOfficialsAndReceipt(data));

  return paragraphs;
}

const IT_BIDDERS_PER_PAGE = 5;

// Split bidders into groups of 5, filling empty places with blank rows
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

// Each group gets its own heading, table and BOC Officials block
function buildItRelatedItemsDocx(data) {
  return splitItBiddersIntoPages(data.bidders).flatMap((bidders, pageIdx) => {
    const content = buildItRelatedItemsDocxPage({ ...data, bidders });
    if (pageIdx === 0) return content;

    return [
      new Paragraph({
        pageBreakBefore: true,
        spacing: { before: 0, after: 0 },
        children: [new TextRun({ text: '', size: 2 })]
      }),
      ...content
    ];
  });
}

module.exports = {
  buildItRelatedItemsDocx,
  IT_COL_PCT,
  IT_PRINTABLE_WIDTH_DXA,
  IT_PRINTABLE_HEIGHT_DXA
};
