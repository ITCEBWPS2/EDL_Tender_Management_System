/**
 - Shared money/amount formatting for backend Word (.docx) and PDF exports.
 - Mirrors frontend/src/utils/amountFormat.ts.
 */

function parseRawAmount(input) {
  if (!input) return '';
  const withoutCurrency = String(input).replace(/^\s*(?:Rs\.?|LKR)\s*/i, '');
  const cleaned = withoutCurrency.replace(/[^0-9.]/g, '');
  if (!cleaned) return '';

  const firstDot = cleaned.indexOf('.');
  if (firstDot !== -1) {
    const intRaw = cleaned.slice(0, firstDot);
    const decRaw = cleaned.slice(firstDot + 1).replace(/\./g, '').slice(0, 2);
    const intNorm = intRaw === '' ? '0' : intRaw.replace(/^0+(?=\d)/, '');
    return `${intNorm}.${decRaw}`;
  }

  return cleaned.replace(/^0+(?=\d)/, '');
}

function formatAmount(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.trim() === '') return '';

  const match = str.match(/^(\s*(?:Rs\.?\s*)?)([\d,]+(?:\.\d*)?|\.\d+)(\s*\/-\s*)?$/i);
  if (!match) return str;

  const prefix = match[1] || '';
  const core = match[2] || '';
  const suffix = match[3] || '';

  const rawCore = parseRawAmount(core);
  if (!rawCore) return str;

  const dotIdx = rawCore.indexOf('.');
  const intPart = dotIdx === -1 ? rawCore : rawCore.slice(0, dotIdx);
  const decPart = dotIdx === -1 ? null : rawCore.slice(dotIdx + 1);

  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formattedCore = decPart !== null ? `${groupedInt}.${decPart}` : groupedInt;

  return `${prefix}${formattedCore}${suffix}`;
}

/**
 - Formats a numeric money value with Western thousands separators and exactly
 - 2 decimal places (e.g. 123000000 -> "123,000,000.00", -1250.5 -> "-1,250.50").
 - Returns "" for null/undefined/empty/NaN (never "NaN" or "0.00" for blank).
 */
