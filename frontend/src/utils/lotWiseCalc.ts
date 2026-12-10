import { BondType } from './bidSecurity';

export interface LotRow {
  lotNo: number;
  priceExclVat: string;
  priceInclVat: string;
  bondType?: BondType;
  bank: string;
  branch: string;
  bondNo: string;
  bidBondExpiredOn: string;
}

export const formatLotDateDot = (val: unknown): string => {
  if (!val) return '';
  const s = String(val).trim();
  if (!s) return '';
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;
  return s;
};

export const getBidderLots = (bidder: any, defaultCount = 6): LotRow[] => {
  if (bidder && Array.isArray(bidder.lots) && bidder.lots.length > 0) {
    return bidder.lots.map((l: any, idx: number) => ({
      lotNo: Number(l.lotNo) || idx + 1,
      priceExclVat: String(l.priceExclVat ?? ''),
      priceInclVat: String(l.priceInclVat ?? ''),
      bondType: (l.bondType || '') as BondType,
      bank: String(l.bank ?? ''),
      branch: l.bondType === 'piv' ? '' : String(l.branch ?? ''),
      bondNo: String(l.bondNo ?? ''),
      bidBondExpiredOn: String(l.bidBondExpiredOn ?? '')
    }));
  }

  const count = Math.max(1, Math.min(10, defaultCount || 6));
  const vals = bidder?.values && typeof bidder.values === 'object' ? bidder.values : {};
  const legacyExcl = String(vals.priceExclVat ?? bidder?.priceExclVat ?? '');
  const legacyIncl = String(vals.priceInclVat ?? bidder?.priceInclVat ?? '');
  const legacyBondType = (bidder?.bondType || bidder?.bidSecurity?.type || '') as BondType;
  const legacyBank = String(vals.bankPiv ?? bidder?.bankPiv ?? '');
  const legacyBranch = String(
    legacyBondType === 'piv' || bidder?.bidSecurity?.type === 'piv'
      ? ''
      : (bidder?.bidSecurity?.branch || vals.branch || bidder?.branch || '')
  );
  const legacyBondNo = String(vals.bondNo ?? bidder?.bondNo ?? '');
  const legacyExpiry = String(
    bidder?.bidBondExpiredOn ||
      bidder?.bidBondExpieredOn ||
      bidder?.bidBondExpierdOn ||
      bidder?.bidBondExpiredDate ||
      ''
  );

  return Array.from({ length: count }, (_, idx) => ({
    lotNo: idx + 1,
    priceExclVat: idx === 0 ? legacyExcl : '',
    priceInclVat: idx === 0 ? legacyIncl : '',
    bondType: idx === 0 ? legacyBondType : '',
    bank: idx === 0 ? legacyBank : '',
    branch: idx === 0 ? legacyBranch : '',
    bondNo: idx === 0 ? legacyBondNo : '',
    bidBondExpiredOn: idx === 0 ? legacyExpiry : ''
  }));
};
