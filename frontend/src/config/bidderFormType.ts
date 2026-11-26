/**
 * Category-to-Bidder-Form-Type Configuration (Frontend)
 *
 * Defines the Bidder Details form format based on Tender Category:
 * - 'agreement' (Format A - Service and Civil):
 *     Awarded To (Supplier) + Start Date of Agreement + End Date of Agreement
 * - 'material' (Format B - Materials, Supplies & Goods):
 *     Awarded To (Supplier) + Date of Award + Delivery Period (e.g. "90 days")
 *
 * Unmapped or undefined categories default to 'agreement'.
 */

export type BidderFormType = 'agreement' | 'material';

export const MATERIAL_CATEGORIES: string[] = [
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

export const AGREEMENT_CATEGORIES: string[] = [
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

export interface CategoryLike {
  name?: string;
  label?: string;
  category?: string;
  [key: string]: any;
}

/**
 * Resolves the bidder form type ('agreement' | 'material') for a category.
 */
export function getBidderFormType(category?: string | CategoryLike | null): BidderFormType {
  if (!category) return 'agreement';

  let rawName = '';
  if (typeof category === 'object') {
    rawName = category.name || category.label || category.category || '';
  } else if (typeof category === 'string') {
    rawName = category;
  }

  const clean = String(rawName).trim().toLowerCase();
  if (!clean) return 'agreement';

  if (MATERIAL_CATEGORIES.some((c) => c === clean || clean.includes(c))) {
    return 'material';
  }

  return 'agreement';
}

/**
 * Resolves the effective bidder tender type ('service_civil' | 'material' | null) for a record.
 */
export function resolveBidderTenderType(rec: any): 'service_civil' | 'material' | null {
  if (!rec) return null;
  const explicit = rec.bidderTenderType || rec.bidder_tender_type;
  if (explicit === 'service_civil' || explicit === 'material') {
    return explicit;
  }
  if (rec.serviceAgreementStartDate || rec.service_agreement_start_date || rec.serviceAgreementEndDate || rec.service_agreement_end_date) {
    return 'service_civil';
  }
  if (rec.dateOfAward || rec.date_of_award) {
    return 'material';
  }
  const cat = rec.category || rec.category_name;
  if (!cat) return null;
  return getBidderFormType(cat) === 'material' ? 'material' : 'service_civil';
}
