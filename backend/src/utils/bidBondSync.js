const Record = require('../models/Record');
const AuditLog = require('./auditLogger');
const { resolveBondTypeAndBank } = require('./bondTypeHelper');

/**
 * Parse dd.mm.yyyy, yyyy-mm-dd, mm/dd/yyyy, or Excel serial number into { valid, date, iso, display }.
 */
function parseBidBondDate(raw) {
  if (raw === null || raw === undefined || raw === '') {
    return { valid: false, empty: true, date: null, iso: '', display: '' };
  }

  let date = null;

  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    // Excel serial date (epoch 1899-12-30)
    const utcDays = Math.floor(raw - 25569);
    date = new Date(utcDays * 86400 * 1000);
  } else {
    const str = String(raw).trim();
    if (!str) {
      return { valid: false, empty: true, date: null, iso: '', display: '' };
    }

    // yyyy-mm-dd
    let m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) {
      const y = Number(m[1]);
      const mo = Number(m[2]);
      const d = Number(m[3]);
      date = new Date(Date.UTC(y, mo - 1, d));
    } else {
      // dd.mm.yyyy or dd/mm/yyyy
      m = str.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
      if (m) {
        const d = Number(m[1]);
        const mo = Number(m[2]);
        const y = Number(m[3]);
        date = new Date(Date.UTC(y, mo - 1, d));
      } else {
        // mm/dd/yyyy fallback if month <= 12
        const parsed = new Date(str);
        if (!Number.isNaN(parsed.getTime())) {
          date = new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
        }
      }
    }
  }

  if (!date || Number.isNaN(date.getTime())) {
    return { valid: false, empty: false, date: null, iso: '', display: '' };
  }

  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');

  return {
    valid: true,
    empty: false,
    date,
    iso: `${y}-${m}-${d}`,
    display: `${d}.${m}.${y}`,
  };
}

/**
 * Extract Bid Bond fields from a bidder row across all 7+ Opening Sheet templates.
 */
function extractBidderBondFields(bidder) {
  if (!bidder || typeof bidder !== 'object') {
    return { expiredOn: '', bondNo: '', bank: '' };
  }
  const cf = bidder.customFields && typeof bidder.customFields === 'object' ? bidder.customFields : {};
  const expiredOn =
    bidder.bidBondExpiredOn ??
    bidder.bid_bond_expired_on ??
    bidder.bidBondExpiry ??
    bidder.bidBondExpieredOn ??
    bidder.expiryDate ??
    cf.bidBondExpiredOn ??
    cf.bid_bond_expired_on ??
    '';

  const bondNo =
    bidder.bondNumber ??
    bidder.bidBondNo ??
    bidder.bid_bond_no ??
    bidder.bond_no ??
    bidder.bondNo ??
    bidder.bidBondNumber ??
    cf.bondNumber ??
    cf.bond_number ??
    '';

  const bs = bidder.bidSecurity && typeof bidder.bidSecurity === 'object' ? bidder.bidSecurity : null;
  const rawType = bs?.type ?? bidder.bondType ?? bidder.securityType ?? cf.bondType ?? '';
  const rawBank =
    bs?.bank ??
    bidder.securityBank ??
    bidder.bankName ??
    bidder.bidBondBank ??
    bidder.bank_name ??
    bidder.bank ??
    bidder.bankPiv ??
    cf.bankName ??
    cf.bank_name ??
    '';

  const resolvedBond = resolveBondTypeAndBank(rawType, rawBank);

  return {
    expiredOn: String(expiredOn || '').trim(),
    bondNo: String(bondNo || '').trim(),
    bondType: resolvedBond.bondType,
    bank: resolvedBond.bondType === 'piv' ? '' : resolvedBond.bank,
  };
}

/**
 * Choose which bidder feeds the tender's Bid Bond section.
 */
function selectSyncBidder(bidders = [], awardedSupplier = '') {
  if (!Array.isArray(bidders) || bidders.length === 0) {
    return { bidder: null, index: -1, explicitToggle: false, hint: '' };
  }

  // 1. Explicit toggle
  const toggledIdx = bidders.findIndex((b) => b && b.useForTenderBidBond === true);
  if (toggledIdx !== -1) {
    return { bidder: bidders[toggledIdx], index: toggledIdx, explicitToggle: true, hint: '' };
  }

  // 2. Awarded supplier match
  if (awardedSupplier && String(awardedSupplier).trim()) {
    const target = String(awardedSupplier).trim().toLowerCase();
    const awardIdx = bidders.findIndex(
      (b) => b && String(b.name || b.bidderName || '').trim().toLowerCase() === target
    );
    if (awardIdx !== -1) {
      return { bidder: bidders[awardIdx], index: awardIdx, explicitToggle: false, hint: '' };
    }
  }

  // 3. Single bidder
  if (bidders.length === 1) {
    return { bidder: bidders[0], index: 0, explicitToggle: false, hint: '' };
  }

  // 4. First bidder with a non-empty Bid Bond Expired On date
  const firstWithDateIdx = bidders.findIndex((b) => Boolean(extractBidderBondFields(b).expiredOn));
  if (firstWithDateIdx !== -1) {
    return {
      bidder: bidders[firstWithDateIdx],
      index: firstWithDateIdx,
      explicitToggle: false,
      hint: `Using Bidder #${firstWithDateIdx + 1}; change in Bidder Details`,
    };
  }

  return { bidder: null, index: -1, explicitToggle: false, hint: '' };
}

