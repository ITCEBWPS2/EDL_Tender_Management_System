const {
  BorderStyle,
  VerticalAlign,
  TabStopType,
  TabStopPosition,
  LeaderType,
  TableLayoutType,
  UnderlineType
} = require('docx');
const {
  formatOpeningDateTime
} = require('../../config/openingSheetConfig');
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
} = require('../../config/canteenItemsData');
const {
  Paragraph,
  TextRun,
  TableRow,
  Table,
  TableCell,
  WidthType,
  AlignmentType
} = require('./shared');

// A4 Portrait printable width: 11906 - 2 * 720 = 10466 DXA (~184.6 mm)
const PORTRAIT_WIDTH_DXA = 10466;
const SINHALA_FONT = {
  ascii: 'Times New Roman',
  hAnsi: 'Times New Roman',
  cs: 'Iskoola Pota',
  eastAsia: 'Iskoola Pota'
};

function computePortraitDxaWidths(pcts, totalWidth) {
  const widths = pcts.map((p) => Math.round((p / 100) * totalWidth));
  const diff = totalWidth - widths.reduce((a, b) => a + b, 0);
  widths[widths.length - 1] += diff;
  return widths;
}

function makeRun(text, opts = {}) {
  return new TextRun({
    text: text || '',
    font: SINHALA_FONT,
    size: opts.size || 16,
    bold: Boolean(opts.bold),
    italics: Boolean(opts.italics),
    underline: opts.dottedUnderline
      ? { type: UnderlineType.DOTTED }
      : opts.underline
      ? { type: UnderlineType.SINGLE }
      : undefined
  });
}

function makeHeaderLine(numLabel, fieldLabel, valueText, opts = {}) {
  const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const borders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
  const c0 = 560;
  const c1 = 2300;
  const c2 = 240;
  const c3 = PORTRAIT_WIDTH_DXA - c0 - c1 - c2;

  const valChildren = [];
  if (opts.dateAndTime) {
    const dtText = formatOpeningDateTime({
      date: opts.dateStr || '',
      time: opts.timeStr || '',
      spacer: '    '
    });
    if (dtText) {
      valChildren.push(makeRun(dtText, { size: 17 }));
    }
  } else if (valueText) {
    valChildren.push(makeRun(valueText, { size: 17, bold: Boolean(opts.boldValue), dottedUnderline: Boolean(opts.dottedLeader) }));
    if (opts.dottedLeader) {
      valChildren.push(makeRun('\t', { size: 17 }));
    }
  } else if (opts.dottedLeader) {
    valChildren.push(makeRun('\t', { size: 17 }));
  }

  const valParagraphOpts = {
    spacing: { before: opts.spaceBefore || 0, after: opts.spaceAfter || 0 },
    children: valChildren
  };

  if (opts.dottedLeader) {
    valParagraphOpts.tabStops = [
      {
        type: TabStopType.RIGHT,
        position: c3 - 100,
        leader: LeaderType.DOT
      }
    ];
  } else if (opts.dateAndTime) {
    valParagraphOpts.tabStops = [
      {
        type: TabStopType.LEFT,
        position: 2600
      }
    ];
  }

  return new TableRow({
    children: [
      new TableCell({
        width: { size: c0, type: WidthType.DXA },
        borders,
        margins: { top: 20, bottom: 20, left: 20, right: 20 },
        children: [
          new Paragraph({
            spacing: { before: opts.spaceBefore || 0, after: opts.spaceAfter || 0 },
            children: [makeRun(numLabel, { size: 17, bold: Boolean(numLabel) })]
          })
        ]
      }),
      new TableCell({
        width: { size: c1, type: WidthType.DXA },
        borders,
        margins: { top: 20, bottom: 20, left: 20, right: 20 },
        children: [
          new Paragraph({
            spacing: { before: opts.spaceBefore || 0, after: opts.spaceAfter || 0 },
            children: [makeRun(fieldLabel, { size: 17 })]
          })
        ]
      }),
      new TableCell({
        width: { size: c2, type: WidthType.DXA },
        borders,
        margins: { top: 20, bottom: 20, left: 20, right: 20 },
        children: [
          new Paragraph({
            spacing: { before: opts.spaceBefore || 0, after: opts.spaceAfter || 0 },
            children: [makeRun(':', { size: 17 })]
          })
        ]
      }),
      new TableCell({
        width: { size: c3, type: WidthType.DXA },
        borders,
        margins: { top: 20, bottom: 20, left: 20, right: 20 },
        children: [new Paragraph(valParagraphOpts)]
      })
    ]
  });
}

