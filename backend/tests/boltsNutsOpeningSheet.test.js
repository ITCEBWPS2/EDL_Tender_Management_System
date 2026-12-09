const { TEMPLATES, ALL_SHEET_TYPES } = require('../src/config/openingSheetConfig');
const {
  COL_PCT,
  computeDxaWidths,
  computeRowFinancials,
  DEFAULT_BOLTS_NUTS_ITEMS
} = require('../src/utils/openingSheetDocx/boltsNuts');
const { generateOpeningSheetPdf } = require('../src/utils/openingSheetPdfGenerator');
const { generateOpeningSheetDocx } = require('../src/utils/openingSheetDocx');

describe('Bolts & Nuts Opening Sheet', () => {
  it('registers bolts_nuts and related sheet types with 14 columns summing to 100%', () => {
    expect(TEMPLATES.bolts_nuts).toBeDefined();
    expect(ALL_SHEET_TYPES).toEqual(
      expect.arrayContaining(['bolts_nuts', 'circuit_breakers', 'canteen_services', 'it_related_items'])
    );
    expect(TEMPLATES.bolts_nuts.columns).toHaveLength(14);
    const totalPct = TEMPLATES.bolts_nuts.columns.reduce((sum, col) => sum + Number(col.widthPct || 0), 0);
    expect(totalPct).toBeCloseTo(100, 5);
    expect(COL_PCT.reduce((sum, w) => sum + w, 0)).toBeCloseTo(100, 5);
    expect(computeDxaWidths(COL_PCT, 15138).reduce((sum, w) => sum + w, 0)).toBe(15138);
  });

  it('computes row financials cleanly without NaN and leaves blank fields empty', () => {
    const item = { description: 'Washer G.I. 16mm', qty: '13,000', unit: 'Nos' };
    const blankFin = computeRowFinancials(item, {});
    expect(blankFin.totalExcl).toBe('');
    expect(blankFin.totalIncl).toBe('');
    expect(blankFin.totalExcl).not.toContain('NaN');

    const populatedFin = computeRowFinancials(item, {
      makeModel: 'EDL-W16',
      unitPriceExcl: '10.50',
      totalVat: '5,000.00'
    });
    expect(populatedFin.makeModel).toBe('EDL-W16');
    expect(populatedFin.unitPriceExcl).toBe('10.50');
    expect(populatedFin.totalExcl).toBe('136,500.00');
    expect(populatedFin.totalVat).toBe('5,000.00');
    expect(populatedFin.totalIncl).toBe('141,500.00');
  });

  it('generates valid PDF and DOCX buffers for bolts_nuts', async () => {
    const sampleData = {
      sheetType: 'bolts_nuts',
      companyHeading: 'Electricity Distribution Lanka (Private) Limited',
      tenderNumber: 'WPSII/T/2026/105',
      sheetDescription: 'Supply and Delivery of Bolts & Nuts',
      tenderDescription: 'Supply and Delivery of Bolts & Nuts',
      openingTime: '10.00am',
      openingDateFormatted: '18.11.2026',
      bidSecurityAmount: 'Rs.95,000.00',
      footerText: 'WPSII',
      items: DEFAULT_BOLTS_NUTS_ITEMS,
      rowCount: 3,
      bidders: [
        {
          offerNo: '1',
          nameAndAddress: 'ABC Hardware (Pvt) Ltd\nColombo 10',
          bankPiv: 'BOC',
          bondNo: 'BB-1001',
          bidBondExpiredDate: '2027-02-15',
          noOfPages: '12',
          remarks: 'Compliant',
          itemValues: [
            { makeModel: 'M16', unitPriceExcl: '12', totalVat: '1000' }
          ]
        }
      ],
      committee: [
        { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 }
      ]
    };

    const pdfBuf = await generateOpeningSheetPdf(sampleData);
    expect(Buffer.isBuffer(pdfBuf)).toBe(true);
    expect(pdfBuf.length).toBeGreaterThan(500);
    expect(pdfBuf.subarray(0, 4).toString('utf8')).toBe('%PDF');

    const docxBuf = await generateOpeningSheetDocx(sampleData);
    expect(Buffer.isBuffer(docxBuf)).toBe(true);
    expect(docxBuf.length).toBeGreaterThan(500);
    expect(docxBuf.subarray(0, 2).toString('utf8')).toBe('PK');
  });
});
