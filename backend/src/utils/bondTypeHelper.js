/**
 * Shared backend Bond Type (Bank / PIV / Cheque) constants, normalization,
 * and display formatting. Mirrors frontend/src/utils/bidSecurity.ts so
 * PDF, DOCX, API responses, completion checks, and sync stay 100% consistent.
 */

const BOND_TYPE_LABELS = {
  bank: 'Bank',
  piv: 'PIV',
  cheque: 'Cheque'
};

const VALID_BOND_TYPES = ['bank', 'piv', 'cheque'];

const KNOWN_BANKS = [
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
];

function matchPredefinedBank(candidate) {
  const norm = String(candidate || '').trim().toLowerCase();
  if (!norm) return null;
  const found = KNOWN_BANKS.find((b) => b.toLowerCase() === norm);
  return found || null;
}

/**
 * Strips any legacy ", <branch>" suffix when a known bank precedes the comma
 * (e.g. "Bank of Ceylon, Horana" -> "Bank of Ceylon").
 */
function stripLegacyBranchFromBank(rawBank) {
  const trimmed = String(rawBank || '').trim();
  if (!trimmed) return '';
  const commaIdx = trimmed.indexOf(',');
  if (commaIdx > 0) {
    const head = trimmed.slice(0, commaIdx).trim();
    const matched = matchPredefinedBank(head);
    if (matched) return matched;
  }
  return trimmed;
}

function normalizeBondType(raw) {
  if (raw === null || raw === undefined) return { bondType: '' };
  const trimmed = String(raw).trim();
  if (!trimmed) return { bondType: '' };
  const lower = trimmed.toLowerCase();
  if (lower === 'bank') return { bondType: 'bank' };
  if (lower === 'piv') return { bondType: 'piv' };
  if (lower === 'cheque') return { bondType: 'cheque' };
  return { bondType: '', unknownRaw: trimmed };
}

function bondTypeRequiresBank(bondType) {
  const norm = String(bondType || '').trim().toLowerCase();
  return norm === 'bank' || norm === 'cheque';
}

function resolveBondTypeAndBank(rawBondType, rawBank) {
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
  return { bondType: 'bank', bank: stripLegacyBranchFromBank(bankText) };
}

/**
 * Formats bond type + bank for display across PDF, DOCX, API, and reports.
 * Always omits any branch text:
 * - Bank   -> "Bank - <bank name>"
 * - Cheque -> "Cheque - <bank name>"
 * - PIV    -> "PIV"
 * - Unknown stored type -> "Unknown (<value>)"
 */
function formatBondTypeDisplay(rawBondType, rawBank) {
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
 * Resolves the Opening Sheet Bank/PIV cell text ("Bank - <bank>", "Cheque - <bank>", or "PIV")
 * for any bidder row across all templates (PDF and DOCX). Old stored branch values are omitted.
 */
function resolveBidderBankPivDisplay(bidder) {
  if (!bidder || typeof bidder !== 'object') return '';
  const bs = bidder.bidSecurity && typeof bidder.bidSecurity === 'object' ? bidder.bidSecurity : null;
  if (bs && (bs.type || bs.unknownType)) {
    if (bs.unknownType) return `Unknown (${bs.unknownType})`;
    return formatBondTypeDisplay(bs.type, bs.bank);
  }
  const explicitType = bidder.bondType || bidder.securityType || '';
  const rawBank = bidder.securityBank || bidder.bankPiv || bidder.bidBondBank || bidder.bank || '';
  if (explicitType || rawBank) {
    return formatBondTypeDisplay(explicitType, rawBank);
  }
  return '';
}

function isBidderPiv(bidder) {
  if (!bidder || typeof bidder !== 'object') return false;
  const rawType = bidder.bidSecurity?.type || bidder.bondType || bidder.securityType || '';
  if (String(rawType).trim().toLowerCase() === 'piv') return true;
  const rawText = String(bidder.bankPiv || bidder.bidBondBank || bidder.bank || '').trim();
  return /^piv(\b|\s|$)/i.test(rawText);
}

module.exports = {
  BOND_TYPE_LABELS,
  VALID_BOND_TYPES,
  KNOWN_BANKS,
  normalizeBondType,
  bondTypeRequiresBank,
  resolveBondTypeAndBank,
  formatBondTypeDisplay,
  resolveBidderBankPivDisplay,
  isBidderPiv
};
