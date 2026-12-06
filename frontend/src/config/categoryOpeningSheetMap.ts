/**
 * Category-to-Opening-Sheet-Type Configuration (Frontend)
 *
 * Defines the automatic derivation of Opening Sheet Type from Tender Category.
 *
 * Opening Sheet Types (from Sidebar & OPENING_SHEET_CONFIGS):
 * - 'building_rental'    -> "Building Rental"
 * - 'vehicle_hiring'     -> "Vehicle Hiring"
 * - 'security_services'  -> "Security Services"
 * - 'janitorial_services'-> "Janitorial Services"
 * - 'materials_supply'   -> "Material Supply"
 * - 'poles_supply'       -> "Poles Supply"
 * - 'lot_wise_bids'      -> "Unserviceable Items"
 */

export const OPEN_OPENING_SHEET_IN_NEW_TAB = false;

export const OPENING_SHEET_DESCRIPTION_PREFIX = 'Opening Schedule for ';

export const SHEET_FOOTER_LABEL = 'WPSII';

/**
 * Builds the composed Opening Sheet description:
 * "Opening Schedule for <tenderDescription>" without doubling the prefix.
 * Preserves clerk's capitalisation and punctuation.
 */
export function buildSheetDescription(tenderDescription?: string | null): string {
  const trimmed = typeof tenderDescription === 'string'
    ? tenderDescription.trim().replace(/\s+/g, ' ')
    : '';
  if (!trimmed) {
    return OPENING_SHEET_DESCRIPTION_PREFIX.trim();
  }
  if (/^opening\s+schedule\s+for\b/i.test(trimmed)) {
    const rest = trimmed.replace(/^opening\s+schedule\s+for\s*/i, '');
    return rest
      ? `${OPENING_SHEET_DESCRIPTION_PREFIX}${rest}`
      : OPENING_SHEET_DESCRIPTION_PREFIX.trim();
  }
  return `${OPENING_SHEET_DESCRIPTION_PREFIX}${trimmed}`;
}

export interface OpeningSheetOption {
  key: string;
  slug: string;
  label: string;
  sidebarPath: string;
}

export const OPENING_SHEET_OPTIONS: OpeningSheetOption[] = [
  { key: 'building_rental', slug: 'building-rental', label: 'Building Rental', sidebarPath: '/clerk/clerk1/opening-sheets/building-rental' },
  { key: 'vehicle_hiring', slug: 'vehicle-hiring', label: 'Vehicle Hiring', sidebarPath: '/clerk/clerk1/opening-sheets/vehicle-hiring' },
  { key: 'security_services', slug: 'security-services', label: 'Security Services', sidebarPath: '/clerk/clerk1/opening-sheets/security-services' },
  { key: 'janitorial_services', slug: 'janitorial-services', label: 'Janitorial Services', sidebarPath: '/clerk/clerk1/opening-sheets/janitorial-services' },
  { key: 'materials_supply', slug: 'material-supply', label: 'Material Supply', sidebarPath: '/clerk/clerk1/opening-sheets/material-supply' },
  { key: 'poles_supply', slug: 'poles-supply', label: 'Poles Supply', sidebarPath: '/clerk/clerk1/opening-sheets/poles-supply' },
  { key: 'lot_wise_bids', slug: 'unserviceable-items', label: 'Unserviceable Items', sidebarPath: '/clerk/clerk1/opening-sheets/unserviceable-items' },
  { key: 'civil_boq_numbered', slug: 'civil', label: 'Civil', sidebarPath: '/clerk/clerk1/opening-sheets/civil' },
  { key: 'it_related_items', slug: 'it-related-items', label: 'IT Related Items', sidebarPath: '/clerk/clerk1/opening-sheets/it-related-items' }
];

export const SHEET_TYPE_KEY_TO_SLUG: Record<string, string> = {
  building_rental: 'building-rental',
  vehicle_hiring: 'vehicle-hiring',
  security_services: 'security-services',
  janitorial_services: 'janitorial-services',
  materials_supply: 'material-supply',
  poles_supply: 'poles-supply',
  lot_wise_bids: 'unserviceable-items',
  civil_boq_numbered: 'civil',
  civil_boq_named: 'civil'
};

export const SHEET_SLUG_TO_TYPE_KEY: Record<string, string> = {
  'building-rental': 'building_rental',
  'vehicle-hiring': 'vehicle_hiring',
  'security-services': 'security_services',
  'janitorial-services': 'janitorial_services',
  'material-supply': 'materials_supply',
  'poles-supply': 'poles_supply',
  'unserviceable-items': 'lot_wise_bids',
  'civil': 'civil_boq_numbered',
  'civil-named': 'civil_boq_numbered',
  'civil_boq_named': 'civil_boq_numbered'
};

