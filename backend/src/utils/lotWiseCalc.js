const formatNum = (val) => {
  if (val === null || val === undefined) return '';
  const s = String(val).replace(/,/g, '').trim();
  if (!s) return '';
  const n = Number(s);
  if (!Number.isFinite(n)) return s;
  return (Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
};

const formatLotDateDot = (val) => {
  if (!val) return '';
  const s = String(val).trim();
  if (!s) return '';
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;
  return s;
};

function getBidderLots(bidder, defaultCount = 6) {
  if (bidder && Array.isArray(bidder.lots) && bidder.lots.length > 0) {
    return bidder.lots.map((l, idx) => ({
      lotNo: Number(l.lotNo) || idx + 1,
      priceExclVat: formatNum(l.priceExclVat),
      priceInclVat: formatNum(l.priceInclVat),
      bondType: String(l.bondType ?? ''),
      bank: String(l.bank ?? ''),
      branch: l.bondType === 'piv' ? '' : String(l.branch ?? ''),
      bondNo: String(l.bondNo ?? ''),
      bidBondExpiredOn: formatLotDateDot(l.bidBondExpiredOn)
    }));
  }

  const count = Math.max(1, Math.min(10, defaultCount || 6));
  const vals = bidder?.values && typeof bidder.values === 'object' ? bidder.values : {};
  const legacyExcl = formatNum(vals.priceExclVat ?? bidder?.priceExclVat ?? '');
  const legacyIncl = formatNum(vals.priceInclVat ?? bidder?.priceInclVat ?? '');
  const legacyBondType = String(bidder?.bondType || bidder?.bidSecurity?.type || '');
  const legacyBank = String(vals.bankPiv ?? bidder?.bankPiv ?? '');
  const legacyBranch = String(
    legacyBondType === 'piv' || bidder?.bidSecurity?.type === 'piv'
      ? ''
      : (bidder?.bidSecurity?.branch || vals.branch || bidder?.branch || '')
  );
  const legacyBondNo = String(vals.bondNo ?? bidder?.bondNo ?? '');
  const legacyExpiry = formatLotDateDot(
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
}

module.exports = { getBidderLots, formatLotDateDot };
