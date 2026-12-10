import { BondType, resolveBondTypeAndBank } from './bidSecurity';

export interface MappedSheetBidBond {
  bidderId: string;
  bidderName: string;
  bidderAddress: string;
  bidBondNumber: string;
  bondType: BondType;
  bank: string;
  branch: string;
  expiryDate: string;
  bidBondAmount?: string;
  pivNo?: string;
  hasRealName: boolean;
}

const splitCombinedNameAddress = (raw: string): { name: string; address: string } => {
  const text = String(raw || '').trim();
  if (!text) return { name: '', address: '' };
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { name: '', address: '' };
  return {
    name: lines[0],
    address: text
  };
};

const normalizeIsoDate = (val: unknown): string => {
  if (!val) return '';
  const s = String(val).trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmyMatch = s.match(/^(\d{2})[./-](\d{2})[./-](\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
  }
  return s;
};

/**
 * Maps an opening sheet bidder row to a Bid Bond row.
 * Works across all 9 opening sheet templates (Poles Supply, Material Supply,
 * Civil BOQ, Building Rental, Vehicle Hiring, Security, Janitorial, Unserviceable).
 */
export const mapSheetBidderToBidBond = (
  sb: any,
  idx: number,
  sheetBidSecurityAmount?: string
): MappedSheetBidBond => {
  const row = sb && typeof sb === 'object' ? sb : {};
  const bidderId = String(
    row.bidderId || row._id || row.id || `sheet_row_${idx}`
  );

  // 1. Name & Address
  let bidderName = typeof row.name === 'string' ? row.name.trim() : '';
  let bidderAddress = typeof row.address === 'string' ? row.address.trim() : '';

  if (!bidderName) {
    const combined =
      row.nameAddressText ||
      row.bidderNameAddress ||
      row.nameAndAddress ||
      (row.values && row.values.col_0) ||
      '';
    const split = splitCombinedNameAddress(combined);
    bidderName = split.name;
    if (!bidderAddress) {
      bidderAddress = split.address;
    }
  }

  const hasRealName = Boolean(bidderName);
  if (!bidderName) {
    bidderName = `Bidder ${idx + 1}`;
  }

  // 2. Bank / PIV / Cheque / Branch
  const lotsArr = Array.isArray(row.lots) ? row.lots : [];
  const firstLotWithBank = lotsArr.find((l: any) => l && (l.bondType || l.bank || l.branch || l.bondNo));
  const bs = row.bidSecurity && typeof row.bidSecurity === 'object' ? row.bidSecurity : null;
  let bondType: BondType = '';
  let bank = '';
  let branch = '';
  let pivNo = '';

  if (bs && (bs.type || bs.bank || bs.pivNo)) {
    const rawBsType = String(bs.type || '').trim().toLowerCase();
    if (rawBsType === 'piv') {
      bondType = 'piv';
      bank = '';
      branch = '';
      pivNo = String(bs.pivNo || '').trim();
    } else if (rawBsType === 'bank' || rawBsType === 'cheque' || bs.bank) {
      bondType = rawBsType === 'cheque' ? 'cheque' : 'bank';
      const rawBank = String(bs.bank || '').trim();
      bank = rawBank === 'Other' ? String(bs.customBank || 'Other').trim() : rawBank;
      branch = String(bs.branch || '').trim();
    }
  } else {
    const rawType = row.bondType || row.securityType || firstLotWithBank?.bondType || '';
    const rawBankText = row.securityBank || row.bankPiv || row.bank || row.bidBondBank || firstLotWithBank?.bank || '';
    const resolved = resolveBondTypeAndBank(rawType, rawBankText);
    bondType = resolved.bondType;
    bank = bondType === 'piv' ? '' : resolved.bank;
    branch = bondType === 'piv' ? '' : String(row.branch || row.bidBondBranch || firstLotWithBank?.branch || '').trim();
  }

  // 3. Bond No.
  const rawBondNo =
    row.bondNo ||
    row.bidBondNo ||
    row.bidBondNumber ||
    (row.values && row.values.bondNo) ||
    firstLotWithBank?.bondNo ||
    '';
  const bidBondNumber = String(rawBondNo).trim() || (pivNo ? `PIV: ${pivNo}` : '');

  // 4. Expiry Date (supports top-level, values.*, and lots[] — picks earliest valid ISO date)
  const topExpiry =
    row.bidBondExpiredOn ||
    row.bidBondExpiredDate ||
    row.bidBondExpireOn ||
    row.expireOn ||
    row.bidBondExpiry ||
    row.expiryDate ||
    (row.values &&
      (row.values.bidBondExpiredOn ||
        row.values.bidBondExpiredDate ||
        row.values.bidBondExpireOn ||
        row.values.expireOn ||
        row.values.bidBondExpiry ||
        row.values.expiryDate)) ||
    '';
  const lotExpiries = lotsArr
    .map((l: any) => normalizeIsoDate(l?.bidBondExpiredOn))
    .filter((d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const expiryDate = normalizeIsoDate(topExpiry) || lotExpiries[0] || '';

  return {
    bidderId,
    bidderName,
    bidderAddress,
    bidBondNumber,
    bondType,
    bank,
    branch,
    expiryDate,
    bidBondAmount: sheetBidSecurityAmount ? String(sheetBidSecurityAmount).trim() : '',
    pivNo,
    hasRealName
  };
};

/**
 * Normalizes bidBonds / bid_bonds / legacy single bid bond fields from a tender record
 * into a consistent BidBondItem[] array for Clerk 3 and detail views.
 */
export const normalizeBidBondsFromTender = (tender: any): any[] => {
  if (!tender || typeof tender !== 'object') return [];
  const rawList =
    Array.isArray(tender.bidBonds) && tender.bidBonds.length > 0
      ? tender.bidBonds
      : Array.isArray(tender.bid_bonds) && tender.bid_bonds.length > 0
        ? tender.bid_bonds
        : null;

  if (rawList) {
    return rawList.map((b: any) => {
      const resolved = resolveBondTypeAndBank(b.bondType, b.bank || b.issuer || '');
      return {
        bidderId: b.bidderId || '',
        bidderName: b.bidderName || '',
        bidderAddress: b.bidderAddress || '',
        bidBondNumber: b.bidBondNumber || b.reference || '',
        bondType: resolved.unknownRaw ? (resolved.unknownRaw as any) : resolved.bondType,
        bank: resolved.bondType === 'piv' ? '' : resolved.bank,
        branch: resolved.bondType === 'piv' ? '' : (b.branch || ''),
        expiryDate: normalizeIsoDate(b.expiryDate),
        source: b.source || 'opening-sheet',
        verification: b.verification || {
          status: b.bidBondVerificationStatus || 'pending',
          verifiedBy: b.bidBondVerifiedBy || '',
          verifiedAt: b.bidBondVerifiedAt || null,
          remark: b.bidBondVerificationNote || ''
        }
      };
    });
  }

  if (tender.bidBondNumber || tender.bidBondType || tender.bidBondBank) {
    const resolved = resolveBondTypeAndBank(tender.bidBondType || tender.bid_bond_type, tender.bidBondBank || '');
    return [
      {
        bidderId: 'bidder_legacy_0',
        bidderName: 'Bidder 1',
        bidderAddress: '',
        bidBondNumber: tender.bidBondNumber || '',
        bondType: resolved.unknownRaw ? (resolved.unknownRaw as any) : resolved.bondType,
        bank: resolved.bondType === 'piv' ? '' : resolved.bank,
        branch: resolved.bondType === 'piv' ? '' : (tender.bidBondBranch || ''),
        expiryDate: normalizeIsoDate(tender.bidValidityDate || tender.bidValidityPeriod),
        source: 'opening-sheet',
        verification: {
          status: tender.bidBondVerificationStatus || 'pending',
          verifiedBy: tender.bidBondVerifiedBy || '',
          verifiedAt: tender.bidBondVerifiedAt ? String(tender.bidBondVerifiedAt) : null,
          remark: tender.bidBondVerificationNote || ''
        }
      }
    ];
  }

  return [];
};
