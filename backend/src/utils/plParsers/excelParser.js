const XLSX = require('xlsx');
const { detectHeaderMapping, normalizeTabularRows } = require('./common');

/**
 * Parse .xlsx, .xls, or .csv buffer into normalized PL Code rows.
 * @param {Buffer} buffer
 */
function parseExcelOrCsvBuffer(buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  let matrix = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    if (rows && rows.some((r) => Array.isArray(r) && r.some((c) => String(c).trim() !== ''))) {
      matrix = rows;
      break;
    }
  }

  if (matrix.length === 0) {
    const err = new Error('No PL codes found in this file, check the format or use the template');
    err.statusCode = 400;
    throw err;
  }

  const mapping = detectHeaderMapping(matrix);
  const startRow = mapping ? mapping.headerRowIndex + 1 : 0;
  const codeCol = mapping ? mapping.codeCol : 0;
  const descCol = mapping ? mapping.descCol : 1;
  const unitCol = mapping ? mapping.unitCol : 2;
  const priceCol = mapping ? mapping.priceCol : 3;

  const rawRows = [];
  for (let i = startRow; i < matrix.length; i++) {
    const row = matrix[i] || [];
    rawRows.push({
      rawCode: row[codeCol],
      description: descCol >= 0 ? row[descCol] : '',
      unit: unitCol >= 0 ? row[unitCol] : '',
      price: priceCol >= 0 ? row[priceCol] : '',
    });
  }

  const result = normalizeTabularRows(rawRows);
  if (result.rows.length < 1) {
    const err = new Error('No PL codes found in this file, check the format or use the template');
    err.statusCode = 400;
    throw err;
  }

  return result;
}

module.exports = { parseExcelOrCsvBuffer };
