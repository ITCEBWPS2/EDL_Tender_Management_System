const parseNum = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/,/g, '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export interface JanitorialTotals {
  d: string;
  e: string;
  f: string;
  g: string;
  totalPerYear: string;
}

/**
 * Pure calculation for Janitorial Services Opening Sheet:
 *   f = d + e
 *   I = (f + g) * 12
 * Returns empty strings for f and I when both e and g are empty (unless a legacy
 * totalPerYearWithVat was explicitly stored).
 */
export const calcJanitorialTotals = (bidder: any): JanitorialTotals => {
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

  const dStr = d !== null ? String(Math.round(d * 100) / 100) : '';
  const eStr = e !== null ? String(Math.round(e * 100) / 100) : '';
  const gStr = g !== null ? String(Math.round(g * 100) / 100) : '';

  if (e === null && g === null) {
    return {
      d: dStr,
      e: '',
      f: '',
      g: '',
      totalPerYear: legacyYear !== null ? String(Math.round(legacyYear * 100) / 100) : ''
    };
  }

  const fVal = Math.round(((d ?? 0) + (e ?? 0)) * 100) / 100;
  const iVal = Math.round((fVal + (g ?? 0)) * 12 * 100) / 100;

  return {
    d: dStr,
    e: eStr,
    f: String(fVal),
    g: gStr,
    totalPerYear: String(iVal)
  };
};
