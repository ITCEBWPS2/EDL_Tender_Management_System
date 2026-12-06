const XLSX = require('xlsx');
const { Document, Packer, Paragraph, Table, TableRow, TableCell } = require('docx');
const { parsePlFile } = require('../src/utils/plParsers');

describe('plParsers (Excel, CSV, Word)', () => {
  it('parses an .xlsx file with header auto-detection and space-normalized codes', async () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['PL Code', 'Item Description', 'UOM', 'Price (Rs.)'],
      ['A 02 12 2', 'Poles - R.C. 8.3 m 500kg', 'No.', '66,977.00'],
      ['invalid-code', 'Should be skipped', 'No.', '100'],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const res = await parsePlFile(buf, 'test_list(1).xlsx');
    expect(res.fileType).toBe('Excel');
    expect(res.rows).toHaveLength(1);
    expect(res.skipped).toBe(1);
    expect(res.rows[0]).toMatchObject({
      plCode: 'A02122',
      plCodeDisplay: 'A 02 12 2',
      description: 'Poles - R.C. 8.3 m 500kg',
      unit: 'No.',
      price: 66977,
    });
  });

  it('parses a .csv file', async () => {
    const csv = 'Code,Description,Unit,Rate\nA04042,"Poles - Concrete Pre-Stressed 9m 500kg",No.,"102,391.00"\n';
    const buf = Buffer.from(csv, 'utf8');

    const res = await parsePlFile(buf, 'materials.csv');
    expect(res.fileType).toBe('CSV');
    expect(res.rows).toHaveLength(1);
    expect(res.rows[0]).toMatchObject({
      plCode: 'A04042',
      plCodeDisplay: 'A 04 04 2',
      price: 102391,
    });
  });

  it('parses a .docx file with a PL code table', async () => {
    const doc = new Document({
      sections: [
        {
          children: [
            new Table({
              rows: [
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph('PL Code')] }),
                    new TableCell({ children: [new Paragraph('Description')] }),
                    new TableCell({ children: [new Paragraph('Unit')] }),
                    new TableCell({ children: [new Paragraph('Price')] }),
                  ],
                }),
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph('B 01 02 3')] }),
                    new TableCell({ children: [new Paragraph('Stay Wire 7/12 SWG')] }),
                    new TableCell({ children: [new Paragraph('kg')] }),
                    new TableCell({ children: [new Paragraph('1,300.00')] }),
                  ],
                }),
              ],
            }),
          ],
        },
      ],
    });
    const buf = await Packer.toBuffer(doc);

    const res = await parsePlFile(buf, 'catalog.docx');
    expect(res.fileType).toBe('Word');
    expect(res.rows).toHaveLength(1);
    expect(res.rows[0]).toMatchObject({
      plCode: 'B01023',
      plCodeDisplay: 'B 01 02 3',
      description: 'Stay Wire 7/12 SWG',
      unit: 'kg',
      price: 1300,
    });
  });
});
