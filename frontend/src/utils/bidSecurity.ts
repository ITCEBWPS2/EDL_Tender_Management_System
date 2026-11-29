/**
 * Shared Bid Security (Bank / PIV) configuration, formatting, and legacy-text parsing.
 */

export const BID_SECURITY_BANKS = [
  'Bank of Ceylon',
  "People's Bank",
  'Commercial Bank of Ceylon',
  'Hatton National Bank',
  'Sampath Bank',
  'Seylan Bank',
  'National Development Bank',
  'DFCC Bank',
  'Nations Trust Bank',
  'Pan Asia Banking Corporation',
  'Union Bank of Colombo',
  'Amana Bank',
  'Cargills Bank',
  'National Savings Bank',
  'Regional Development Bank'
] as const;

export type BidSecurityType = 'bank' | 'piv' | null;

export interface BidSecurityValue {
  type: BidSecurityType;
  bank: string;
  branch: string;
  pivNo: string;
  isOtherBank?: boolean;
}

export function formatBidSecurityText(bs?: Partial<BidSecurityValue> | null): string {
  if (!bs || !bs.type) return '';
  if (bs.type === 'bank') {
    const bank = String(bs.bank || '').trim();
    const branch = String(bs.branch || '').trim();
    if (!bank) return '';
    return branch ? `${bank}, ${branch}` : bank;
  }
  if (bs.type === 'piv') {
    const pivNo = String(bs.pivNo || '').trim();
    return pivNo ? `PIV ${pivNo}` : '';
  }
  return '';
}

function matchPredefinedBank(candidate: string): string | null {
  const norm = candidate.trim().toLowerCase();
  if (!norm) return null;
  const found = BID_SECURITY_BANKS.find((b) => b.toLowerCase() === norm);
  return found || null;
}

/**
 * Parses either an existing structured bidSecurity object or a legacy free-text Bank/PIV string.
 * Unrecognized legacy text is placed into the "Other / custom bank" mode so it prints unchanged.
 */
export function resolveBidSecurityValue(
  legacyText?: string | null,
  existing?: Partial<BidSecurityValue> | null
): BidSecurityValue {
  if (existing && (existing.type === 'bank' || existing.type === 'piv' || existing.type === null)) {
    const bank = String(existing.bank || '');
    const isMatched = Boolean(matchPredefinedBank(bank));
    return {
      type: existing.type,
      bank,
      branch: String(existing.branch || ''),
      pivNo: String(existing.pivNo || ''),
      isOtherBank: existing.isOtherBank !== undefined ? Boolean(existing.isOtherBank) : (existing.type === 'bank' && Boolean(bank) && !isMatched)
    };
  }

  const raw = String(legacyText || '').trim();
  if (!raw) {
    return { type: null, bank: '', branch: '', pivNo: '', isOtherBank: false };
  }

  if (/^piv\s+/i.test(raw)) {
    return {
      type: 'piv',
      bank: '',
      branch: '',
      pivNo: raw.replace(/^piv\s+/i, '').trim(),
      isOtherBank: false
    };
  }

  // Check exact bank match or "Bank Name, Branch"
  const exact = matchPredefinedBank(raw);
  if (exact) {
    return { type: 'bank', bank: exact, branch: '', pivNo: '', isOtherBank: false };
  }

  const commaIdx = raw.indexOf(',');
  if (commaIdx !== -1) {
    const maybeBank = raw.slice(0, commaIdx).trim();
    const maybeBranch = raw.slice(commaIdx + 1).trim();
    const matched = matchPredefinedBank(maybeBank);
    if (matched) {
      return { type: 'bank', bank: matched, branch: maybeBranch, pivNo: '', isOtherBank: false };
    }
  }

  // Fallback for legacy free text: preserve unchanged as custom bank
  return {
    type: 'bank',
    bank: raw,
    branch: '',
    pivNo: '',
    isOtherBank: true
  };
}
