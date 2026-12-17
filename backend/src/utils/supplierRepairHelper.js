const fs = require('fs');
const {
  normalizeSupplierName,
  diceSimilarity,
  isEmailLike,
  isPhoneLike,
  isAddressLikeName,
  checkEmailWithSuggestions,
  expandAndNormalizePhones,
  cleanAddress,
  cleanCompanyName,
  parseRegistrationBookPdf,
  deduplicateAndEnrichSuppliers
} = require('./supplierBookParser');

async function loadOptionalReferenceBook(customPdfPath) {
  const candidates = [
    customPdfPath,
    process.env.SUPPLIER_BOOK_PDF_PATH,
    'C:/Users/HP/OneDrive/Desktop/tms doc/Supplier Registration-2026 Book - Final - Copy-pages-deleted.pdf'
  ].filter(Boolean);

  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const buf = fs.readFileSync(p);
        const parsed = await parseRegistrationBookPdf(buf);
        return deduplicateAndEnrichSuppliers(parsed.suppliers, []);
      }
    } catch {
      // Ignore inaccessible optional reference file
    }
  }
  return [];
}

function stripTrailingCompanyTail(addr) {
  // Remove accidental glued next-row company name at end only when address prefix clearly ends before a company suffix
  return cleanAddress([addr]);
}

