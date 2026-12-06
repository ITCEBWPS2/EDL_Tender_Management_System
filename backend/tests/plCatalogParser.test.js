const { parseCatalogLines, parseCatalogPdf } = require('../src/utils/plCatalogParser');

describe('plCatalogParser', () => {
  it('parses 3-line blocks into plCode, plCodeDisplay, description, unit, and price', () => {
    const lines = [
      'Price List of Materials - 2026',
      ' A 02 12 2     garbled sinhala text     66,977.00',
      'tamil garbled text',
      'Poles - R.C.   8.3 m 500kg    No.',
      ' A 04 04 2     garbled sinhala text     102,391.00',
      'tamil garbled text',
      'Poles - Concrete Pre-Stressed 9m 500kg    No.',
    ];

    const result = parseCatalogLines(lines);
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toMatchObject({
      plCode: 'A02122',
      plCodeDisplay: 'A 02 12 2',
      category: 'A',
      description: 'Poles - R.C. 8.3 m 500kg',
      unit: 'No.',
      price: 66977,
      warning: '',
    });
    expect(result.rows[1]).toMatchObject({
      plCode: 'A04042',
      plCodeDisplay: 'A 04 04 2',
      category: 'A',
      description: 'Poles - Concrete Pre-Stressed 9m 500kg',
      unit: 'No.',
      price: 102391,
      warning: '',
    });
  });

  it('flags garbled English descriptions with a warning and keeps last duplicate', () => {
    const lines = [
      ' B 01 02 3   sinhala   1,250.50',
      'tamil',
      'nghUs; garbled text No.',
      ' B 01 02 3   sinhala   1,300.00',
      'tamil',
      'Stay Wire 7/12 SWG kg',
    ];

    const result = parseCatalogLines(lines);
    expect(result.rows).toHaveLength(1);
    expect(result.duplicateCount).toBe(1);
    expect(result.rows[0].price).toBe(1300);
    expect(result.rows[0].warning).toContain('duplicate PL code');
  });

  it('rejects PDFs that do not have enough price list rows', async () => {
    // Minimal invalid/empty PDF buffer or mock
    await expect(parseCatalogPdf(Buffer.from('%PDF-1.4\n%%EOF'))).rejects.toThrow();
  });
});