function formatMoneyFixed2(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '';
    return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const rawStr = String(value).trim();
  if (!rawStr) return '';
  const cleaned = rawStr
      .replace(/^\s*(?:Rs\.?|LKR)\s*/i, '')
      .replace(/\s*\/-\s*$/, '')
      .replace(/,/g, '')
      .trim();
  if (!cleaned || cleaned === '-' || cleaned === '.') return '';
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned)) {
    return rawStr.toLowerCase() === 'nan' ? '' : rawStr;
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return '';
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 - Resolves the stored value for a Security Services merged total row:
 - - Row B (rowIdx === 1): totalRowB or legacy row_1_total
 - - Row D (rowIdx === 3): totalRowD or legacy row_3_total
 */
function resolveSecurityMergedTotal(bidder, rowIdx) {
  if (!bidder || typeof bidder !== 'object') return '';
  const candidateKeys = [];
  if (rowIdx === 1) {
    candidateKeys.push('totalRowB', 'row_1_total');
  } else if (rowIdx === 3) {
    candidateKeys.push('totalRowD', 'row_3_total');
  }
  candidateKeys.push(`row_${rowIdx}_total`);

  for (const key of candidateKeys) {
    const vVal = bidder.values && bidder.values[key];
    if (vVal !== undefined && vVal !== null && String(vVal).trim() !== '') {
      return vVal;
    }
    const topVal = bidder[key];
    if (topVal !== undefined && topVal !== null && String(topVal).trim() !== '') {
      return topVal;
    }
  }
  return '';
}

const { formatBidBondExpiryForPrint } = require('./bidBondExpiry');

const EXPIRY_FIELD_KEYS = [
  'bidBondExpiredOn',
  'bidBondExpieredOn',
  'bidBondExpierdOn',
  'bidBondExpiredDate',
  'bidBondExpiry'
];

const CURRENCY_FIELD_KEYS = [
  'monthlyRental', 'quotedPrice',
  'capitalCost', 'runningCost', 'bidPrices2000km',
  'ratesShiftWithoutFirearms', 'priceC', 'totalCostExclVat', 'vatComponent',
  'rateWithComm', 'rateWithoutComm', 'pricePerMonthExclVat', 'totalPerYearWithVat',
  'unitPriceWithoutVat', 'totalPriceWithoutVat', 'totalVat', 'totalPriceWithVat',
  'unitPrice', 'totalExcl', 'totalIncl',
  'unitExFactoryPrice', 'totalExFactoryPrice', 'transportCharges',
  'priceExclVat', 'priceInclVat',
  'unitPriceFigures', 'totalWithoutVat', 'totalWithVat',
  'totalRowB', 'totalRowD', 'row_1_total', 'row_3_total'
];

function isCurrencyColumnHeader(header) {
  const lower = String(header || '').toLowerCase();
  return lower.includes('rental') || lower.includes('price') || lower.includes('amount') || lower.includes('cost');
}

/**
 - Returns a shallow-cloned opening sheet payload with all money/amount values
 - formatted with western thousand separators for Word (.docx) and PDF export.
 */
function formatOpeningSheetAmountsForExport(data = {}) {
  if (!data || typeof data !== 'object') return data;
  const cloned = { ...data };

  if (cloned.bidSecurityAmount !== undefined && cloned.bidSecurityAmount !== null) {
    cloned.bidSecurityAmount = formatAmount(cloned.bidSecurityAmount);
  }

  const columns = Array.isArray(cloned.tableColumns) ? cloned.tableColumns : [];
  const currencyColIndices = columns
      .map((col, idx) => (isCurrencyColumnHeader(col) ? idx : -1))
      .filter((idx) => idx !== -1);

  if (Array.isArray(cloned.bidders)) {
    cloned.bidders = cloned.bidders.map((b) => {
      if (!b || typeof b !== 'object' || Array.isArray(b)) return b;
      const nb = { ...b };

      for (const key of CURRENCY_FIELD_KEYS) {
        if (nb[key] !== undefined && nb[key] !== null && nb[key] !== '') {
          nb[key] = formatAmount(nb[key]);
        }
      }
      for (const key of EXPIRY_FIELD_KEYS) {
        if (nb[key] !== undefined && nb[key] !== null && nb[key] !== '') {
          nb[key] = formatBidBondExpiryForPrint(nb[key], cloned.sheetType);
        }
      }

      if (nb.values && typeof nb.values === 'object') {
        const nv = { ...nb.values };
        for (const key of CURRENCY_FIELD_KEYS) {
          if (nv[key] !== undefined && nv[key] !== null && nv[key] !== '') {
            nv[key] = formatAmount(nv[key]);
          }
        }
        for (const key of EXPIRY_FIELD_KEYS) {
          if (nv[key] !== undefined && nv[key] !== null && nv[key] !== '') {
            nv[key] = formatBidBondExpiryForPrint(nv[key], cloned.sheetType);
          }
        }
        for (const cIdx of currencyColIndices) {
          const colKey = `col_${cIdx}`;
          if (nv[colKey] !== undefined && nv[colKey] !== null && nv[colKey] !== '') {
            nv[colKey] = formatAmount(nv[colKey]);
          }
        }
        nb.values = nv;
      }

      if (nb.amounts && typeof nb.amounts === 'object') {
        const na = { ...nb.amounts };
        for (const [k, v] of Object.entries(na)) {
          if (v !== undefined && v !== null && v !== '') {
            na[k] = formatAmount(v);
          }
        }
        nb.amounts = na;
      }

      if (Array.isArray(nb.items)) {
        nb.items = nb.items.map((item) => {
          if (!item || typeof item !== 'object') return item;
          const ni = { ...item };
          for (const key of CURRENCY_FIELD_KEYS) {
            if (ni[key] !== undefined && ni[key] !== null && ni[key] !== '') {
              ni[key] = formatAmount(ni[key]);
            }
          }
          return ni;
        });
      }

      if (Array.isArray(nb.itemValues)) {
        nb.itemValues = nb.itemValues.map((item) => {
          if (!item || typeof item !== 'object') return item;
          const ni = { ...item };
          for (const key of CURRENCY_FIELD_KEYS) {
            if (ni[key] !== undefined && ni[key] !== null && ni[key] !== '') {
              ni[key] = formatAmount(ni[key]);
            }
          }
          return ni;
        });
      }

      return nb;
    });
  }

  return cloned;
}

module.exports = {
  parseRawAmount,
  formatAmount,
  formatMoneyFixed2,
  resolveSecurityMergedTotal,
  formatOpeningSheetAmountsForExport
};