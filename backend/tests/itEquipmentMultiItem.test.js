const JSZip = require('jszip');
const {
  buildItemRows,
  migrateLegacyItBidder,
  IT_MAX_ITEMS_PER_BIDDER,
  DEFAULT_IT_COLUMNS
} = require('../src/config/openingSheetConfig');
const { generateOpeningSheetDocx } = require('../src/utils/openingSheetDocx');
const { IT_PRINTABLE_WIDTH_DXA } = require('../src/utils/openingSheetDocx/itRelatedItems');
const { generateOpeningSheetPdf } = require('../src/utils/openingSheetPdfGenerator');

function countPdfPages(pdfBuffer) {
  const str = pdfBuffer.toString('latin1');
  const matches = str.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
}

function makeSampleSheetData(bidders) {
  return {
    sheetType: 'it_related_items',
    tenderNumber: 'WPSII/Q/2026/47',
    tenderDescription: 'Procurement of IT Equipment for Regional Offices',
    sheetDescription: 'Procurement of IT Equipment for Regional Offices',
    openingDate: '2026-12-02',
    openingDateFormatted: '02.12.2026',
    openingTime: '10.00 A.M.',
    items: [{ description: 'Desktop Computer', qty: '2', unit: 'Nos' }],
    committee: [
      { name: 'Eng.(Ms.)G.C.Chandrasekara', designation: 'EE (EM)', order: 1 },
      { name: 'Mrs.D.H.G.A.Ariyadasa', designation: 'AA (Exp.)', order: 2 },
      { name: 'Mrs.T.A.T.E.Premathilaka', designation: 'Pro. Clerk 1', order: 3 }
    ],
    bidders
  };
}

function makeItem(desc, qty, makeModel, unitPrice, totalVat, remarks = '') {
  const q = Number(qty) || 0;
  const up = Number(unitPrice) || 0;
  const tv = Number(totalVat) || 0;
  const te = q * up;
  const ti = te + tv;
  return {
    id: `it_${desc.replace(/\W+/g, '_')}`,
    description: desc,
    qty: String(qty),
    unit: 'Nos',
    makeModel,
    unitPrice: unitPrice ? String(unitPrice) : '',
    totalExcl: te ? String(te) : '',
    totalVat: totalVat ? String(totalVat) : '',
    totalIncl: ti ? String(ti) : '',
    remarks
  };
}

