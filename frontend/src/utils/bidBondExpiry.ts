/**
 * Shared Bid Bond Expiry date parsing, comparison, and print-formatting helpers.
 * Uses local/string date parts only (no timezone shifts).
 */

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Parses common date formats (yyyy-MM-dd, yyyy.MM.dd, yyyy/MM/dd, dd/MM/yyyy, dd.MM.yyyy, dd-MM-yyyy)
 * into canonical ISO "yyyy-MM-dd". Returns "" for empty input, or null for unparsable/invalid dates.
 */
export function parseBidBondExpiryToIso(raw?: string | null): string | null {
  if (raw === null || raw === undefined) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';

  // yyyy-MM-dd or yyyy.MM.dd or yyyy/MM/dd
  let m = trimmed.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (!isValidCalendarDate(y, mo, d)) return null;
    return `${y}-${pad2(mo)}-${pad2(d)}`;
  }

  // dd/MM/yyyy or dd.MM.yyyy or dd-MM-yyyy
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

/**
 * Formats a Bid Bond Expiry value for printed output (live preview, Print, Word, PDF):
 * - Civil BOQ ("civil_boq_numbered", "civil_boq_named") uses "yyyy.MM.dd" (matching its opening date line).
 * - All other templates use "dd.MM.yyyy" (matching their opening date line).
 * - Unparsable legacy free text is returned unchanged.
 */
export function formatBidBondExpiryForPrint(raw?: string | null, sheetType?: string): string {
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

/**
 * Extracts "yyyy-MM-dd" from an openingDate value (ISO string or Date) without timezone shift.
 */
export function extractOpeningIsoDate(openingDate: unknown): string {
  if (!openingDate) return '';
  if (typeof openingDate === 'string') {
    const m = openingDate.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
    return parseBidBondExpiryToIso(openingDate) || '';
  }
  if (openingDate instanceof Date && !Number.isNaN(openingDate.getTime())) {
    return `${openingDate.getFullYear()}-${pad2(openingDate.getMonth() + 1)}-${pad2(openingDate.getDate())}`;
  }
  return '';
}

export function isExpiryBeforeOpeningDate(expiryIso: string, openingDate: unknown): boolean {
  if (!expiryIso) return false;
  const openingIso = extractOpeningIsoDate(openingDate);
  if (!openingIso) return false;
  return expiryIso < openingIso;
}