export function getOpeningSheetSidebarUrl(typeKeyOrSlug: string, tenderId?: string): string {
  const slug = SHEET_TYPE_KEY_TO_SLUG[typeKeyOrSlug] || typeKeyOrSlug;
  const base = `/clerk/clerk1/opening-sheets/${slug}`;
  return tenderId ? `${base}?tenderId=${encodeURIComponent(tenderId)}` : base;
}

export function getOpeningSheetEditorUrl(typeKeyOrSlug: string, tenderId?: string): string {
  const typeKey = SHEET_SLUG_TO_TYPE_KEY[typeKeyOrSlug] || typeKeyOrSlug;
  if (tenderId) {
    return `/clerk/clerk1/tenders/${encodeURIComponent(tenderId)}/opening-sheet?template=${encodeURIComponent(typeKey)}`;
  }
  const slug = SHEET_TYPE_KEY_TO_SLUG[typeKeyOrSlug] || typeKeyOrSlug;
  return `/clerk/clerk1/opening-sheets/${slug}`;
}

/**
 * Direct category name to opening sheet key map.
 * Keys are normalized lowercased/trimmed category names.
 */
export const CATEGORY_TO_OPENING_SHEET: Record<string, string | null> = {
  // Building Rental
  'renting building': 'building_rental',
  'renting buildings': 'building_rental',
  'building rental': 'building_rental',
  'building': 'building_rental',

  // Vehicle Hiring
  'hiring vehicle': 'vehicle_hiring',
  'hiring vehicles': 'vehicle_hiring',
  'vehicle hiring': 'vehicle_hiring',
  'vehicle': 'vehicle_hiring',
  'transport': 'vehicle_hiring',

  // Security Services
  'security services': 'security_services',
  'security': 'security_services',

  // Janitorial Services
  'janitorial services': 'janitorial_services',
  'janitorial': 'janitorial_services',

  // Material Supply
  'materials supply': 'materials_supply',
  'material supply': 'materials_supply',
  'materials': 'materials_supply',
  'material': 'materials_supply',
  'stores': 'materials_supply',
  'goods': 'materials_supply',
  'supplies': 'materials_supply',
  'supply': 'materials_supply',
  'cables': 'materials_supply',
  'hardware': 'materials_supply',
  'equipment': 'materials_supply',

  // Poles Supply
  'poles supply': 'poles_supply',
  'poles': 'poles_supply',
  'pole': 'poles_supply',
  'concrete poles': 'poles_supply',

  // Unserviceable Items (Lot-wise Bids)
  'unserviceable items': 'lot_wise_bids',
  'unserviceable item': 'lot_wise_bids',
  'unserviceable': 'lot_wise_bids',
  'disposal': 'lot_wise_bids',
  'scrap': 'lot_wise_bids',
  'auction': 'lot_wise_bids',

  // Civil
  'civil': 'civil_boq_numbered',
  'civil works': 'civil_boq_numbered',
  'construction': 'civil_boq_numbered',
  'building works': 'civil_boq_numbered',
  'renovation': 'civil_boq_numbered',

  // Unmapped categories (e.g. general works, consultancy) -> null
  'works': null,
  'work': null,
  'consultancy': null,
  'services': null,
  'generation': null,
  'transmission': null,
  'distribution': null
};

/**
 * Returns the matching opening sheet key for a category, or null if no logical match.
 */
export function getOpeningSheetForCategory(category: string | null | undefined): string | null {
  if (!category) return null;
  const normalized = category.trim().toLowerCase();
  
  if (normalized in CATEGORY_TO_OPENING_SHEET) {
    return CATEGORY_TO_OPENING_SHEET[normalized];
  }

  // Fallback keyword matching
  if (/building/i.test(normalized)) return 'building_rental';
  if (/vehicle|transport/i.test(normalized)) return 'vehicle_hiring';
  if (/security/i.test(normalized)) return 'security_services';
  if (/janitor/i.test(normalized)) return 'janitorial_services';
  if (/pole/i.test(normalized)) return 'poles_supply';
  if (/unserviceable|scrap|disposal|auction/i.test(normalized)) return 'lot_wise_bids';
  if (/material|goods|store|suppl|cable|hardware|equip/i.test(normalized)) return 'materials_supply';

  return null;
}

/**
 * Helper to get user-friendly label of an opening sheet key
 */
export function getOpeningSheetLabel(key: string | null | undefined): string {
  if (!key) return '';
  const opt = OPENING_SHEET_OPTIONS.find(o => o.key === key);
  return opt ? opt.label : key;
}
