/**
 * Category-to-Bidder-Form-Type Configuration
 *
 * Defines the Bidder Details form format based on Tender Category:
 * - 'agreement' (Format A - Service and Civil):
 *     Awarded To (Supplier) + Start Date of Agreement + End Date of Agreement
 * - 'material' (Format B - Materials, Supplies & Goods):
 *     Awarded To (Supplier) + Date of Award + Delivery Period (e.g. "90 days")
 *
 * Unmapped or undefined categories default to 'agreement'.
 */

// Supply / Material categories (Format B)
const MATERIAL_CATEGORIES = [
  'materials',
  'material',
  'stores',
  'store',
  'goods',
  'good',
  'poles',
  'pole',
  'unserviceable items',
  'unserviceable item',
  'supplies',
  'supply',
  'equipment',
  'cables',
  'cable',
  'hardware'
];

// Service / Civil categories (Format A)
const AGREEMENT_CATEGORIES = [
  'services',
  'service',
  'janitorial',
  'security',
  'hiring vehicle',
  'hiring vehicles',
  'renting building',
  'renting buildings',
  'consultancy',
  'civil',
  'works',
  'work',
  'maintenance',
  'transport'
];

/**
 * Resolves the bidder form type ('agreement' | 'material') for a category.
 * @param {string | object} category - Category name string or Category object
 * @returns {'agreement' | 'material'}
 */
function getBidderFormType(category) {
  if (!category) return 'agreement';

  let rawName = '';
  if (typeof category === 'object') {
    rawName = category.name || category.label || category.category || '';
  } else if (typeof category === 'string') {
    rawName = category;
  }

  const clean = String(rawName).trim().toLowerCase();
  if (!clean) return 'agreement';

  // Check material list
  if (MATERIAL_CATEGORIES.some((c) => c === clean || clean.includes(c))) {
    return 'material';
  }

  // Default to agreement
  return 'agreement';
}

/**
 * Resolves the effective bidder tender type ('service_civil' | 'material' | null) for a record.
 * Prioritizes explicit bidder_tender_type / bidderTenderType if set.
 * If not set, checks for existing agreement dates (defaults to 'service_civil') or falls back to category mapping.
 * @param {object} rec - Tender record object
 * @returns {'service_civil' | 'material' | null}
 */
function resolveBidderTenderType(rec) {
  if (!rec) return null;
  const explicit = rec.bidderTenderType || rec.bidder_tender_type;
  if (explicit === 'service_civil' || explicit === 'material') {
    return explicit;
  }
  // If record has agreement dates saved
  if (rec.serviceAgreementStartDate || rec.service_agreement_start_date || rec.serviceAgreementEndDate || rec.service_agreement_end_date) {
    return 'service_civil';
  }
  // If record has date of award saved
  if (rec.dateOfAward || rec.date_of_award) {
    return 'material';
  }
  // Otherwise resolve from category
  const cat = rec.category || rec.category_name;
  if (!cat) return null;
  const formType = getBidderFormType(cat);
  return formType === 'material' ? 'material' : 'service_civil';
}

module.exports = {
  MATERIAL_CATEGORIES,
  AGREEMENT_CATEGORIES,
  getBidderFormType,
  resolveBidderTenderType
};
