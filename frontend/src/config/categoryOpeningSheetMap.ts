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
 * - 'material_1'         -> "Material 1"
 * - 'material_2'         -> "Material 2"
 * - 'materials_supply'   -> legacy alias for "Material 1"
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
  { key: 'canteen_services', slug: 'canteen-services', label: 'Canteen Services', sidebarPath: '/clerk/clerk1/opening-sheet?template=canteen_services' },
  { key: 'material_1', slug: 'material-1', label: 'Material 1', sidebarPath: '/clerk/clerk1/opening-sheets/material-1' },
  { key: 'poles_supply', slug: 'poles-supply', label: 'Poles Supply', sidebarPath: '/clerk/clerk1/opening-sheets/poles-supply' },
  { key: 'circuit_breakers', slug: 'circuit-breakers', label: 'Circuit Breakers', sidebarPath: '/clerk/clerk1/opening-sheet?template=circuit_breakers' },
  { key: 'bolts_nuts', slug: 'material-2', label: 'Materials 2 - Bolts & Nuts', sidebarPath: '/clerk/clerk1/opening-sheets/material-2' },
  { key: 'lot_wise_bids', slug: 'unserviceable-items', label: 'Unserviceable Items', sidebarPath: '/clerk/clerk1/opening-sheets/unserviceable-items' },
  { key: 'civil_boq_numbered', slug: 'civil', label: 'Civil Works', sidebarPath: '/clerk/clerk1/opening-sheets/civil' },
  { key: 'it_related_items', slug: 'it-related-items', label: 'IT Related Items', sidebarPath: '/clerk/clerk1/opening-sheets/it-related-items' }
];

export const SHEET_TYPE_KEY_TO_SLUG: Record<string, string> = {
  building_rental: 'building-rental',
  vehicle_hiring: 'vehicle-hiring',
  security_services: 'security-services',
  janitorial_services: 'janitorial-services',
  canteen_services: 'canteen-services',
  material_1: 'material-1',
  material_2: 'material-2',
  bolts_nuts: 'material-2',
  materials_supply: 'material-1',
  poles_supply: 'poles-supply',
  lot_wise_bids: 'unserviceable-items',
  civil_boq_numbered: 'civil',
  civil_boq_named: 'civil',
  it_related_items: 'it-related-items'
};

