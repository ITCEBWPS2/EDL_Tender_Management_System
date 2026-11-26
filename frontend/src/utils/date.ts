/**
 * Date utility helpers for EDL Tender Management System.
 *
 * Rules:
 * - API and storage standard: ISO format `YYYY-MM-DD`
 * - Display and UI standard: `DD/MM/YYYY`
 * - Safe from timezone shifting: does not use `new Date("YYYY-MM-DD").toISOString()`
 *   which shifts dates backward in timezones like UTC+5:30.
 */

/**
 * Format an ISO string, Date object, or timestamp to `dd/mm/yyyy`.
 * Returns fallback (default `—`) if date is empty or invalid.
 */
export function formatDate(
  value: string | Date | number | null | undefined,
  fallback = '—'
): string {
  if (!value) return fallback;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallback;

    // Fast check for YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss
    const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const [, y, m, d] = isoMatch;
      return `${d}/${m}/${y}`;
    }

    // Check if already in DD/MM/YYYY
    const ddmmyyyyMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (ddmmyyyyMatch) {
      return trimmed;
    }

    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      const day = String(parsed.getDate()).padStart(2, '0');
      const month = String(parsed.getMonth() + 1).padStart(2, '0');
      const year = parsed.getFullYear();
      return `${day}/${month}/${year}`;
    }
    return fallback;
  }

  if (value instanceof Date) {
    if (isNaN(value.getTime())) return fallback;
    const day = String(value.getDate()).padStart(2, '0');
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const year = value.getFullYear();
    return `${day}/${month}/${year}`;
  }

  if (typeof value === 'number') {
    const parsed = new Date(value);
    if (isNaN(parsed.getTime())) return fallback;
    const day = String(parsed.getDate()).padStart(2, '0');
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const year = parsed.getFullYear();
    return `${day}/${month}/${year}`;
  }

  return fallback;
}

/**
 * Convert an ISO string (`YYYY-MM-DD` or full ISO) to `DD/MM/YYYY`.
 * Empty if invalid or blank.
 */
export function isoToDisplayDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const trimmed = String(iso).trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, y, m, d] = match;
    return `${d}/${m}/${y}`;
  }
  return '';
}

/**
 * Convert a user typed `DD/MM/YYYY` string into `YYYY-MM-DD` for APIs.
 * Returns null if incomplete or invalid.
 */
export function displayToIsoDate(display: string | null | undefined): string | null {
  if (!display) return null;
  const trimmed = display.trim();
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;

  const d = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const y = parseInt(match[3], 10);

  if (!isValidDate(d, m, y)) return null;

  const dd = String(d).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  return `${y}-${mm}-${dd}`;
}

/**
 * Validate day, month, year numerically (including leap years, days per month).
 */
export function isValidDate(day: number, month: number, year: number): boolean {
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;

  const daysInMonth = [
    31,
    (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31
  ];

  return day >= 1 && day <= daysInMonth[month - 1];
}

/**
 * Parse an ISO `YYYY-MM-DD` string into local Date components without timezone shifting.
 */
export function parseIsoToLocalDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const match = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const [, y, m, d] = match;
  return new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
}

/**
 * Format a local Date object into `YYYY-MM-DD` without timezone shifting.
 */
export function formatLocalDateToIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