describe('IT Equipment multi-item Print / PDF / DOCX pipeline (Step 3)', () => {
  test('only Name & Address defaults to mergeRows=true; Remarks and Description are item-level', () => {
    const mergedKeys = DEFAULT_IT_COLUMNS.filter((c) => c.mergeRows).map((c) => c.key);
    expect(mergedKeys).toEqual(['bidder_name_address']);

    const rows = buildItemRows([
      { name: 'Bidder One', address: 'Colombo 01', items: [makeItem('PC', 2, 'Dell', 100000, 36000, 'PC remark')] },
      {
        name: 'Bidder Two',
        address: 'Colombo 02',
        remarks: 'Legacy bidder remark',
        items: [
          makeItem('Laptop', 1, 'HP', 200000, 36000),
          makeItem('Monitor', 2, 'LG', 50000, 18000, 'Monitor 3yr warranty'),
          makeItem('Printer', 1, 'Canon', 80000, 14400, 'In stock')
        ]
      },
      { name: 'Bidder Three', address: 'Kandy', items: [] },
      {
        name: 'Bidder Four',
        address: 'Galle',
        items: [
          makeItem('Switch', 3, 'Cisco', 40000, 21600, 'Rack mount'),
          makeItem('UPS', 4, 'APC', 25000, 18000, 'Batteries incl')
        ]
      }
    ]);

    expect(rows).toHaveLength(7);
    expect(rows[0]).toMatchObject({ bidderIndex: 0, itemIndex: 0, isFirstOfBlock: true, isLastOfBlock: true, blockSize: 1 });
    expect(rows[1]).toMatchObject({ bidderIndex: 1, itemIndex: 0, isFirstOfBlock: true, isLastOfBlock: false, blockSize: 3 });
    expect(rows[2]).toMatchObject({ bidderIndex: 1, itemIndex: 1, isFirstOfBlock: false, isLastOfBlock: false, blockSize: 3 });
    expect(rows[3]).toMatchObject({ bidderIndex: 1, itemIndex: 2, isFirstOfBlock: false, isLastOfBlock: true, blockSize: 3 });

    // Item-level remarks: legacy remark lands on row 0 of Bidder Two, later rows have their own remarks
    expect(rows[1].cells.remarks).toBe('Legacy bidder remark');
    expect(rows[2].cells.remarks).toBe('Monitor 3yr warranty');
    expect(rows[3].cells.remarks).toBe('In stock');
    expect(rows[5].cells.remarks).toBe('Rack mount');
    expect(rows[6].cells.remarks).toBe('Batteries incl');

    // Money formatted cleanly straight from typed fields (no auto calculation overwriting typed totals)
    const untypedTotals = buildItemRows([
      {
        name: 'Manual Check',
        items: [
          {
            id: 'm1',
            description: 'Server',
            qty: '2',
            unit: 'Nos',
            makeModel: 'Dell R750',
            unitPrice: '500000',
            totalExcl: '',
            totalVat: '180000',
            totalIncl: ''
          }
        ]
      }
    ]);
    expect(untypedTotals[0].cells.unit_price_no_vat).toBe('500,000.00');
    expect(untypedTotals[0].cells.total_price_no_vat).toBe('');
    expect(untypedTotals[0].cells.total_vat).toBe('180,000.00');
    expect(untypedTotals[0].cells.total_price_with_vat).toBe('');

    // Legacy flat migration moves bidder.remarks -> items[0].remarks without recomputing totals
    const legacy = migrateLegacyItBidder(
      { nameAndAddress: 'Legacy Co', makeModel: 'Lenovo', unitPriceWithoutVat: '50000', remarks: 'Old flat remark' },
      { description: 'PC', qty: '2', unit: 'Nos' }
    );
    expect(legacy.items).toHaveLength(1);
    expect(legacy.items[0].remarks).toBe('Old flat remark');

    // Max 10 items per bidder enforced
    const twelveItems = Array.from({ length: 12 }, (_, idx) => makeItem(`Item ${idx + 1}`, 1, 'X', 1000, 0));
    const capped = buildItemRows([{ name: 'Big Bidder', items: twelveItems }]);
    expect(capped).toHaveLength(IT_MAX_ITEMS_PER_BIDDER);
    expect(capped[0].blockSize).toBe(10);
  });

  test('generateOpeningSheetDocx merges ONLY Name & Address across item rows and puts per-item Remarks in every row', async () => {
    const data = makeSampleSheetData([
      {
        name: 'Tech Solutions (Pvt) Ltd',
        address: 'No 10, Galle Road, Colombo 03',
        items: [
          makeItem('Desktop Computer', 2, 'Dell OptiPlex 7010', 250000, 90000, 'Ex-stock'),
          makeItem('Laptop Computer', 3, 'HP EliteBook 840', 300000, 162000, '1 week delivery'),
          makeItem('24-inch Monitor', 4, 'Dell P2422H', 65000, 46800, '3 yr warranty')
        ]
      },
      {
        name: 'NextGen IT',
        address: 'Kandy',
        items: [makeItem('Network Switch', 5, 'Cisco CBS250', 80000, 72000, 'Ready')]
      },
      {
        name: 'Apex Systems',
        address: 'Galle',
        items: [
          makeItem('Laser Printer', 2, 'HP LaserJet Pro', 95000, 34200, 'Original toner'),
          makeItem('UPS 1.5kVA', 6, 'APC Back-UPS', 42000, 45360, '2 yr warranty')
        ]
      }
    ]);

    const buf = await generateOpeningSheetDocx(data);
    expect(Buffer.isBuffer(buf)).toBe(true);

    const zip = await JSZip.loadAsync(buf);
    const docXml = await zip.file('word/document.xml').async('string');

    expect(IT_PRINTABLE_WIDTH_DXA).toBe(15704);
    expect(docXml).toContain('<w:tblLayout w:type="fixed"/>');
    // 2 multi-item blocks -> 2 restarts (Name & Address col only), 3 continuation cells (2 on 3-item block + 1 on 2-item block)
    expect(docXml.match(/<w:vMerge w:val="restart"\/>/g)).toHaveLength(2);
    expect(docXml.match(/<w:vMerge(?:\s+w:val="continue")?\s*\/>/g)).toHaveLength(3);
    expect(docXml).toContain('Ex-stock');
    expect(docXml).toContain('1 week delivery');
    expect(docXml).toContain('3 yr warranty');
    expect(docXml).toContain('Original toner');
    expect(docXml).toContain('2 yr warranty');
    expect(docXml).toContain('BOC OFFICIALS');
    expect(docXml).not.toContain('NaN');
  });

  test('generateOpeningSheetPdf produces 1 A4 landscape page for 5x1, 3+1+2, and 5x3 cases', async () => {
    const fiveByOne = makeSampleSheetData(
      Array.from({ length: 5 }, (_, idx) => ({
        name: `Bidder ${idx + 1} (Pvt) Ltd`,
        address: `Colombo 0${idx + 1}`,
        items: [makeItem('Desktop Computer', 4, `Model ${idx + 1}`, 220000, 158400, `Remark ${idx + 1}`)]
      }))
    );

    const mixed312 = makeSampleSheetData([
      {
        name: 'Tech Solutions (Pvt) Ltd',
        address: 'Colombo 03',
        items: [
          makeItem('Desktop Computer', 2, 'Dell OptiPlex', 250000, 90000, 'Row 1 remark'),
          makeItem('Laptop Computer', 3, 'HP EliteBook', 300000, 162000, 'Row 2 remark'),
          makeItem('Monitor', 4, 'Dell 24"', 65000, 46800, 'Row 3 remark')
        ]
      },
      {
        name: 'NextGen IT',
        address: 'Kandy',
        items: [makeItem('Switch', 5, 'Cisco', 80000, 72000, 'Kandy stock')]
      },
      {
        name: 'Apex Systems',
        address: 'Galle',
        items: [
          makeItem('Printer', 2, 'HP', 95000, 34200, 'Galle delivery'),
          makeItem('UPS', 6, 'APC', 42000, 45360, '2yr batt')
        ]
      }
    ]);

    const fiveByThree = makeSampleSheetData(
      Array.from({ length: 5 }, (_, bIdx) => ({
        name: `Enterprise Bidder ${bIdx + 1}`,
        address: `Street ${bIdx + 1}, Colombo`,
        items: [
          makeItem('Desktop Computer', 4, `OptiPlex-${bIdx}`, 250000, 180000, `R${bIdx + 1}-1`),
          makeItem('Laptop Workstation', 2, `ZBook-${bIdx}`, 350000, 126000, `R${bIdx + 1}-2`),
          makeItem('Laser Multifunction Printer', 1, `MFP-${bIdx}`, 120000, 21600, `R${bIdx + 1}-3`)
        ]
      }))
    );

    for (const sample of [fiveByOne, mixed312, fiveByThree]) {
      const pdfBuf = await generateOpeningSheetPdf(sample);
      expect(Buffer.isBuffer(pdfBuf)).toBe(true);
      expect(pdfBuf.slice(0, 4).toString()).toBe('%PDF');
      expect(countPdfPages(pdfBuf)).toBe(1);
    }
  });
});
