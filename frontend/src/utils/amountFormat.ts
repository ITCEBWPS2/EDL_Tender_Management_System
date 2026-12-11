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

/**
 * Formats a numeric value with Western thousands separators and exactly
 * 2 decimal places (e.g. 123000000 -> "123,000,000.00", -1250.5 -> "-1,250.50").
 * Returns "" for null/undefined/empty/NaN (never "NaN" or "0.00" for blank).
 */
export function formatMoneyFixed2(value: string | number | null | undefined): string {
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
 * Normalizes a numeric input string on blur to a comma-free 2-decimal stored string
 * (e.g. "123,000,000" -> "123000000.00", "98500.5" -> "98500.50", "" -> "").
 */
export function normalizeStoredNumericOnBlur(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const rawStr = String(value).trim();
  if (!rawStr) return '';
  const cleaned = rawStr
    .replace(/^\s*(?:Rs\.?|LKR)\s*/i, '')
    .replace(/\s*\/-\s*$/, '')
    .replace(/,/g, '')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned === '.') return '';
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(cleaned)) return rawStr;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return '';
  return num.toFixed(2);
}

/**
 * Resolves the stored value for a Security Services merged total row:
 * - Row B (rowIdx === 1): totalRowB or legacy row_1_total
 * - Row D (rowIdx === 3): totalRowD or legacy row_3_total
 */
export function resolveSecurityMergedTotal(bidder: any, rowIdx: number): string {
  if (!bidder || typeof bidder !== 'object') return '';
  const candidateKeys: string[] = [];
  if (rowIdx === 1) {
    candidateKeys.push('totalRowB', 'row_1_total');
  } else if (rowIdx === 3) {
    candidateKeys.push('totalRowD', 'row_3_total');
  }
  candidateKeys.push(`row_${rowIdx}_total`);

  for (const key of candidateKeys) {
    const vVal = bidder.values && bidder.values[key];
    if (vVal !== undefined && vVal !== null && String(vVal).trim() !== '') {
      return String(vVal);
    }
    const topVal = bidder[key];
    if (topVal !== undefined && topVal !== null && String(topVal).trim() !== '') {
      return String(topVal);
    }
  }
  return '';
}
