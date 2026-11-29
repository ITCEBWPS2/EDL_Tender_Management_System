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
  'EDL'
] as const;

export type BidSecurityType = 'bank' | 'piv' | null;

export interface BidSecurityValue {
  type: BidSecurityType;
  bank: string;
  branch: string;
  pivNo: string;
  isOtherBank?: boolean;
}

/**
 * Formats the Bank/PIV cell text.
 * - For templates with a dedicated Branch column (includeBranchInText = false):
 *   returns only the bank name (or "PIV <no>").
 * - For Civil templates (includeBranchInText = true):
 *   returns "<Bank>, <Branch>" when branch is present.
 */
export function formatBidSecurityText(
  bs?: Partial<BidSecurityValue> | null,
  includeBranchInText = false
): string {
  if (!bs || !bs.type) return '';
  if (bs.type === 'bank') {
    const bank = String(bs.bank || '').trim();
    const branch = String(bs.branch || '').trim();
    if (!bank) return '';
    return includeBranchInText && branch ? `${bank}, ${branch}` : bank;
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
 * Old free text (including "Bank, Branch" or removed bank names) is loaded under "Other"
 * so nothing is split or lost and it prints unchanged in the Bank/PIV cell.
 */
export function resolveBidSecurityValue(
  legacyText?: string | null,
  existing?: Partial<BidSecurityValue> | null
): BidSecurityValue {
  if (existing && (existing.type === 'bank' || existing.type === 'piv' || existing.type === null)) {
    const bank = String(existing.bank || '');
    const matched = matchPredefinedBank(bank);
    return {
      type: existing.type,
      bank: matched || bank,
      branch: String(existing.branch || ''),
      pivNo: String(existing.pivNo || ''),
      isOtherBank: existing.type === 'bank' && (Boolean(existing.isOtherBank) || (Boolean(bank) && !matched))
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

  const exact = matchPredefinedBank(raw);
  if (exact) {
    return { type: 'bank', bank: exact, branch: '', pivNo: '', isOtherBank: false };
  }

  // Fallback for legacy free text (including "Bank, Branch" or removed banks):
  // keep untouched under "Other" so it prints unchanged in Bank/PIV.
  return {
    type: 'bank',
    bank: raw,
    branch: '',
    pivNo: '',
    isOtherBank: true
  };
}