/**
 * Sync chosen bidder's Bid Bond Expired On (and Bond No / Bank when empty) to the tender Record.
 */
async function syncBidBondToTender({ tenderId, bidders, user, ip }) {
  if (!tenderId || !Array.isArray(bidders) || bidders.length === 0) {
    return { synced: false };
  }

  const tender = await Record.findById(tenderId);
  if (!tender) {
    return { synced: false };
  }

  const { bidder, explicitToggle, hint } = selectSyncBidder(bidders, tender.awardedSupplier);
  if (!bidder) {
    return { synced: false };
  }

  const { expiredOn, bondNo, bondType, bank } = extractBidderBondFields(bidder);
  if (!expiredOn) {
    return { synced: false, hint };
  }

  const parsed = parseBidBondDate(expiredOn);
  if (!parsed.valid) {
    return {
      synced: false,
      warning: 'Bid Bond Expired On is not a valid date, not synced',
      hint,
    };
  }

  const prevValidity = tender.bidValidityDate ? new Date(tender.bidValidityDate).toISOString().slice(0, 10) : '';
  const prevBondNo = tender.bidBondNumber || tender.bid_bond_number || '';
  const prevBondType = tender.bid_bond_type || '';
  const prevBank = tender.bidBondBank || tender.bid_bond_bank || '';

  // Do not overwrite manual tender edit unless explicit toggle is used
  if (
    tender.bidBondSource === 'manual' &&
    prevValidity &&
    prevValidity !== parsed.iso &&
    !explicitToggle
  ) {
    return { synced: false, skippedManual: true, hint };
  }

  let changed = false;
  if (prevValidity !== parsed.iso) {
    tender.bidValidityDate = parsed.date;
    tender.bid_validity_period = parsed.date;
    changed = true;
  }
  if (bondNo && (!prevBondNo || explicitToggle) && prevBondNo !== bondNo) {
    tender.bidBondNumber = bondNo;
    tender.bid_bond_number = bondNo;
    changed = true;
  }
  if (bondType && (!prevBondType || explicitToggle) && prevBondType !== bondType) {
    tender.bid_bond_type = bondType;
    changed = true;
  }
  if (bondType === 'piv') {
    if (prevBank !== '') {
      tender.bidBondBank = '';
      tender.bid_bond_bank = '';
      changed = true;
    }
  } else if (bank && (!prevBank || explicitToggle) && prevBank !== bank) {
    tender.bidBondBank = bank;
    tender.bid_bond_bank = bank;
    changed = true;
  }

  if (!changed) {
    return { synced: false, hint };
  }

  tender.bidBondSource = 'opening_sheet';

  // Reset Clerk 3 verification if expiry or number changed after verification
  if (
    tender.bidBondVerificationStatus === 'verified' &&
    (prevValidity !== parsed.iso || (bondNo && prevBondNo !== bondNo))
  ) {
    tender.bidBondVerificationStatus = 'pending';
    tender.bidBondVerifiedAt = null;
    tender.bidBondVerifiedBy = null;
  }

  await tender.save();

  await AuditLog.create({
    user: user?.name || user?.email || user?.username || 'System',
    type: 'save',
    message: `BID_BOND_SYNCED_FROM_OPENING_SHEET for Tender ${tender.tender_number || tender._id} (expiry: ${parsed.iso})`,
  }).catch(() => {});

  return {
    synced: true,
    displayDate: parsed.display,
    isoDate: parsed.iso,
    previous: {
      bidValidityDate: prevValidity,
      bidBondNumber: prevBondNo,
      bidBondBank: prevBank,
    },
    updated: {
      bidValidityDate: parsed.iso,
      bidBondNumber: tender.bidBondNumber,
      bidBondBank: tender.bidBondBank,
    },
    hint,
  };
}

module.exports = {
  parseBidBondDate,
  extractBidderBondFields,
  selectSyncBidder,
  syncBidBondToTender,
};
