/**
 * Shared normalization for Opening Sheet "Duplicate" / "Duplicate Received" values.
 * Canonical stored values are "", "Yes", or "No".
 */

const YES_ALIASES = new Set(['yes', 'y', 'true', '1', 'received', 'ok']);
const NO_ALIASES = new Set(['no', 'n', 'false', '0']);

export function normalizeDuplicateValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value === true) return 'Yes';
  if (value === false) return 'No';

  const trimmed = String(value).trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();
  if (YES_ALIASES.has(lower)) return 'Yes';
  if (NO_ALIASES.has(lower)) return 'No';

  return trimmed;
}

export function isStandardDuplicateValue(value: string): boolean {
  return value === '' || value === 'Yes' || value === 'No';
}
