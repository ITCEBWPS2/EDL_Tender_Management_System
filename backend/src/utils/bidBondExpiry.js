/**
 * Shared Bid Bond Expiry date parsing and print-formatting for backend Word & PDF exports.
 * Mirrors frontend/src/utils/bidBondExpiry.ts.
 */

function isValidCalendarDate(year, month, day) {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function parseBidBondExpiryToIso(raw) {
  if (raw === null || raw === undefined) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';

  let m = trimmed.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (!isValidCalendarDate(y, mo, d)) return null;
    return `${y}-${pad2(mo)}-${pad2(d)}`;
  }

  m = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (!isValidCalendarDate(y, mo, d)) return null;
    return `${y}-${pad2(mo)}-${pad2(d)}`;
  }

  return null;
}

function formatBidBondExpiryForPrint(raw, sheetType) {
  if (raw === null || raw === undefined) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';

  const iso = parseBidBondExpiryToIso(trimmed);
  if (!iso) {
    return trimmed;
  }

  const [y, m, d] = iso.split('-');
  if (sheetType === 'civil_boq_numbered' || sheetType === 'civil_boq_named') {
    return `${y}.${m}.${d}`;
  }
  return `${d}.${m}.${y}`;
}

module.exports = {
  parseBidBondExpiryToIso,
  formatBidBondExpiryForPrint
};