function analyzeExistingSuppliers(bidders, referenceSuppliers = []) {
  const refByEmail = new Map();
  const refByPhone = new Map();
  const refByNormName = new Map();

  for (const ref of referenceSuppliers) {
    const n = normalizeSupplierName(ref.name);
    if (n && !refByNormName.has(n)) refByNormName.set(n, ref);
    for (const e of ref.emails || [ref.email]) {
      const cleanE = String(e || '').toLowerCase().trim();
      if (cleanE && !refByEmail.has(cleanE)) refByEmail.set(cleanE, ref);
    }
    for (const p of ref.phones || [ref.contactNumber]) {
      if (p && !refByPhone.has(p)) refByPhone.set(p, ref);
    }
  }

  const proposals = [];

  for (const b of bidders) {
    if (b.isActive === false) continue;

    const origName = String(b.name || '').trim();
    const origAddress = String(b.address || '').trim();
    const origEmail = String(b.email || '').trim();
    const origPhone = String(b.phone || b.contact || '').trim();

    const emailInName = isEmailLike(origName) || /@\w/.test(origName);
    const phoneInName = isPhoneLike(origName);
    const addrInName = !emailInName && !phoneInName && isAddressLikeName(origName);
    const messyDots = /^\s*\./.test(origName) || /\.\s*$/.test(origName.replace(/(Pvt\.?|Ltd\.?|Co\.?|Inc\.?)$/i, ''));
    const hasEmailInAddress = isEmailLike(origAddress);

    const extractedFromNameEmails = emailInName ? checkEmailWithSuggestions(origName).emails : [];
    const extractedFromAddrEmails = hasEmailInAddress ? checkEmailWithSuggestions(origAddress).emails : [];
    const curEmails = checkEmailWithSuggestions(
      [origEmail, ...(b.emails || []), ...(b.additionalEmails || []), ...extractedFromNameEmails, ...extractedFromAddrEmails]
        .filter(Boolean)
        .join(', ')
    ).emails;

    const phoneRes = expandAndNormalizePhones(
      [origPhone, ...(b.phones || []), ...(b.additionalPhones || [])].filter(Boolean).join('\n')
    );

    const isBrokenName = emailInName || phoneInName || addrInName || !origName || origName.length < 3;
    const missingSync =
      (b.phones || []).length === 0 && phoneRes.phones.length > 0 ||
      (b.emails || []).length === 0 && curEmails.length > 0 ||
      (!b.normalizedName && origName);

    if (!isBrokenName && !messyDots && !hasEmailInAddress && !missingSync) {
      continue;
    }

    // Try matching against Registration Book 2026 reference ONLY for clearly broken imported rows
    let refMatch = null;
    if (isBrokenName || hasEmailInAddress) {
      for (const e of curEmails) {
        if (refByEmail.has(e)) {
          refMatch = refByEmail.get(e);
          break;
        }
      }
      if (!refMatch && origName) {
        // Also try matching if address-in-name appears in a reference supplier's address prefix
        const snippet = origName.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
        if (snippet.length >= 8) {
          refMatch = referenceSuppliers.find((r) =>
            String(r.address || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').includes(snippet)
          ) || null;
        }
      }
    }

    let nextName = origName;
    let nextAddress = origAddress;
    let nextPhones = phoneRes.phones;
    let nextEmails = curEmails;
    let nextFax = b.fax || '';
    let nextCategories = Array.isArray(b.categories) ? b.categories : [];
    let nextAreas = Array.isArray(b.areas) ? b.areas : [];
    let repairType = 'cleanup';
    const reasons = [];
    let needsManualEdit = false;

    if (refMatch) {
      repairType = 'matched_book';
      nextName = refMatch.name;
      nextAddress = refMatch.address;
      nextPhones = refMatch.phones && refMatch.phones.length > 0 ? refMatch.phones : phoneRes.phones;
      nextEmails = refMatch.emails && refMatch.emails.length > 0 ? refMatch.emails : curEmails;
      nextFax = refMatch.fax || nextFax;
      nextCategories =
        refMatch.categories && refMatch.categories.length > 0 ? refMatch.categories : nextCategories;
      nextAreas = refMatch.areas && refMatch.areas.length > 0 ? refMatch.areas : nextAreas;
      reasons.push('Matched to Registration Book 2026 by email/address');
    } else if (isBrokenName) {
      repairType = 'heuristic';
      if (emailInName) reasons.push('Email address found in Company Name');
      else if (phoneInName) reasons.push('Phone number found in Company Name');
      else if (addrInName) reasons.push('Address text found in Company Name');
      else reasons.push('Company Name is empty or too short');

      // Check if address actually holds a clean company name (not starting with No., Road, street, or email)
      const strippedAddr = cleanCompanyName(origAddress.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, ''));
      if (strippedAddr && !isAddressLikeName(strippedAddr) && !strippedAddr.includes(',')) {
        nextName = strippedAddr;
        nextAddress = addrInName ? cleanAddress([origName]) : '';
        reasons.push('Recovered Company Name from Address column');
      } else {
        // Cannot safely guess Company Name without manual review
        nextName = emailInName || phoneInName ? '' : cleanCompanyName(origName);
        if (addrInName && !isAddressLikeName(origAddress) === false) {
          // Wait for manual input
        }
        needsManualEdit = true;
        reasons.push('Needs manual Company Name entry');
      }
    } else {
      if (messyDots) {
        nextName = cleanCompanyName(origName);
        reasons.push('Removed stray leading/trailing punctuation');
      }
      if (hasEmailInAddress) {
        nextAddress = stripTrailingCompanyTail(
          origAddress.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '')
        );
        reasons.push('Moved email from Address to Email field');
      }
      if (missingSync) {
        reasons.push('Normalized phones, emails, and search key');
      }
    }

    proposals.push({
      id: String(b._id),
      isImported: !!b.isImported,
      repairType,
      needsManualEdit,
      reasons,
      before: {
        name: origName,
        address: origAddress,
        email: origEmail,
        contact: origPhone,
        fax: b.fax || '',
        categories: b.categories || []
      },
      after: {
        name: nextName,
        address: nextAddress,
        email: nextEmails[0] || '',
        emails: nextEmails,
        contact: nextPhones[0] || '',
        phones: nextPhones,
        fax: nextFax,
        categories: nextCategories,
        areas: nextAreas,
        source: refMatch ? 'registration_book_2026' : b.source || (b.isImported ? 'registration_book_2026' : 'manual')
      }
    });
  }

  // Build proposed duplicate groups (after taking proposed after.name where available)
  const proposalById = new Map(proposals.map((p) => [p.id, p]));
  const itemsForDupScan = bidders
    .filter((b) => b.isActive !== false)
    .map((b) => {
      const id = String(b._id);
      const p = proposalById.get(id);
      const effectiveName = p && p.after.name ? p.after.name : b.name || '';
      const effectiveEmail = p && p.after.email ? p.after.email : b.email || '';
      const effectivePhone = p && p.after.contact ? p.after.contact : b.phone || b.contact || '';
      return {
        id,
        name: effectiveName,
        norm: normalizeSupplierName(effectiveName),
        email: effectiveEmail.toLowerCase().trim(),
        phone: effectivePhone,
        address: p ? p.after.address : b.address || '',
        categoriesCount: (p ? p.after.categories : b.categories || []).length,
        isBroken: Boolean(p && p.needsManualEdit)
      };
    });

  const groupedByNorm = new Map();
  for (const item of itemsForDupScan) {
    if (!item.norm || item.isBroken || isAddressLikeName(item.name)) continue;
    if (!groupedByNorm.has(item.norm)) groupedByNorm.set(item.norm, []);
    groupedByNorm.get(item.norm).push(item);
  }

  const duplicateGroups = [];
  for (const [norm, group] of groupedByNorm.entries()) {
    if (group.length > 1) {
      duplicateGroups.push({
        normalizedName: norm,
        suggestedName: group[0].name,
        records: group
      });
    }
  }

  // Also scan close fuzzy names across distinct normalized keys
  const normKeys = Array.from(groupedByNorm.keys());
  const usedInFuzzy = new Set();
  for (let i = 0; i < normKeys.length; i++) {
    if (usedInFuzzy.has(normKeys[i])) continue;
    const g1 = groupedByNorm.get(normKeys[i]);
    if (g1.length > 1) continue;
    const n1 = g1[0].name;
    const fuzzyMatches = [];
    for (let j = i + 1; j < normKeys.length; j++) {
      if (usedInFuzzy.has(normKeys[j])) continue;
      const g2 = groupedByNorm.get(normKeys[j]);
      if (g2.length > 1) continue;
      const na = normKeys[i];
      const nb = normKeys[j];
      const sameCompact = na.replace(/\s+/g, '') === nb.replace(/\s+/g, '');
      const sim = sameCompact ? 1 : diceSimilarity(n1, g2[0].name);
      const firstA = na.split(' ')[0];
      const firstB = nb.split(' ')[0];
      if (sameCompact || (firstA === firstB && sim >= 0.90)) {
        fuzzyMatches.push(...g2);
        usedInFuzzy.add(normKeys[j]);
      }
    }
    if (fuzzyMatches.length > 0) {
      usedInFuzzy.add(normKeys[i]);
      duplicateGroups.push({
        normalizedName: normKeys[i],
        suggestedName: n1,
        fuzzy: true,
        records: [...g1, ...fuzzyMatches]
      });
    }
  }

  return {
    totalScanned: bidders.filter((b) => b.isActive !== false).length,
    proposals,
    autoFixableCount: proposals.filter((p) => !p.needsManualEdit).length,
    manualReviewCount: proposals.filter((p) => p.needsManualEdit).length,
    matchedBookCount: proposals.filter((p) => p.repairType === 'matched_book').length,
    duplicateGroups
  };
}

module.exports = {
  loadOptionalReferenceBook,
  analyzeExistingSuppliers
};
