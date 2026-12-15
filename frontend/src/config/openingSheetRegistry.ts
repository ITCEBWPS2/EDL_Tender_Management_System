export interface OpeningSheetRegistryEntry {
  key: string;
  label: string;
  sidebarLabel: string;
  routeSlug: string;
  builder: string | null;
  hasTemplate: boolean;
  showInSidebar: boolean;
  showInPrimaryDropdown: boolean;
  categoryNames: string[];
  aliases: string[];
  description: string;
}

/**
 * Single Source of Truth for all Opening Sheet types across:
 * - Clerk 1 Tender Form Section 2 ("Opening Sheet Type")
 * - Section 1 Category -> Section 2 auto-selection
 * - Sidebar "Opening Sheets" menu
 * - Opening Sheet Editor "Sheet Type (Template)" dropdown
 * - Opening Sheet Picker / List pages & Excel Import
 *
 * Keep in sync with backend/src/config/openingSheetConfig.js (OPENING_SHEET_REGISTRY).
 */
export const OPENING_SHEET_REGISTRY: OpeningSheetRegistryEntry[] = [
  {
    key: 'building_rental',
    label: 'Renting Building',
    sidebarLabel: 'Building Rental',
    routeSlug: 'building-rental',
    builder: 'building_rental',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Renting Building', 'Building Rental', 'Renting of Buildings'],
    aliases: [
      'building_rental',
      'building-rental',
      'renting building',
      'renting_building',
      'building rental',
      'renting of buildings'
    ],
    description: 'Building Rental (4 Columns, Standard Top Block)'
  },
  {
    key: 'vehicle_hiring',
    label: 'Hiring Vehicle',
    sidebarLabel: 'Vehicle Hiring',
    routeSlug: 'vehicle-hiring',
    builder: 'vehicle_hiring',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Hiring Vehicle', 'Vehicle Hiring'],
    aliases: [
      'vehicle_hiring',
      'vehicle-hiring',
      'hiring vehicle',
      'hiring_vehicle',
      'vehicle hiring'
    ],
    description: 'Vehicle Hiring (15 Columns Grouped, BOC Officials & Receipt Block)'
  },
  {
    key: 'security_services',
    label: 'Security',
    sidebarLabel: 'Security Services',
    routeSlug: 'security-services',
    builder: 'security_services',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Security', 'Security Services'],
    aliases: [
      'security_services',
      'security-services',
      'security',
      'security services'
    ],
    description: 'Security Services (19 Columns, 2-Row Bidder Blocks & BOC Officials)'
  },
  {
    key: 'janitorial_services',
    label: 'Janitorial',
    sidebarLabel: 'Janitorial Services',
    routeSlug: 'janitorial-services',
    builder: 'janitorial_services',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Janitorial', 'Janitorial Services'],
    aliases: [
      'janitorial_services',
      'janitorial-services',
      'janitorial',
      'janitorial services'
    ],
    description: 'Janitorial Services (14 Columns, Location Rows + Total Row & BOC Officials)'
  },
  {
    key: 'canteen_services',
    label: 'Canteen',
    sidebarLabel: 'Canteen Services',
    routeSlug: 'canteen-services',
    builder: 'canteen_services',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Canteen', 'Canteen Services'],
    aliases: [
      'canteen_services',
      'canteen-services',
      'canteen',
      'canteen services'
    ],
    description: 'Canteen Services (A4 Portrait, Sinhala item list, 3 applicants & Opening Committee)'
  },
  {
    key: 'civil_boq_numbered',
    label: 'Civil',
    sidebarLabel: 'Civil Works',
    routeSlug: 'civil',
    builder: 'civil_boq_numbered',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Civil', 'Civil Works', 'Works'],
    aliases: [
      'civil_boq_numbered',
      'civil',
      'civil-works',
      'civil_works',
      'civil works',
      'works'
    ],
    description: 'Civil Works (BOQ Columns & BOC Officials)'
  },
  {
    key: 'material_1',
    label: 'Materials',
    sidebarLabel: 'Material Supplies',
    routeSlug: 'material-1',
    builder: 'material_1',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Materials', 'Material Supplies', 'Material 1', 'Materials 1', 'Goods', 'Supply'],
    aliases: [
      'material_1',
      'material-1',
      'material_supply',
      'materials_supply',
      'material-supply',
      'materials-supply',
      'materials',
      'material supplies',
      'material 1',
      'materials 1'
    ],
    description: 'Material Supplies (13 Columns, Item Rows & BOC Officials)'
  },
  {
    key: 'it_related_items',
    label: 'IT Equipment',
    sidebarLabel: 'IT Equipment',
    routeSlug: 'it-related-items',
    builder: 'it_related_items',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['IT Equipment', 'IT Related Items', 'IT Relevant Items'],
    aliases: [
      'it_related_items',
      'it-related-items',
      'it-relevant-items',
      'it_relevant_items',
      'it equipment',
      'it_equipment',
      'it related items',
      'it relevant items'
    ],
    description: 'IT Equipment (9 Columns, 5 Bidder Rows & BOC Officials)'
  },
  {
    key: 'poles_supply',
    label: 'Poles',
    sidebarLabel: 'Poles Supply',
    routeSlug: 'poles-supply',
    builder: 'poles_supply',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Poles', 'Poles Supply', 'Materials - Poles'],
    aliases: [
      'poles_supply',
      'poles-supply',
      'poles',
      'poles supply',
      'materials - poles'
    ],
    description: 'Poles Supply (14 Columns, Bidder Rows & BOC Officials)'
  },
  {
    key: 'lot_wise_bids',
    label: 'Unserviceable Items',
    sidebarLabel: 'Unserviceable Items',
    routeSlug: 'unserviceable-items',
    builder: 'lot_wise_bids',
    hasTemplate: true,
    showInSidebar: true,
    showInPrimaryDropdown: true,
    categoryNames: ['Unserviceable Items', 'Lot-wise Bids', 'Lot-wise Bids (Unserviceable Items)'],
    aliases: [
      'lot_wise_bids',
      'lot-wise-bids',
      'unserviceable_items',
      'unserviceable-items',
      'unserviceable items',
      'lot-wise bids',
      'lot-wise bids (unserviceable items)'
    ],
    description: 'Unserviceable Items / Lot-wise Bids (12 Columns, Lot Rows & BOC Officials)'
  },
  {
    key: 'circuit_breakers',
    label: 'Circuit Breakers',
    sidebarLabel: 'Circuit Breakers',
    routeSlug: 'circuit-breakers',
    builder: 'circuit_breakers',
    hasTemplate: true,
    showInSidebar: false,
    showInPrimaryDropdown: false,
    categoryNames: ['Materials - Circuit Breakers', 'Circuit Breakers'],
    aliases: [
      'circuit_breakers',
      'circuit-breakers',
      'circuit breakers',
      'materials - circuit breakers'
    ],
    description: 'Circuit Breakers (13 Columns, 4 Bidder Rows, Bid Security Group & BOC Officials)'
  },
  {
    key: 'bolts_nuts',
    label: 'Bolts & Nuts',
    sidebarLabel: 'Bolts & Nuts',
    routeSlug: 'material-2',
    builder: 'bolts_nuts',
    hasTemplate: true,
    showInSidebar: false,
    showInPrimaryDropdown: false,
    categoryNames: ['Materials - Bolts & Nuts', 'Material 2', 'Materials 2', 'Bolts & Nuts', 'Materials 2 - Bolts & Nuts'],
    aliases: [
      'bolts_nuts',
      'bolts-nuts',
      'material_2',
      'material-2',
      'bolts & nuts',
      'material 2',
      'materials 2',
      'materials - bolts & nuts',
      'materials 2 - bolts & nuts'
    ],
    description: 'Bolts & Nuts (14 Columns, Item Rows, Bid Security Group & BOC Officials)'
  },
  {
    key: 'civil_boq_named',
    label: 'Civil Works (Named BOQ)',
    sidebarLabel: 'Civil Works (Named BOQ)',
    routeSlug: 'civil-named',
    builder: 'civil_boq_named',
    hasTemplate: true,
    showInSidebar: false,
    showInPrimaryDropdown: false,
    categoryNames: [],
    aliases: ['civil_boq_named'],
    description: 'Civil Works (Named BOQ Schedule)'
  },
  {
    key: 'other',
    label: 'Other',
    sidebarLabel: 'Other',
    routeSlug: '',
    builder: null,
    hasTemplate: false,
    showInSidebar: false,
    showInPrimaryDropdown: true,
    categoryNames: ['Other'],
    aliases: ['other'],
    description: 'Other (No opening sheet template)'
  }
];

function canonicalToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

export const REGISTRY_BY_KEY: Record<string, OpeningSheetRegistryEntry> = {};
export const SLUG_TO_KEY: Record<string, string> = {};
export const ALIAS_TO_KEY: Record<string, string> = {};
export const CATEGORY_NAME_TO_KEY: Record<string, string> = {};
export const TOKEN_TO_KEY: Record<string, string> = {};

for (const entry of OPENING_SHEET_REGISTRY) {
  REGISTRY_BY_KEY[entry.key] = entry;
  TOKEN_TO_KEY[canonicalToken(entry.key)] = entry.key;
  TOKEN_TO_KEY[canonicalToken(entry.label)] = entry.key;
  TOKEN_TO_KEY[canonicalToken(entry.sidebarLabel)] = entry.key;
  if (entry.routeSlug) {
    SLUG_TO_KEY[entry.routeSlug] = entry.key;
    TOKEN_TO_KEY[canonicalToken(entry.routeSlug)] = entry.key;
  }
  for (const cat of entry.categoryNames) {
    CATEGORY_NAME_TO_KEY[cat.trim().toLowerCase()] = entry.key;
    TOKEN_TO_KEY[canonicalToken(cat)] = entry.key;
  }
  for (const alias of entry.aliases) {
    ALIAS_TO_KEY[alias.trim().toLowerCase()] = entry.key;
    TOKEN_TO_KEY[canonicalToken(alias)] = entry.key;
  }
}

