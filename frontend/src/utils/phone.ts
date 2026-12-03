export interface PhoneNormResult {
  value: string;
  status: 'valid' | 'foreign' | 'invalid' | 'empty';
  note: string;
}

export function normalizeSriLankanPhone(raw: unknown): PhoneNormResult {
  if (raw === null || raw === undefined) {
    return { value: '', status: 'empty', note: '' };
  }
  const original = String(raw).trim();
  if (!original) {
    return { value: '', status: 'empty', note: '' };
  }

  const cleaned = original
    .replace(/\b(fax|tel|telephone|phone|mob|mobile|ext)\b/gi, '')
    .replace(/[\s\-().\/]/g, '')
    .trim();

  if (!cleaned) {
    return { value: '', status: 'invalid', note: original };
  }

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
    if (rest.length >= 7 && rest.length <= 15) {
      return { value: `+${rest}`, status: 'foreign', note: 'Non Sri Lankan number, check' };
    }
    return { value: '', status: 'invalid', note: original };
  }

  if (!/^\d+$/.test(cleaned)) {
    return { value: '', status: 'invalid', note: original };
  }

  if (cleaned.startsWith('0094') && cleaned.length === 13) {
    return { value: `+94${cleaned.slice(4)}`, status: 'valid', note: '' };
  }
  if (cleaned.startsWith('94') && cleaned.length === 11) {
    return { value: `+94${cleaned.slice(2)}`, status: 'valid', note: '' };
  }
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    return { value: `+94${cleaned.slice(1)}`, status: 'valid', note: '' };
  }
  if (!cleaned.startsWith('0') && cleaned.length === 9) {
    return { value: `+94${cleaned}`, status: 'valid', note: '' };
  }

  return { value: '', status: 'invalid', note: original };
}
