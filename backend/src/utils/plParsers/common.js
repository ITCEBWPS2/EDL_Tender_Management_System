const { normalizePlCode, formatPlCodeDisplay, PL_CODE_REGEX } = require('../plCodeRule');

const CODE_HEADERS = ['pl code', 'plcode', 'code', 'code no', 'item code', 'pl_code'];
const DESC_HEADERS = ['description', 'item', 'item description', 'desc', 'material description'];
const UNIT_HEADERS = ['unit', 'uom', 'u.o.m'];
const PRICE_HEADERS = ['price', 'unit price', 'price (rs.)', 'price (rs)', 'rate', 'amount'];

function matchHeader(cell, candidates) {
  const norm = String(cell || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return candidates.includes(norm);
}

/**
 * Auto-detect header row index and column mapping from a 2D array of cells.
 * @param {Array<Array<any>>} matrix
 */
function detectHeaderMapping(matrix) {
  const maxScan = Math.min(matrix.length, 15);
  for (let r = 0; r < maxScan; r++) {
    const row = matrix[r] || [];
    let codeCol = -1;
    let descCol = -1;
    let unitCol = -1;
    let priceCol = -1;

    for (let c = 0; c < row.length; c++) {
      const val = row[c];
      if (codeCol === -1 && matchHeader(val, CODE_HEADERS)) codeCol = c;
      else if (descCol === -1 && matchHeader(val, DESC_HEADERS)) descCol = c;
      else if (unitCol === -1 && matchHeader(val, UNIT_HEADERS)) unitCol = c;
      else if (priceCol === -1 && matchHeader(val, PRICE_HEADERS)) priceCol = c;
    }

    if (codeCol !== -1 && (descCol !== -1 || priceCol !== -1)) {
      return { headerRowIndex: r, codeCol, descCol, unitCol, priceCol };
    }
  }
  return null;
}

function parsePriceValue(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const cleaned = String(raw).replace(/,/g, '').replace(/[^\d.-]/g, '').trim();
  if (!cleaned) return null;
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Normalize raw rows from tabular parsers (Excel / CSV / Word table).
 * @param {Array<{ rawCode: any, description: any, unit: any, price: any }>} rawRows
 */
function normalizeTabularRows(rawRows) {
  const byCode = new Map();
  let skipped = 0;
  let duplicateCount = 0;

  for (const item of rawRows) {
    const rawCodeStr = String(item.rawCode || '').trim();
    const rawDescStr = String(item.description || '').replace(/\s+/g, ' ').trim();
    if (!rawCodeStr && !rawDescStr) {
      continue; // ignore completely empty rows
    }

    const code = normalizePlCode(rawCodeStr);
    if (!PL_CODE_REGEX.test(code)) {
      skipped += 1;
      continue;
    }

    const warnings = [];
    if (byCode.has(code)) {
      duplicateCount += 1;
      warnings.push('Duplicate PL code in file (kept latest)');
    }

    const price = parsePriceValue(item.price);
    byCode.set(code, {
      plCode: code,
      plCodeDisplay: formatPlCodeDisplay(code),
      category: code.charAt(0),
      description: rawDescStr || formatPlCodeDisplay(code),
      unit: String(item.unit || '').trim(),
      price,
      warning: warnings.join('; '),
      warnings,
    });
  }

  return {
    rows: Array.from(byCode.values()),
    skipped,
    duplicateCount,
  };
}

module.exports = {
  detectHeaderMapping,
  parsePriceValue,
  normalizeTabularRows,
};
