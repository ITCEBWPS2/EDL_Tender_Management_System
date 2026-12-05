const XLSX = require('xlsx');
const {
  normalizeCommitteeNumber,
  normalizeStaffKey,
  matchStaffMember,
  parseCommitteeExcel
} = require('../src/utils/committeeImportParser');

describe('Committee Import Parser & Normalizers', () => {
  test('normalizes valid, auto-fixed, and invalid committee numbers', () => {
    expect(normalizeCommitteeNumber('WPSII/T/2024/046්')).toMatchObject({
      value: 'WPSII/T/2024/046',
      valid: true
    });
    expect(normalizeCommitteeNumber('WPSII/T2024/140')).toMatchObject({
      value: 'WPSII/T/2024/140',
      valid: true,
      autoFixed: true
    });
    expect(normalizeCommitteeNumber('WPSII/SupReg2024/01-02')).toMatchObject({
      value: 'WPSII/SupReg2024/01-02',
      valid: true
    });
    expect(normalizeCommitteeNumber('WPSII/SupReg2025/01-01(A)')).toMatchObject({
      value: 'WPSII/SupReg2025/01-01(A)',
      valid: true
    });
    expect(normalizeCommitteeNumber('2024/202')).toMatchObject({
      valid: false
    });
  });

  test('normalizes and matches staff name variants to the same staff member', () => {
    const staff = [
      { _id: 's1', name: 'Eng. A.L.A. Dilrukshi' },
      { _id: 's2', name: 'Eng. B.T. Hemamali' },
      { _id: 's3', name: 'Mrs. K.A.D.S. Gayani' }
    ];

    expect(normalizeStaffKey('Eng. A.L.A.Dilrukshi (Civil Engineer CW & B)').key).toBe('ala dilrukshi');
    expect(matchStaffMember('Eng. A.L.A.Dilrukshi (Civil Engineer CW & B)', staff)).toMatchObject({
      staffId: 's1',
      confidence: 'High'
    });
    expect(matchStaffMember('Eng.B.T.Hemamali (EE-Planning)', staff)).toMatchObject({
      staffId: 's2',
      confidence: 'High'
    });
    expect(matchStaffMember('Mrs.K.A.D.S.Gayani (AA-Exp.)', staff)).toMatchObject({
      staffId: 's3',
      confidence: 'High'
    });
  });

  test('parses sample Excel sheet with title row 1 and header row 2', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['', '', '', '', '', 'Pending TEC Report'],
      ['Tender Number', 'Other', 'TEC Chairman', 'Member 1', 'Member 2 (Acc Assistant)'],
      ['WPSII/T/2023/091', '', 'Eng. C. Kandage CE (Con.)', 'Eng. A.L.A.Dilrukshi (Civil Engineer CW & B)', 'Ms. J.H.S. Udayangani- Acc.(Rev.)']
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Pending TEC');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const res = parseCommitteeExcel(buf);
    expect(res.headerRow).toBe(2);
    expect(res.rawRows).toHaveLength(1);
    expect(res.rawRows[0].committeeNumberRaw).toBe('WPSII/T/2023/091');
  });
});
