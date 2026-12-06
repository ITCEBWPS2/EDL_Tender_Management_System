const path = require('path');
const { parseCatalogPdf } = require('../plCatalogParser');
const { parseExcelOrCsvBuffer } = require('./excelParser');
const { parseWordBuffer } = require('./wordParser');

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.xlsx', '.xls', '.csv', '.docx']);

function validateMagicBytes(buffer, ext) {
  if (!buffer || buffer.length < 4) {
    return false;
  }
  if (ext === '.pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (ext === '.xlsx' || ext === '.docx') {
    // ZIP archive starts with PK (0x50 0x4B)
    return buffer[0] === 0x50 && buffer[1] === 0x4b;
  }
  if (ext === '.xls') {
    // OLE2 Compound Document starts with D0 CF 11 E0
    return (
      buffer[0] === 0xd0 &&
      buffer[1] === 0xcf &&
      buffer[2] === 0x11 &&
      buffer[3] === 0xe0
    );
  }
  if (ext === '.csv') {
    // CSV is plain text; reject binary files with null bytes in first 512 bytes
    const sample = buffer.subarray(0, Math.min(buffer.length, 512));
    return !sample.includes(0x00);
  }
  return false;
}

/**
 * Common interface: parsePlFile(buffer, originalName) -> { fileType, rows, skipped, duplicateCount }
 */
async function parsePlFile(buffer, originalName) {
  const ext = path.extname(String(originalName || '')).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    const err = new Error(
      `Unsupported file type "${ext || 'unknown'}". Allowed: PDF, Excel (.xlsx, .xls), CSV, Word (.docx).`
    );
    err.statusCode = 400;
    throw err;
  }

  if (!validateMagicBytes(buffer, ext)) {
    const err = new Error(`Invalid ${ext.toUpperCase()} file (file signature does not match extension).`);
    err.statusCode = 400;
    throw err;
  }

  if (ext === '.pdf') {
    const result = await parseCatalogPdf(buffer);
    return { fileType: 'PDF', ...result };
  }
  if (ext === '.xlsx' || ext === '.xls' || ext === '.csv') {
    const result = parseExcelOrCsvBuffer(buffer);
    return { fileType: ext === '.csv' ? 'CSV' : 'Excel', ...result };
  }
  if (ext === '.docx') {
    const result = await parseWordBuffer(buffer);
    return { fileType: 'Word', ...result };
  }
}

module.exports = {
  ALLOWED_EXTENSIONS,
  validateMagicBytes,
  parsePlFile,
};