// Legacy URL route slugs
SLUG_TO_KEY['material-supply'] = 'material_1';
SLUG_TO_KEY['materials-supply'] = 'material_1';
SLUG_TO_KEY['materials'] = 'material_1';
SLUG_TO_KEY['canteen'] = 'canteen_services';
SLUG_TO_KEY['it-relevant-items'] = 'it_related_items';
SLUG_TO_KEY['bolts-nuts'] = 'bolts_nuts';

export function normalizeRegistryKey(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (REGISTRY_BY_KEY[lower]) return lower;
  if (ALIAS_TO_KEY[lower]) return ALIAS_TO_KEY[lower];
  if (SLUG_TO_KEY[lower]) return SLUG_TO_KEY[lower];
  if (CATEGORY_NAME_TO_KEY[lower]) return CATEGORY_NAME_TO_KEY[lower];
  const token = canonicalToken(trimmed);
  if (TOKEN_TO_KEY[token]) return TOKEN_TO_KEY[token];
  return trimmed;
}

export function getRegistryEntry(raw?: string | null): OpeningSheetRegistryEntry | null {
  const key = normalizeRegistryKey(raw);
  return key ? (REGISTRY_BY_KEY[key] || null) : null;
}

export function hasOpeningSheetTemplate(raw?: string | null): boolean {
  const entry = getRegistryEntry(raw);
  return Boolean(entry && entry.hasTemplate);
}

export function resolveCategoryNameToSheetKey(categoryName?: string | null): string | null {
  if (!categoryName) return null;
  const norm = String(categoryName).trim().toLowerCase();
  if (!norm) return null;
  return CATEGORY_NAME_TO_KEY[norm] || TOKEN_TO_KEY[canonicalToken(categoryName)] || null;
}

export function getSidebarOpeningSheetEntries(): OpeningSheetRegistryEntry[] {
  return OPENING_SHEET_REGISTRY.filter((entry) => entry.showInSidebar);
}

export function getSection2DropdownEntries(selectedKey?: string | null): OpeningSheetRegistryEntry[] {
  const base = OPENING_SHEET_REGISTRY.filter((entry) => entry.showInPrimaryDropdown);
  const norm = normalizeRegistryKey(selectedKey);
  if (norm && REGISTRY_BY_KEY[norm] && !base.some((e) => e.key === norm)) {
    return [...base, REGISTRY_BY_KEY[norm]];
  }
  return base;
}

export function getEditorOpeningSheetEntries(): OpeningSheetRegistryEntry[] {
  return OPENING_SHEET_REGISTRY.filter((entry) => entry.hasTemplate);
}
