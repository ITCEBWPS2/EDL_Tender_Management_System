/**
 * Shared Bid Security / Bond Type (Bank / PIV / Cheque) configuration,
 * formatting, unknown-value safety, and legacy-text parsing.
 *
 * Dropdown labels live in BOND_TYPE_LABELS / BOND_TYPE_OPTIONS so they can be
 * renamed in one place across the entire application.
 */

export type BondType = 'bank' | 'piv' | 'cheque' | '';

export const BOND_TYPE_LABELS: Record<'bank' | 'piv' | 'cheque', string> = {
  bank: 'Bank',
  piv: 'PIV',
  cheque: 'Cheque'
};

export const BOND_TYPE_OPTIONS: ReadonlyArray<{ value: 'bank' | 'piv' | 'cheque'; label: string }> = [
  { value: 'bank', label: BOND_TYPE_LABELS.bank },
  { value: 'piv', label: BOND_TYPE_LABELS.piv },
  { value: 'cheque', label: BOND_TYPE_LABELS.cheque }
];

export const BID_SECURITY_BANKS = [
  'Bank of Ceylon',
  "People's Bank",
  'National Savings Bank',
  'Commercial Bank of Ceylon',
  'Hatton National Bank',
  'Sampath Bank',
  'Seylan Bank',
  'Nations Trust Bank',
  'DFCC Bank',
  'National Development Bank',
  'NDB Bank',
  'Pan Asia Bank',
  'Union Bank',
  'Cargills Bank',
  'Amana Bank',
  'HSBC',
  'Standard Chartered Bank',
  'Regional Development Bank',
  'EDL'
] as const;

export type BidSecurityType = 'bank' | 'piv' | 'cheque' | null;

export interface BidSecurityValue {
  type: BidSecurityType;
  bank: string;
  branch?: string;
  pivNo?: string;
  isOtherBank?: boolean;
  unknownType?: string;
}

export function bondTypeRequiresBank(bondType?: string | null): boolean {
  const norm = String(bondType || '').trim().toLowerCase();
  return norm === 'bank' || norm === 'cheque';
}

/**
 * Normalizes a stored bondType value (supporting old "Bank"/"PIV" text, new lowercase enums,
 * and safely flagging unknown stored values without crashing).
 */
export function normalizeBondType(raw?: string | null): { bondType: BondType; unknownRaw?: string } {
  if (raw === null || raw === undefined) return { bondType: '' };
  const trimmed = String(raw).trim();
  if (!trimmed) return { bondType: '' };
  const lower = trimmed.toLowerCase();
  if (lower === 'bank') return { bondType: 'bank' };
  if (lower === 'piv') return { bondType: 'piv' };
  if (lower === 'cheque') return { bondType: 'cheque' };
  return { bondType: '', unknownRaw: trimmed };
}

export function matchPredefinedBank(candidate: string): string | null {
  const norm = candidate.trim().toLowerCase();
  if (!norm) return null;
  const found = BID_SECURITY_BANKS.find((b) => b.toLowerCase() === norm);
  return found || null;
}

/**
 * Strips any legacy ", <branch>" suffix when a known bank precedes the comma
 * (e.g. "Bank of Ceylon, Horana" -> "Bank of Ceylon").
 */
function stripLegacyBranchFromBank(rawBank: string): string {
  const trimmed = rawBank.trim();
  if (!trimmed) return '';
  const commaIdx = trimmed.indexOf(',');
  if (commaIdx > 0) {
    const head = trimmed.slice(0, commaIdx).trim();
    const matched = matchPredefinedBank(head);
    if (matched) return matched;
  }
  return trimmed;
}

/**
 * Extracts structured { bondType, bank, unknownRaw } from combined bondType + legacy bank text.
 * Handles:
 * - Explicit bondType ('bank' | 'piv' | 'cheque' | 'Bank' | 'PIV' | 'Cheque' | unknown)
 * - Legacy strings in bank field: "Bank - Union Bank", "Cheque - Union Bank", "PIV", "PIV 123", "Union Bank"
 */
export function resolveBondTypeAndBank(
  rawBondType?: string | null,
  rawBank?: string | null
): { bondType: BondType; bank: string; unknownRaw?: string } {
  const normType = normalizeBondType(rawBondType);
  const bankText = String(rawBank || '').trim();

  if (normType.unknownRaw) {
    return { bondType: '', bank: bankText, unknownRaw: normType.unknownRaw };
  }

  if (normType.bondType === 'piv') {
    return { bondType: 'piv', bank: '' };
  }

  if (normType.bondType === 'bank' || normType.bondType === 'cheque') {
    const cleanedBank = stripLegacyBranchFromBank(
      bankText.replace(/^(bank|cheque)\s*[-–—:]\s*/i, '').trim()
    );
    return { bondType: normType.bondType, bank: cleanedBank };
  }

  // No explicit bondType: infer from legacy bank text if present
  if (!bankText) {
    return { bondType: '', bank: '' };
  }
  if (/^piv(\b|\s|$)/i.test(bankText)) {
    return { bondType: 'piv', bank: '' };
  }
  if (/^cheque\s*[-–—:]\s*/i.test(bankText) || /^cheque$/i.test(bankText)) {
    return {
      bondType: 'cheque',
      bank: stripLegacyBranchFromBank(bankText.replace(/^cheque(\s*[-–—:]\s*)?/i, '').trim())
    };
  }
  if (/^bank\s*[-–—:]\s*/i.test(bankText) || /^bank$/i.test(bankText)) {
    return {
      bondType: 'bank',
      bank: stripLegacyBranchFromBank(bankText.replace(/^bank(\s*[-–—:]\s*)?/i, '').trim())
    };
  }

  // Legacy plain bank name (e.g. "Bank of Ceylon" or "Bank of Ceylon, Horana") -> treat as Bank
  return { bondType: 'bank', bank: stripLegacyBranchFromBank(bankText) };
}

