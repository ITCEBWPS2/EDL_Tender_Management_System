const {
    Paragraph,
    TextRun,
    Table,
    TableRow,
    TableCell,
    WidthType,
    TableLayoutType,
    AlignmentType,
    VerticalAlign,
    UnderlineType,
    HeightRule,
    PageBreak
} = require('docx');
const openingConfig = require('../../config/openingSheetConfig');
const { calcCivilBoqTotals, paginateCivilBoqSlices } = require('../civilBoqCalc');
const {
  PRINTABLE_WIDTH_DXA,
  allBorders,
  noneBorders,
  resolveBidderBankPivDisplay
} = require('./shared');

function formatYyyyMmDdDot(dateVal) {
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

function makeRun(text, opts = {}) {
    return new TextRun({
        text: String(text ?? ''),
        font: 'Times New Roman',
        size: opts.size || 15, // 7.5 pt
        bold: Boolean(opts.bold),
        italics: Boolean(opts.italics),
        underline: opts.underline ? { type: UnderlineType.SINGLE } : undefined,
        color: '000000'
    });
}

function makeCell(children, width, opts = {}) {
    return new TableCell({
        width: { size: width, type: WidthType.DXA },
        verticalAlign: opts.vAlign || VerticalAlign.CENTER,
        borders: opts.borders || allBorders,
        columnSpan: opts.columnSpan && opts.columnSpan > 1 ? opts.columnSpan : undefined,
        rowSpan: opts.rowSpan && opts.rowSpan > 1 ? opts.rowSpan : undefined,
        margins: {
            top: opts.padTop !== undefined ? opts.padTop : 28,
            bottom: opts.padBottom !== undefined ? opts.padBottom : 28,
            left: opts.padLeft !== undefined ? opts.padLeft : 50,
            right: opts.padRight !== undefined ? opts.padRight : 50
        },
        children
    });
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

    if (rowType === 'sub_total_1' || id === 'sub_total_1' || id === 'sub_total_01' || id === 'c1_st1' || id === 'c2_st1' || desc.startsWith('sub total 01') || desc.startsWith('sub total . 01')) {
        return totals.subTotal01;
    }
    if (rowType === 'discount' || id === 'discount' || id === 'c1_disc' || id === 'c2_disc' || desc.includes('discount')) {
        return totals.discountAmount;
    }
    if (rowType === 'sub_total_2' || id === 'sub_total_2' || id === 'sub_total_02' || id === 'c1_st2' || id === 'c2_st2' || desc.startsWith('sub total 02') || (desc.includes('sub total') && desc.endsWith('2'))) {
        return totals.subTotal02;
    }
    if (rowType === 'provisional' || rowType === 'provisional_sum' || id === 'provisional_sum' || id === 'c1_prov' || id === 'c2_cont' || desc.includes('provisional sum') || desc.includes('contingencies')) {
        return totals.provisionalSum;
    }
    if (rowType === 'sub_total_3' || id === 'sub_total_3' || id === 'sub_total_03' || id === 'c1_st3' || id === 'c2_st3' || desc.startsWith('sub total 03') || (desc.includes('sub total') && desc.endsWith('3'))) {
        return totals.subTotal03;
    }
    if (rowType === 'total_excl_vat' || id === 'total_excl_vat' || id === 'c1_tot_ex' || desc.includes('excluding value added tax')) {
        return totals.totalInclNbtExclVat;
    }
    if (rowType === 'vat' || id === 'vat' || id === 'c1_vat' || id === 'c2_vat' || desc.startsWith('add: value added tax') || desc.startsWith('add vat')) {
        return totals.vatAmount;
    }
    if (rowType === 'total_incl_vat' || id === 'total_incl_vat' || id === 'c1_tot_in' || id === 'c2_tot' || desc.includes('including value added tax') || desc.includes('total bid amount with vat')) {
        return totals.totalInclVat;
    }
    if (rowType === 'in_words' || id === 'in_words' || id === 'c1_words' || desc.includes('in words')) {
        return totals.inWords;
    }

    return bidder?.amounts?.[id] ?? bidder?.values?.[id] ?? '';
}

function formatCivilItemDescription(item, vatPct, formOfBidPageNo) {
    let desc = String(item.description || '');
    const rowType = String(item.rowType || '');
    const id = String(item.id || '');

    if (formOfBidPageNo && (rowType === 'total_excl_vat' || id === 'total_excl_vat' || desc.includes('Page No'))) {
        desc = desc.replace(/Page No\.{2,}/i, `Page No. ${formOfBidPageNo}`);
    }
    if (rowType === 'vat' || id === 'vat' || desc.toLowerCase().includes('value added tax (vat)')) {
        desc = desc.replace(/\(VAT\)\s*\.{2,}\s*%/i, `(VAT) ${vatPct}%`);
    }
    return desc;
}

function buildCivilBoqDocx(data = {}) {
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
        if (!showDiscount && (rt === 'discount' || rt === 'sub_total_2' || id === 'discount' || id === 'sub_total_2' || id === 'sub_total_02' || d.includes('discount') || d.startsWith('sub total 02'))) {
            return false;
        }
        if (!showProvisional && (rt === 'provisional' || rt === 'provisional_sum' || rt === 'sub_total_3' || id === 'provisional_sum' || id === 'sub_total_3' || id === 'sub_total_03' || d.includes('provisional sum') || d.startsWith('sub total 03'))) {
            return false;
        }
        if (!showVat && (rt === 'vat' || rt === 'total_incl_vat' || id === 'vat' || id === 'total_incl_vat' || d.startsWith('add: value added tax') || d.includes('including value added tax'))) {
            return false;
        }
        return true;
    });

    const bidders = Array.isArray(data.bidders) ? data.bidders : [];
    const totalPages = Math.max(1, Math.ceil(bidders.length / perPage));

  const tenderDesc = openingConfig.buildSheetDescription(data.sheetDescription || data.tenderDescription || '');
  const tenderNo = String(data.tenderNumber || '').trim();
  const dateStr = formatYyyyMmDdDot(data.openingDate);
  const civilDateTimeVal = openingConfig.formatOpeningDateTime({
    date: dateStr,
    time: data.openingTime,
    defaultTime: tplConfig.defaultOpeningTime || '10.00am',
    separator: isNumbered ? '     ' : ' at ',
    datePlaceholder: '..........',
    timePlaceholder: tplConfig.defaultOpeningTime || '10.00am'
  });
  const dateTimeLine = `Tender Opening Date & Time : ${civilDateTimeVal}`;

    const billColW = 1150;
    const descColW = 3750;
    const leftTotalW = billColW + descColW; // 4900 DXA
    const bidderAreaW = PRINTABLE_WIDTH_DXA - leftTotalW; // 10238 DXA
    const bidderColW = Math.floor(bidderAreaW / perPage);
    const lastBidderColW = bidderAreaW - bidderColW * (perPage - 1);

    const getBidderColW = (idx) => (idx === perPage - 1 ? lastBidderColW : bidderColW);

    const committee = Array.isArray(data.committee) && data.committee.length > 0
        ? data.committee
        : [
            { name: 'Eng (Ms) G.C. Chandrasekara', designation: 'EE (EM)', order: 1 },
            { name: 'Mrs. K.A.D.S. Gayani', designation: 'AA (Exp.)', order: 2 },
            { name: 'Mrs. T.A.T.E. Premathilaka', designation: 'Pro.Clerk 1', order: 3 }
        ];

    const verticalSlices = paginateCivilBoqSlices(billItems, {
        showBidBond,
        showDuplicate,
        showRemarks,
        remarksTall,
        maxUnitsWithFooter: 27,
        maxUnitsCont: 35
    });

    const elements = [];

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

        const colWidths = [
            billColW,
            descColW,
            ...Array.from({ length: perPage }).map((_, i) => getBidderColW(i))
        ];

        for (let vIdx = 0; vIdx < verticalSlices.length; vIdx += 1) {
            const slice = verticalSlices[vIdx];
            const sliceItems = [...slice.bills, ...slice.summaries];
            const baseRowH = slice.bodyUnits > 20 ? 200 : 260;

            if (p > 0 || vIdx > 0) {
                elements.push(new Paragraph({ children: [new PageBreak()] }));
            }

            // Header block
            elements.push(
                new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 40 },
                    children: [makeRun(tenderDesc, { size: 18, bold: true })]
                }),
                new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 40 },
                    children: [makeRun(`Tender No : ${tenderNo}`, { size: 17, bold: true })]
                }),
                new Paragraph({
                    alignment: AlignmentType.LEFT,
                    spacing: { before: 20, after: 50 },
                    children: [makeRun(dateTimeLine, { size: 16, bold: true })]
                })
            );

            // Table Header Row (repeated on every vertical continuation page)
            const headerRow = new TableRow({
                tableHeader: true,
                cantSplit: true,
                height: { value: 920, rule: HeightRule.ATLEAST },
                children: [
                    makeCell(
                        [
                            new Paragraph({
                                alignment: AlignmentType.CENTER,
                                spacing: { before: 0, after: 0 },
                                children: [makeRun(isNumbered ? 'Bill No.' : 'Bill No', { size: 15, bold: true })]
                            })
                        ],
                        billColW,
                        { vAlign: VerticalAlign.CENTER }
                    ),
                    makeCell(
                        [
                            new Paragraph({
                                alignment: AlignmentType.CENTER,
                                spacing: { before: 0, after: 0 },
                                children: [makeRun('Description', { size: 15, bold: true })]
                            })
                        ],
                        descColW,
                        { vAlign: VerticalAlign.CENTER }
                    ),
                    ...pageBidders.map(({ globalIdx, bidder }, i) => {
                        const headerTitle = isNumbered
                            ? `Bidder No. ${String(firstBidderNo + globalIdx).padStart(2, '0')}`
                            : "Bidder's Name & Address";
                        const nameAddr = getCivilBidderHeaderText(bidder);

                        const cellChildren = [
                            new Paragraph({
                                alignment: isNumbered ? AlignmentType.LEFT : AlignmentType.CENTER,
                                spacing: { before: 0, after: 60 },
                                children: [makeRun(headerTitle, { size: 15, bold: true })]
                            })
                        ];

                        if (nameAddr) {
                            nameAddr.split('\n').forEach((line) => {
                                cellChildren.push(
                                    new Paragraph({
                                        alignment: AlignmentType.LEFT,
                                        spacing: { before: 0, after: 20 },
                                        children: [makeRun(line, { size: 14, bold: false })]
                                    })
                                );
                            });
                        } else {
                            cellChildren.push(
                                new Paragraph({
                                    spacing: { before: 240, after: 0 },
                                    children: [makeRun('', { size: 14 })]
                                })
                            );
                        }

                        return makeCell(cellChildren, getBidderColW(i), {
                            vAlign: VerticalAlign.TOP,
                            padTop: 40,
                            padBottom: 40
                        });
                    })
                ]
            });

            const rows = [headerRow];

            // Bill items & calculated total rows for this slice
            sliceItems.forEach((item) => {
                const rowH = item.tall ? Math.round(baseRowH * 1.45) : baseRowH;
                const descText = formatCivilItemDescription(item, vatPct, formOfBidPageNo);
                const isWordsRow = item.rowType === 'in_words' || item.id === 'in_words' || item.id === 'c1_words' || descText.toLowerCase().includes('in words');

                const makeDescRuns = () => {
                    if (item.underlinePrefix && descText.startsWith(item.underlinePrefix)) {
                        const rest = descText.slice(item.underlinePrefix.length);
                        return [
                            makeRun(item.underlinePrefix, { size: 14, bold: Boolean(item.bold), underline: true }),
                            makeRun(rest, { size: 14, bold: Boolean(item.bold) })
                        ];
                    }
                    return [makeRun(descText, { size: 14, bold: Boolean(item.bold) })];
                };

                const leftCells = item.spansLeft
                    ? [
                        makeCell(
                            [
                                new Paragraph({
                                    alignment: AlignmentType.LEFT,
                                    spacing: { before: 0, after: 0, line: 210 },
                                    children: makeDescRuns()
                                })
                            ],
                            leftTotalW,
                            { columnSpan: 2, vAlign: VerticalAlign.CENTER }
                        )
                    ]
                    : [
                        makeCell(
                            [
                                new Paragraph({
                                    alignment: AlignmentType.LEFT,
                                    spacing: { before: 0, after: 0 },
                                    children: [makeRun(item.billNo || '', { size: 14, bold: false })]
                                })
                            ],
                            billColW,
                            { vAlign: VerticalAlign.CENTER }
                        ),
                        makeCell(
                            [
                                new Paragraph({
                                    alignment: AlignmentType.LEFT,
                                    spacing: { before: 0, after: 0, line: 210 },
                                    children: makeDescRuns()
                                })
                            ],
                            descColW,
                            { vAlign: VerticalAlign.CENTER }
                        )
                    ];

                const bidderCells = pageBidders.map(({ bidder, totals }, i) => {
                    const val = resolveCivilCellValue(bidder, item, totals);
                    return makeCell(
                        [
                            new Paragraph({
                                alignment: AlignmentType.CENTER,
                                spacing: { before: 0, after: 0, line: isWordsRow ? 190 : 210 },
                                children: [makeRun(val, { size: isWordsRow ? 12 : 14, bold: Boolean(item.bold) })]
                            })
                        ],
                        getBidderColW(i),
                        { vAlign: VerticalAlign.CENTER }
                    );
                });

                rows.push(
                    new TableRow({
                        cantSplit: true,
                        height: { value: rowH, rule: HeightRule.ATLEAST },
                        children: [...leftCells, ...bidderCells]
                    })
                );
            });

            if (slice.includeTail) {
                // Bid Bond 3-row block (kept together on final slice)
                if (showBidBond) {
                    const bondRowsMeta = [
                        { label: 'Bank/PIV', getVal: (b) => b?.bidBondBank || b?.bankPiv || b?.values?.bidBondBank || '', first: true },
                        { label: 'Bond No.', getVal: (b) => b?.bidBondNo || b?.bondNo || b?.values?.bidBondNo || '', first: false },
                        { label: 'Expire On', getVal: (b) => b?.bidBondExpiry || b?.bidBondExpiredDate || b?.bidBondExpiredOn || b?.values?.bidBondExpiry || '', first: false }
                    ];

                    bondRowsMeta.forEach((bm) => {
                        const rowCells = [];
                        if (bm.first) {
                            rowCells.push(
                                makeCell(
                                    [
                                        new Paragraph({
                                            alignment: AlignmentType.LEFT,
                                            spacing: { before: 0, after: 0 },
                                            children: [makeRun('Bid Bond', { size: 14, bold: false })]
                                        })
                                    ],
                                    billColW,
                                    { rowSpan: 3, vAlign: VerticalAlign.TOP }
                                )
                            );
                        }

                        rowCells.push(
                            makeCell(
                                [
                                    new Paragraph({
                                        alignment: AlignmentType.LEFT,
                                        spacing: { before: 0, after: 0 },
                                        children: [makeRun(bm.label, { size: 14, bold: false })]
                                    })
                                ],
                                descColW,
                                { vAlign: VerticalAlign.BOTTOM }
                            )
                        );

                        pageBidders.forEach(({ bidder }, i) => {
                            const val = bm.label === 'Bank/PIV'
                                ? (resolveBidderBankPivDisplay(bidder) || bm.getVal(bidder))
                                : bm.getVal(bidder);
                            rowCells.push(
                                makeCell(
                                    [
                                        new Paragraph({
                                            alignment: AlignmentType.CENTER,
                                            spacing: { before: 0, after: 0 },
                                            children: [makeRun(val, { size: 14 })]
                                        })
                                    ],
                                    getBidderColW(i),
                                    { vAlign: VerticalAlign.CENTER }
                                )
                            );
                        });

                        rows.push(
                            new TableRow({
                                cantSplit: true,
                                height: { value: baseRowH, rule: HeightRule.ATLEAST },
                                children: rowCells
                            })
                        );
                    });
                }

                // Duplicate row
                if (showDuplicate) {
                    rows.push(
                        new TableRow({
                            cantSplit: true,
                            height: { value: baseRowH, rule: HeightRule.ATLEAST },
                            children: [
                                makeCell(
                                    [
                                        new Paragraph({
                                            alignment: AlignmentType.LEFT,
                                            spacing: { before: 0, after: 0 },
                                            children: [makeRun('Duplicate', { size: 14, bold: false })]
                                        })
                                    ],
                                    leftTotalW,
                                    { columnSpan: 2, vAlign: VerticalAlign.BOTTOM }
                                ),
                                ...pageBidders.map(({ bidder }, i) =>
                                    makeCell(
                                        [
                                            new Paragraph({
                                                alignment: AlignmentType.CENTER,
                                                spacing: { before: 0, after: 0 },
                                                children: [makeRun(bidder?.duplicate || bidder?.duplicateReceived || bidder?.values?.duplicate || '', { size: 14 })]
                                            })
                                        ],
                                        getBidderColW(i),
                                        { vAlign: VerticalAlign.CENTER }
                                    )
                                )
                            ]
                        })
                    );
                }

                // Remarks row
                if (showRemarks) {
                    rows.push(
                        new TableRow({
                            cantSplit: true,
                            height: { value: remarksTall ? 680 : baseRowH, rule: HeightRule.ATLEAST },
                            children: [
                                makeCell(
                                    [
                                        new Paragraph({
                                            alignment: AlignmentType.LEFT,
                                            spacing: { before: 0, after: 0 },
                                            children: [makeRun('Remarks', { size: 14, bold: false })]
                                        })
                                    ],
                                    leftTotalW,
                                    { columnSpan: 2, vAlign: VerticalAlign.BOTTOM }
                                ),
                                ...pageBidders.map(({ bidder }, i) =>
                                    makeCell(
                                        [
                                            new Paragraph({
                                                alignment: AlignmentType.CENTER,
                                                spacing: { before: 0, after: 0 },
                                                children: [makeRun(bidder?.remarks || bidder?.remaks || bidder?.values?.remarks || '', { size: 14 })]
                                            })
                                        ],
                                        getBidderColW(i),
                                        { vAlign: VerticalAlign.CENTER }
                                    )
                                )
                            ]
                        })
                    );
                }
            }

            elements.push(
                new Table({
                    width: { size: PRINTABLE_WIDTH_DXA, type: WidthType.DXA },
                    layout: TableLayoutType.FIXED,
                    columnWidths: colWidths,
                    rows
                })
            );

            // BOC Committee block below the table on final slice
            if (slice.includeCommittee) {
                elements.push(
                    new Paragraph({
                        spacing: { before: 120, after: 40 },
                        children: [makeRun('BOC Committee', { size: 15, bold: true })]
                    })
                );

                const commColWidths = [3200, 2600, 3200];
                const commRows = [
                    new TableRow({
                        cantSplit: true,
                        children: [
                            makeCell([new Paragraph({ spacing: { before: 0, after: 30 }, children: [makeRun('Name', { size: 15, bold: true })] })], commColWidths[0], { borders: noneBorders, padLeft: 0, padTop: 10, padBottom: 20 }),
                            makeCell([new Paragraph({ spacing: { before: 0, after: 30 }, children: [makeRun('Designation', { size: 15, bold: true })] })], commColWidths[1], { borders: noneBorders, padTop: 10, padBottom: 20 }),
                            makeCell([new Paragraph({ spacing: { before: 0, after: 30 }, children: [makeRun('Signature', { size: 15, bold: true })] })], commColWidths[2], { borders: noneBorders, padTop: 10, padBottom: 20 })
                        ]
                    }),
                    ...committee.map((m) =>
                        new TableRow({
                            cantSplit: true,
                            children: [
                                makeCell([new Paragraph({ spacing: { before: 20, after: 20 }, children: [makeRun(m.name || '', { size: 15 })] })], commColWidths[0], { borders: noneBorders, padLeft: 0, padTop: 20, padBottom: 20 }),
                                makeCell([new Paragraph({ spacing: { before: 20, after: 20 }, children: [makeRun(m.designation || '', { size: 15 })] })], commColWidths[1], { borders: noneBorders, padTop: 20, padBottom: 20 }),
                                makeCell([new Paragraph({ spacing: { before: 20, after: 20 }, children: [makeRun('.............................................', { size: 15 })] })], commColWidths[2], { borders: noneBorders, padTop: 20, padBottom: 20 })
                            ]
                        })
                    )
                ];

                elements.push(
                    new Table({
                        width: { size: commColWidths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
                        layout: TableLayoutType.FIXED,
                        columnWidths: commColWidths,
                        rows: commRows
                    })
                );
            }
        }
    }

    return elements;
}

module.exports = {
    buildCivilBoqDocx
};