/**
 * Shared money/amount parsing and western-grouping formatting utilities.
 * Always stores raw unformatted numeric strings (e.g. "1234567.5") and
 * displays western thousand-separated strings (e.g. "1,234,567.5").
 */

/**
 * Strips non-numeric characters (except a single decimal point),
 * limits to at most 2 decimal places, and normalizes leading zeros.
 */
export function parseRawAmount(input: string): string {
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

/**
 * Extracts optional prefix (e.g. "Rs. " or "RS.") and suffix (e.g. "/-")
 * around a numeric core, or returns null if the string is arbitrary free text.
 */
function splitPrefixSuffix(value: string): { prefix: string; core: string; suffix: string } | null {
  const match = value.match(/^(\s*(?:Rs\.?\s*)?)([\d,]+(?:\.\d*)?|\.\d+)(\s*\/-\s*)?$/i);
  if (!match) return null;
  return {
    prefix: match[1] || '',
    core: match[2] || '',
    suffix: match[3] || ''
  };
}

/**
 * Formats a raw or comma-formatted numeric string with western thousand separators
 * (1,000,000). Preserves trailing decimal point during typing and preserves
 * existing "Rs." prefix or "/-" suffix if present.
 * Non-numeric free text is returned unchanged.
 */
export function formatAmount(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.trim() === '') return '';

  const parts = splitPrefixSuffix(str);
  if (!parts) {
    return str;
  }

  const rawCore = parseRawAmount(parts.core);
  if (!rawCore) return str;

  const dotIdx = rawCore.indexOf('.');
  const intPart = dotIdx === -1 ? rawCore : rawCore.slice(0, dotIdx);
  const decPart = dotIdx === -1 ? null : rawCore.slice(dotIdx + 1);

  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formattedCore = decPart !== null ? `${groupedInt}.${decPart}` : groupedInt;

  return `${parts.prefix}${formattedCore}${parts.suffix}`;
}

/**
 * Parses a displayed/pasted string into the raw value to store in state/API.
 * If defaultSuffix (e.g. "/-") or defaultPrefix is provided and the result has digits,
 * keeps that suffix/prefix on the stored raw string (without commas).
 */
export function toStoredRawAmount(
  input: string,
  options?: { defaultPrefix?: string; defaultSuffix?: string }
): string {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';

  const parts = splitPrefixSuffix(trimmed);
  const rawDigits = parts ? parseRawAmount(parts.core) : parseRawAmount(trimmed);
  if (!rawDigits) return '';

  const prefix = parts?.prefix || options?.defaultPrefix || '';
  const suffix = parts?.suffix || options?.defaultSuffix || '';
  return `${prefix}${rawDigits}${suffix}`;
}
