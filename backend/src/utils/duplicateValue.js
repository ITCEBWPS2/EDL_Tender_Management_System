/**
 * Shared normalization and validation for Opening Sheet "Duplicate" / "Duplicate Received" values.
 * Canonical stored values are "", "Yes", or "No".
 * Legacy free-text values are normalized where unambiguous, or preserved as-is if unrecognized.
 */

const YES_ALIASES = new Set(['yes', 'y', 'true', '1', 'received', 'ok']);
const NO_ALIASES = new Set(['no', 'n', 'false', '0']);

function normalizeDuplicateValue(value) {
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

function isStandardDuplicateValue(value) {
  return value === '' || value === 'Yes' || value === 'No';
}

module.exports = {
  normalizeDuplicateValue,
  isStandardDuplicateValue
};