function buildCanteenServicesDocx(data) {
  const children = [];
  const colDxa = computePortraitDxaWidths(CANTEEN_COL_PCT, PORTRAIT_WIDTH_DXA);
  const thinBlack = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
  const cellBorders = { top: thinBlack, bottom: thinBlack, left: thinBlack, right: thinBlack };

  const bidders = Array.isArray(data.bidders) ? data.bidders : [];
  const applicantSetCount = Math.max(1, Math.ceil(Math.max(bidders.length, 1) / 3));
  const items = Array.isArray(data.canteenItems) && data.canteenItems.length > 0
    ? data.canteenItems
    : CANTEEN_MASTER_ITEMS;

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

  for (let setIdx = 0; setIdx < applicantSetCount; setIdx++) {
    if (setIdx > 0) {
      children.push(new Paragraph({ pageBreakBefore: true }));
    }

    const baseAppNo = setIdx * 3;
    const appNums = [baseAppNo + 1, baseAppNo + 2, baseAppNo + 3].map((n) => String(n).padStart(2, '0'));
    const setBidders = [bidders[baseAppNo] || null, bidders[baseAppNo + 1] || null, bidders[baseAppNo + 2] || null];

    // Title lines
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 30 },
        children: [makeRun(titleLine1, { size: 18, bold: true, underline: true })]
      })
    );
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 120 },
        children: [makeRun(titleLine2, { size: 18, bold: true, underline: true })]
      })
    );

    // Header info table (01, 02, 03)
    const headerRows = [
      makeHeaderLine("01'", 'ටෙන්ඩර් අංකය', data.tenderNumber || ''),
      makeHeaderLine("02'", 'දිනය සහ වේලාව', '', { dateAndTime: true, dateStr, timeStr })
    ];

    setBidders.forEach((b, idx) => {
      const { name, address } = splitBidderNameAddress(b);
      headerRows.push(
        makeHeaderLine(idx === 0 ? "03'" : '', `අයදුම්කරු  ${appNums[idx]}`, name, {
          dottedLeader: true,
          boldValue: true,
          spaceBefore: idx === 0 ? 40 : 80
        })
      );
      headerRows.push(
        makeHeaderLine('', 'ලිපිනය', address, {
          dottedLeader: true,
          boldValue: false,
          spaceAfter: 20
        })
      );
    });

    children.push(
      new Table({
        layout: TableLayoutType.FIXED,
        width: { size: PORTRAIT_WIDTH_DXA, type: WidthType.DXA },
        rows: headerRows
      })
    );

    // Section heading
    children.push(
      new Paragraph({
        spacing: { before: 100, after: 50 },
        children: [makeRun('මිල ලැයිස්තුව', { size: 17, bold: true, underline: true })]
      })
    );

    // Main 6-column table
    const showAppNames = Boolean(data.canteenShowApplicantNamesInHeader);
    const setNames = setBidders.map((b) => splitBidderNameAddress(b).name);
    const colHeaders = [
      'අනු\nඅංකය',
      'වර්ගය',
      'ප්‍රමාණය',
      `අයදුම්කරු\n${appNums[0]}${showAppNames && setNames[0] ? `\n${setNames[0]}` : ''}`,
      `අයදුම්කරු\n${appNums[1]}${showAppNames && setNames[1] ? `\n${setNames[1]}` : ''}`,
      `අයදුම්කරු\n${appNums[2]}${showAppNames && setNames[2] ? `\n${setNames[2]}` : ''}`
    ];

    const headerRow = new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: colHeaders.map((hdr, cIdx) =>
        new TableCell({
          width: { size: colDxa[cIdx], type: WidthType.DXA },
          borders: cellBorders,
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 40, bottom: 40, left: 40, right: 40 },
          children: hdr.split('\n').map(
            (line) =>
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [makeRun(line, { size: 15, bold: true })]
              })
          )
        })
      )
    });

    const tableRows = [headerRow];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const rowCells = [
        new TableCell({
          width: { size: colDxa[0], type: WidthType.DXA },
          borders: cellBorders,
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 20, bottom: 20, left: 30, right: 30 },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 0 },
              children: [makeRun(String(item.no), { size: 15 })]
            })
          ]
        }),
        new TableCell({
          width: { size: colDxa[1], type: WidthType.DXA },
          borders: cellBorders,
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 20, bottom: 20, left: 45, right: 35 },
          children: [
            new Paragraph({
              alignment: AlignmentType.LEFT,
              spacing: { before: 0, after: 0 },
              children: [makeRun(item.description || '', { size: 15 })]
            })
          ]
        })
      ];

      if (!item.qtyMergedIntoPrev) {
        rowCells.push(
          new TableCell({
            width: { size: colDxa[2], type: WidthType.DXA },
            rowSpan: item.qtyRowSpan && item.qtyRowSpan > 1 ? item.qtyRowSpan : undefined,
            borders: cellBorders,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 20, bottom: 20, left: 30, right: 30 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [makeRun(item.qty || '', { size: 14 })]
              })
            ]
          })
        );
      }

      for (let a = 0; a < 3; a++) {
        const b = setBidders[a];
        const bKey = b ? getCanteenBidderKey(b, baseAppNo + a) : '';
        const disp = bKey ? getCanteenPriceDisplay(data.prices, bKey, item.sn ?? item.no) : { display: '', isNumeric: false };
        const fontSize = disp.display.length > 11 ? 13 : 15;
        rowCells.push(
          new TableCell({
            width: { size: colDxa[3 + a], type: WidthType.DXA },
            borders: cellBorders,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 20, bottom: 20, left: 30, right: 30 },
            children: [
              new Paragraph({
                alignment: disp.isNumeric ? AlignmentType.RIGHT : AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: disp.display ? [makeRun(disp.display, { size: fontSize })] : []
              })
            ]
          })
        );
      }

      tableRows.push(new TableRow({ cantSplit: true, children: rowCells }));
    }

    if (data.canteenShowTotalRow) {
      const totalCells = [
        new TableCell({
          width: { size: colDxa[0], type: WidthType.DXA },
          borders: cellBorders,
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 25, bottom: 25, left: 30, right: 30 },
          children: [new Paragraph({ children: [] })]
        }),
        new TableCell({
          width: { size: colDxa[1], type: WidthType.DXA },
          borders: cellBorders,
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 25, bottom: 25, left: 45, right: 35 },
          children: [
            new Paragraph({
              alignment: AlignmentType.LEFT,
              spacing: { before: 0, after: 0 },
              children: [makeRun('Total', { size: 15, bold: true })]
            })
          ]
        }),
        new TableCell({
          width: { size: colDxa[2], type: WidthType.DXA },
          borders: cellBorders,
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 25, bottom: 25, left: 30, right: 30 },
          children: [new Paragraph({ children: [] })]
        })
      ];

      for (let a = 0; a < 3; a++) {
        const b = setBidders[a];
        const bKey = b ? getCanteenBidderKey(b, baseAppNo + a) : '';
        const totalStr = bKey ? computeCanteenApplicantTotal(data.prices, bKey, items) : '';
        totalCells.push(
          new TableCell({
            width: { size: colDxa[3 + a], type: WidthType.DXA },
            borders: cellBorders,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 25, bottom: 25, left: 30, right: 30 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { before: 0, after: 0 },
                children: totalStr ? [makeRun(totalStr, { size: totalStr.length > 11 ? 13 : 15, bold: true })] : []
              })
            ]
          })
        );
      }

      tableRows.push(new TableRow({ cantSplit: true, children: totalCells }));
    }

    children.push(
      new Table({
        layout: TableLayoutType.FIXED,
        width: { size: PORTRAIT_WIDTH_DXA, type: WidthType.DXA },
        rows: tableRows
      })
    );

    // Tender Opening Committee block (kept together)
    children.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 160, after: 80 },
        children: [makeRun('Tender Opening Committee :', { size: 17, bold: true })]
      })
    );

    const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const noneBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
    const k0 = 600;
    const k1 = Math.round(PORTRAIT_WIDTH_DXA * 0.28);
    const k2 = Math.round(PORTRAIT_WIDTH_DXA * 0.18);
    const k3 = PORTRAIT_WIDTH_DXA - k0 - k1 - k2;

    const commRows = [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({ width: { size: k0, type: WidthType.DXA }, borders: noneBorders, children: [new Paragraph({ keepNext: true, children: [] })] }),
          new TableCell({ width: { size: k1, type: WidthType.DXA }, borders: noneBorders, children: [new Paragraph({ keepNext: true, children: [makeRun('Name', { size: 17, bold: true, underline: true })] })] }),
          new TableCell({ width: { size: k2, type: WidthType.DXA }, borders: noneBorders, children: [new Paragraph({ keepNext: true, children: [makeRun('Designation', { size: 17, bold: true, underline: true })] })] }),
          new TableCell({ width: { size: k3, type: WidthType.DXA }, borders: noneBorders, children: [new Paragraph({ keepNext: true, children: [makeRun('Signature', { size: 17, bold: true, underline: true })] })] })
        ]
      })
    ];

    committee.slice(0, 5).forEach((m, idx) => {
      const isLast = idx === Math.min(committee.length, 5) - 1;
      commRows.push(
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({ width: { size: k0, type: WidthType.DXA }, borders: noneBorders, margins: { top: 45, bottom: 45 }, children: [new Paragraph({ keepNext: !isLast, children: [makeRun(`${idx + 1}.`, { size: 17, italics: true })] })] }),
            new TableCell({ width: { size: k1, type: WidthType.DXA }, borders: noneBorders, margins: { top: 45, bottom: 45 }, children: [new Paragraph({ keepNext: !isLast, children: [makeRun(m.name || '', { size: 17, italics: true })] })] }),
            new TableCell({ width: { size: k2, type: WidthType.DXA }, borders: noneBorders, margins: { top: 45, bottom: 45 }, children: [new Paragraph({ keepNext: !isLast, children: [makeRun(m.designation || '', { size: 17, italics: true })] })] }),
            new TableCell({ width: { size: k3, type: WidthType.DXA }, borders: noneBorders, margins: { top: 45, bottom: 45 }, children: [new Paragraph({ keepNext: !isLast, children: [makeRun('.......................', { size: 17 })] })] })
          ]
        })
      );
    });

    children.push(
      new Table({
        layout: TableLayoutType.FIXED,
        width: { size: PORTRAIT_WIDTH_DXA, type: WidthType.DXA },
        rows: commRows
      })
    );
  }

  return children;
}

module.exports = {
  buildCanteenServicesDocx,
  PORTRAIT_WIDTH_DXA
};