export const SHEET_SLUG_TO_TYPE_KEY: Record<string, string> = {
  'building-rental': 'building_rental',
  'vehicle-hiring': 'vehicle_hiring',
  'security-services': 'security_services',
  'janitorial-services': 'janitorial_services',
  'canteen-services': 'canteen_services',
  'material-1': 'material_1',
  'material-2': 'bolts_nuts',
  'bolts-nuts': 'bolts_nuts',
  'bolts_nuts': 'bolts_nuts',
  'material_1': 'material_1',
  'material_2': 'bolts_nuts',
  'material-supply': 'material_1',
  'materials-supply': 'material_1',
  'materials_supply': 'material_1',
  'poles-supply': 'poles_supply',
  'unserviceable-items': 'lot_wise_bids',
  'civil': 'civil_boq_numbered',
  'civil-named': 'civil_boq_numbered',
  'civil_boq_named': 'civil_boq_numbered',
  'it-related-items': 'it_related_items'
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
 * Exact Category-to-Template Mapping (normalized lowercased trimmed full name -> templateKey or null).
 * Next to OPENING_SHEET_MENU so Section 2 "Opening Sheet Type" resolves category IDs cleanly.
 */
export const EXACT_CATEGORY_TO_TEMPLATE: Record<string, string | null> = {
  'renting building': 'building_rental',
  'hiring vehicle': 'vehicle_hiring',
  'security services': 'security_services',
  'janitorial services': 'janitorial_services',
  'canteen services': 'canteen_services',
  'civil works': 'civil_boq_numbered',
  'materials - poles': 'poles_supply',
  'materials - circuit breakers': 'circuit_breakers',
  'materials - bolts & nuts': 'bolts_nuts',
  'material supplies': 'material_1',
  'material 1': 'material_1',
  'material 2': 'bolts_nuts',
  'materials 2': 'bolts_nuts',
  'it equipment': 'it_related_items',
  'it related items': 'it_related_items',
  'unserviceable items': 'lot_wise_bids',
  'other': null
};

const TEMPLATE_KEY_ALIASES: Record<string, string> = {
  civil: 'civil_boq_numbered',
  material_supply: 'material_1',
  materials_supply: 'material_1',
  'material-supply': 'material_1',
  'materials-supply': 'material_1',
  'material-1': 'material_1',
  material_2: 'bolts_nuts',
  'material-2': 'bolts_nuts',
  'bolts-nuts': 'bolts_nuts',
  unserviceable_items: 'lot_wise_bids'
};

export function isGenericMaterialsCategoryName(name: string | null | undefined): boolean {
  const clean = String(name || '').trim();
  if (!clean) return false;
  return /^(material(?:s)?\s*suppl(?:y|ies)|materials?)$/i.test(clean);
}

export function normalizeTemplateKeyAlias(key: string | null | undefined): string {
  const trimmed = String(key || '').trim();
  if (!trimmed) return '';
  return TEMPLATE_KEY_ALIASES[trimmed] || trimmed;
}

export function getTemplateKeyForCategoryName(categoryName: string | null | undefined): string | null {
  if (!categoryName) return null;
  const normalized = categoryName.trim().toLowerCase();
  if (normalized in EXACT_CATEGORY_TO_TEMPLATE) {
    return EXACT_CATEGORY_TO_TEMPLATE[normalized];
  }
  return null;
}

export function findCategoryById<T extends { id?: string; _id?: string; name: string }>(
  categoryId: string | null | undefined,
  categories: T[]
): T | undefined {
  if (!categoryId) return undefined;
  return categories.find((c) => (c.id || c._id || '') === categoryId);
}

export function findCategoryByName<T extends { id?: string; _id?: string; name: string }>(
  categoryName: string | null | undefined,
  categories: T[]
): T | undefined {
  if (!categoryName) return undefined;
  const target = categoryName.trim().toLowerCase();
  return categories.find((c) => (c.name || '').trim().toLowerCase() === target);
}

export function findCategoryIdForTemplateKey<T extends { id?: string; _id?: string; name: string }>(
  templateKey: string | null | undefined,
  categories: T[]
): string {
  const canonical = normalizeTemplateKeyAlias(templateKey);
  if (!canonical) return '';
  if (canonical === 'material_1') {
    return canonical;
  }
  const match = categories.find(
    (c) => getTemplateKeyForCategoryName(c.name) === canonical
  );
  if (match) {
    return match.id || match._id || '';
  }
  if (canonical === 'bolts_nuts') {
    return 'material_2';
  }
  return '';
}

/**
 * Direct category name to opening sheet key map (used for keyword/legacy auto-detection).
 * Keys are normalized lowercased/trimmed category names.
 */
export const CATEGORY_TO_OPENING_SHEET: Record<string, string | null> = {
  // Exact category list mappings
  'canteen services': 'canteen_services',
  'materials - bolts & nuts': 'bolts_nuts',
  'materials - circuit breakers': 'circuit_breakers',
  'it equipment': 'it_related_items',
  'it related items': 'it_related_items',
  'material supplies': 'material_1',
  'material 1': 'material_1',
  'material 2': 'bolts_nuts',
  'materials 2': 'bolts_nuts',
  'materials - poles': 'poles_supply',
  'other': null,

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

  // Material 1 & Material 2 (legacy Material Supply -> material_1)
  'materials supply': 'material_1',
  'material supply': 'material_1',
  'materials': 'material_1',
  'material': 'material_1',
  'stores': 'material_1',
  'goods': 'material_1',
  'supplies': 'material_1',
  'supply': 'material_1',
  'cables': 'material_1',
  'hardware': 'material_1',
  'equipment': 'material_1',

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
  if (/bolt|nut|washer|material\s*2/i.test(normalized)) return 'bolts_nuts';
  if (/material|goods|store|suppl|cable|hardware|equip/i.test(normalized)) return 'material_1';

  return null;
}

/**
 * Helper to get user-friendly label of an opening sheet key
 */
export function getOpeningSheetLabel(key: string | null | undefined): string {
  if (!key) return '';
  const normalized = normalizeTemplateKeyAlias(key);
  const opt = OPENING_SHEET_OPTIONS.find(o => o.key === normalized || o.key === key);
  return opt ? opt.label : (normalized || key);
}

/**
 * Auto-selects the Opening Sheet template key from tender category, items, and description.
 */
export function resolveOpeningSheetForTender({
  category,
  description,
  items,
}: {
  category?: string | null;
  description?: string | null;
  items?: Array<{ plCode?: string; description?: string }>;
}): { templateKey: string | null; reason: string } {
  const baseKey = getOpeningSheetForCategory(category);
  if (!baseKey) {
    return { templateKey: null, reason: '' };
  }

  if (baseKey === 'material_1' || baseKey === 'materials_supply') {
    const combinedText = [
      description || '',
      ...(Array.isArray(items) ? items.map((i) => `${i.plCode || ''} ${i.description || ''}`) : []),
    ]
      .join(' ')
      .toLowerCase();

    if (/\b(breaker|mccb|mcb|acb)\b/i.test(combinedText)) {
      return { templateKey: 'circuit_breakers', reason: 'Circuit Breakers keyword/item' };
    }
    if (/\b(bolt|nut|washer)\b/i.test(combinedText)) {
      return { templateKey: 'bolts_nuts', reason: 'Bolts & Nuts keyword/item' };
    }
    if (/\bpole\b/i.test(combinedText)) {
      return { templateKey: 'poles_supply', reason: 'Poles Supply keyword/item' };
    }
  }

  return { templateKey: baseKey, reason: `Category: ${category}` };
}