/**
 * Formats bond type + bank for display in Opening Sheet cells, Section 8,
 * tender detail views, Records page, exports, and reports:
 * - Bank   -> "Bank - <bank name>" (or "Bank" if bank empty)
 * - Cheque -> "Cheque - <bank name>" (or "Cheque" if bank empty)
 * - PIV    -> "PIV"
 * - Unknown stored type -> "Unknown (<value>)"
 */
export function formatBondTypeDisplay(
  rawBondType?: string | null,
  rawBank?: string | null
): string {
  const { bondType, bank, unknownRaw } = resolveBondTypeAndBank(rawBondType, rawBank);
  if (unknownRaw) {
    return `Unknown (${unknownRaw})`;
  }
  if (bondType === 'piv') {
    return BOND_TYPE_LABELS.piv;
  }
  if (bondType === 'bank') {
    return bank || BOND_TYPE_LABELS.bank;
  }
  if (bondType === 'cheque') {
    const label = BOND_TYPE_LABELS[bondType];
    if (!bank) return label;
    return `${label} - ${bank}`;
  }
  return '';
}

/**
 * Formats the Opening Sheet Bank/PIV cell text from a structured BidSecurityValue.
 * Always omits any legacy stored branch value.
 */
export function formatBidSecurityText(
  bs?: Partial<BidSecurityValue> | null
): string {
  if (!bs) return '';
  if (bs.unknownType) {
    return `Unknown (${bs.unknownType})`;
  }
  if (!bs.type) return '';
  return formatBondTypeDisplay(bs.type, bs.bank);
}

/**
 * Parses either an existing structured bidSecurity object, explicit bondType,
 * or a legacy free-text Bank/PIV string into a normalized BidSecurityValue.
 */
export function resolveBidSecurityValue(
  legacyText?: string | null,
  existing?: Partial<BidSecurityValue> | null,
  explicitBondType?: string | null
): BidSecurityValue {
  if (existing && typeof existing === 'object' && (existing.type !== undefined || existing.unknownType)) {
    if (existing.unknownType) {
      return {
        type: null,
        bank: '',
        branch: '',
        pivNo: '',
        isOtherBank: false,
        unknownType: existing.unknownType
      };
    }
    const norm = normalizeBondType(existing.type as any);
    if (norm.unknownRaw) {
      return {
        type: null,
        bank: '',
        branch: '',
        pivNo: '',
        isOtherBank: false,
        unknownType: norm.unknownRaw
      };
    }
    const resolvedType: BidSecurityType = norm.bondType || null;
    if (resolvedType === 'piv') {
      return {
        type: 'piv',
        bank: '',
        branch: '',
        pivNo: String(existing.pivNo || ''),
        isOtherBank: false
      };
    }
    if (resolvedType === 'bank' || resolvedType === 'cheque') {
      const rawBank = stripLegacyBranchFromBank(
        String(existing.bank || '').replace(/^(bank|cheque)\s*[-–—:]\s*/i, '').trim()
      );
      const matched = matchPredefinedBank(rawBank);
      return {
        type: resolvedType,
        bank: matched || rawBank,
        pivNo: '',
        isOtherBank: Boolean(existing.isOtherBank) || (Boolean(rawBank) && !matched)
      };
    }
    return { type: null, bank: '', branch: '', pivNo: '', isOtherBank: false };
  }

  const { bondType, bank, unknownRaw } = resolveBondTypeAndBank(explicitBondType, legacyText);
  if (unknownRaw) {
    return {
      type: null,
      bank: '',
      branch: '',
      pivNo: '',
      isOtherBank: false,
      unknownType: unknownRaw
    };
  }
  if (!bondType) {
    return { type: null, bank: '', branch: '', pivNo: '', isOtherBank: false };
  }
  if (bondType === 'piv') {
    return { type: 'piv', bank: '', branch: '', pivNo: '', isOtherBank: false };
  }
  const matched = matchPredefinedBank(bank);
  return {
    type: bondType,
    bank: matched || bank,
    branch: '',
    pivNo: '',
    isOtherBank: Boolean(bank) && !matched
  };
}
