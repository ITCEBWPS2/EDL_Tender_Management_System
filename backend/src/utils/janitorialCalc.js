const parseNum = (v) => {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/,/g, '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const formatWithCommas = (n) => {
  if (n === null || n === undefined || !Number.isFinite(n)) return '';
  const rounded = Math.round(n * 100) / 100;
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 2 });
};

/**
 * Pure calculation for Janitorial Services Opening Sheet:
 *   f = d + e
 *   I = (f + g) * 12
 */
function calcJanitorialTotals(bidder) {
  const row = bidder && typeof bidder === 'object' ? bidder : {};
  const vals = row.values && typeof row.values === 'object' ? row.values : {};

  const dRaw = vals.pricePerMonthExclVat ?? row.pricePerMonthExclVat;
  const eRaw = vals.materialsPricePerMonth ?? row.materialsPricePerMonth;
  const gRaw = vals.vatPerMonth ?? row.vatPerMonth;
  const legacyYearRaw = vals.totalPricePerYearWithVat ?? vals.totalPerYearWithVat ?? row.totalPricePerYearWithVat ?? row.totalPerYearWithVat;

  const d = parseNum(dRaw);
  const e = parseNum(eRaw);
  const g = parseNum(gRaw);
  const legacyYear = parseNum(legacyYearRaw);

  if (e === null && g === null) {
    return {
      d: formatWithCommas(d),
      e: '',
      f: '',
      g: '',
      totalPerYear: formatWithCommas(legacyYear)
    };
  }

  const fVal = Math.round(((d ?? 0) + (e ?? 0)) * 100) / 100;
  const iVal = Math.round((fVal + (g ?? 0)) * 12 * 100) / 100;

  return {
    d: formatWithCommas(d),
    e: formatWithCommas(e),
    f: formatWithCommas(fVal),
    g: formatWithCommas(g),
    totalPerYear: formatWithCommas(iVal)
  };
}

module.exports = { calcJanitorialTotals };
