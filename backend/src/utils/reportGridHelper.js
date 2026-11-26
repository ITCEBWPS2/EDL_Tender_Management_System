/**
 * Report Grid Helper
 * Provides helper functions for formatting Excel reports.
 */

/**
 * Applies thin black borders to every cell in a rectangular range on a worksheet.
 *
 * @param {object} worksheet - ExcelJS Worksheet
 * @param {number} startRow - 1-based start row index
 * @param {number} endRow - 1-based end row index
 * @param {number} startCol - 1-based start column index
 * @param {number} endCol - 1-based end column index
 */
function applyFullExcelBorders(worksheet, startRow, endRow, startCol, endCol) {
  if (!worksheet) return;
  const thinBlack = { style: 'thin', color: { argb: 'FF000000' } };
  const allBorders = {
    top: thinBlack,
    bottom: thinBlack,
    left: thinBlack,
    right: thinBlack
  };

  for (let r = startRow; r <= endRow; r++) {
    const row = worksheet.getRow(r);
    for (let c = startCol; c <= endCol; c++) {
      const cell = row.getCell(c);
      cell.border = { ...cell.border, ...allBorders };
    }
  }
}

module.exports = {
  applyFullExcelBorders
};

