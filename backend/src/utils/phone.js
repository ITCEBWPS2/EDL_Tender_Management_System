/**
 * Sri Lankan phone number normalization helper.
 * normalizeSriLankanPhone(raw) -> { value, status, note }
 * status: 'valid' | 'foreign' | 'invalid' | 'empty'
 */
function normalizeSriLankanPhone(raw) {
  if (raw === null || raw === undefined) {
    return { value: '', status: 'empty', note: '' };
  }
  const original = String(raw).trim();
  if (!original) {
    return { value: '', status: 'empty', note: '' };
  }

  // Remove words like Fax, Tel, Phone, etc., plus spaces, hyphens, dots, parentheses, slashes
  let cleaned = original
    .replace(/\b(fax|tel|telephone|phone|mob|mobile|ext)\b/gi, '')
    .replace(/[\s\-().\/]/g, '')
    .trim();

  if (!cleaned) {
    return { value: '', status: 'invalid', note: original };
  }

  // Starts with '+'
  if (cleaned.startsWith('+')) {
    const rest = cleaned.slice(1);
    if (!/^\d+$/.test(rest)) {
      return { value: '', status: 'invalid', note: original };
    }
    if (rest.startsWith('94')) {
      const local = rest.slice(2);
      if (/^\d{9}$/.test(local)) {
        return { value: `+94${local}`, status: 'valid', note: '' };
      }
      return { value: '', status: 'invalid', note: original };
    }
    // Foreign number (+ followed by another country code, reasonable length 7..15)
    if (rest.length >= 7 && rest.length <= 15) {
      return { value: `+${rest}`, status: 'foreign', note: 'Non Sri Lankan number, check' };
    }
    return { value: '', status: 'invalid', note: original };
  }

  // Digits only from here
  if (!/^\d+$/.test(cleaned)) {
    return { value: '', status: 'invalid', note: original };
  }

  // "0094" + 9 digits
  if (cleaned.startsWith('0094') && cleaned.length === 13) {
    return { value: `+94${cleaned.slice(4)}`, status: 'valid', note: '' };
  }

  // "94" + 9 digits (11 digits total)
  if (cleaned.startsWith('94') && cleaned.length === 11) {
    return { value: `+94${cleaned.slice(2)}`, status: 'valid', note: '' };
  }

  // "0" + 9 digits (10 digits total)
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    return { value: `+94${cleaned.slice(1)}`, status: 'valid', note: '' };
  }

  // Exactly 9 digits (no leading 0)
  if (!cleaned.startsWith('0') && cleaned.length === 9) {
    return { value: `+94${cleaned}`, status: 'valid', note: '' };
  }

  return { value: '', status: 'invalid', note: original };
}

/**
 * Splits a cell/string containing multiple phone numbers separated by
 * newlines, commas, "/", "&", ";", or 2+ spaces, normalizes each, and deduplicates.
 */
function splitAndNormalizePhones(raw) {
  if (!raw) return { valid: [], foreign: [], invalid: [] };
  const parts = String(raw)
    .split(/[\r\n,;&/]+|\s{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const valid = [];
  const foreign = [];
  const invalid = [];
  const seen = new Set();

  for (const part of parts) {
    const res = normalizeSriLankanPhone(part);
    if (res.status === 'valid') {
      if (!seen.has(res.value)) {
        seen.add(res.value);
        valid.push(res.value);
      }
    } else if (res.status === 'foreign') {
      if (!seen.has(res.value)) {
        seen.add(res.value);
        foreign.push(res);
      }
    } else if (res.status === 'invalid') {
      invalid.push(res);
    }
  }

  return { valid, foreign, invalid };
}

module.exports = {
  normalizeSriLankanPhone,
  splitAndNormalizePhones
};
