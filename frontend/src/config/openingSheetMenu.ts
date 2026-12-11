/**
 * Single source of truth for the Opening Sheets sidebar menu and template registry.
 *
 * - `label`: full template label (used in editor dropdowns, preview titles, file names, Section 2).
 * - `menuLabel`: concise sidebar display label (used ONLY by the sidebar).
 * - `showInSidebar`: set to `false` to hide from the sidebar while keeping the template active in
 *   the registry, editor dropdown, category mapping, and direct URLs.
 */

export interface OpeningSheetMenuItem {
  key: string;
  label: string;
  menuLabel: string;
  templateKey: string;
  slug: string;
  path?: string;
  showInSidebar?: boolean;
  alwaysUseSelectionPage?: boolean;
  baseTemplateKey?: string;
  description?: string;
}

export const OPENING_SHEET_MENU: OpeningSheetMenuItem[] = [
  {
    key: 'building_rental',
    label: 'Building Rental',
    menuLabel: 'Building Rental',
    templateKey: 'building_rental',
    slug: 'building-rental',
    path: '/clerk/clerk1/opening-sheet?template=building_rental',
    showInSidebar: true,
  },
  {
    key: 'vehicle_hiring',
    label: 'Vehicle Hiring',
    menuLabel: 'Vehicle Hiring',
    templateKey: 'vehicle_hiring',
    slug: 'vehicle-hiring',
    path: '/clerk/clerk1/opening-sheet?template=vehicle_hiring',
    showInSidebar: true,
  },
  {
    key: 'security_services',
    label: 'Security Services',
    menuLabel: 'Security',
    templateKey: 'security_services',
    slug: 'security-services',
    path: '/clerk/clerk1/opening-sheet?template=security_services',
    showInSidebar: true,
  },
  {
    key: 'janitorial_services',
    label: 'Janitorial Services',
    menuLabel: 'Janitorial',
    templateKey: 'janitorial_services',
    slug: 'janitorial-services',
    path: '/clerk/clerk1/opening-sheet?template=janitorial_services',
    showInSidebar: true,
  },
  {
    key: 'canteen_services',
    label: 'Canteen Services',
    menuLabel: 'Canteen',
    templateKey: 'canteen_services',
    slug: 'canteen-services',
    baseTemplateKey: 'janitorial_services',
    description: 'Canteen Services (A4 Portrait, Sinhala item list, 3 applicants & Opening Committee)',
    path: '/clerk/clerk1/opening-sheet?template=canteen_services',
    showInSidebar: true,
  },
  {
    key: 'civil_boq_numbered',
    label: 'Civil Works',
    menuLabel: 'Civil',
    templateKey: 'civil_boq_numbered',
    slug: 'civil',
    path: '/clerk/clerk1/opening-sheet?template=civil_boq_numbered',
    showInSidebar: true,
  },
  {
    key: 'material_1',
    label: 'Material 1',
    menuLabel: 'Materials 1',
    templateKey: 'material_1',
    slug: 'material-1',
    alwaysUseSelectionPage: true,
    path: '/clerk/clerk1/opening-sheets/material-1',
    showInSidebar: true,
  },
  {
    key: 'bolts_nuts',
    label: 'Materials 2 - Bolts & Nuts',
    menuLabel: 'Materials 2',
    templateKey: 'bolts_nuts',
    slug: 'material-2',
    alwaysUseSelectionPage: true,
    description: 'Materials 2 - Bolts & Nuts (14 Columns, Item Rows, Bid Security Group & BOC Officials)',
    path: '/clerk/clerk1/opening-sheets/material-2',
    showInSidebar: true,
  },
  {
    key: 'poles_supply',
    label: 'Poles Supply',
    menuLabel: 'Poles',
    templateKey: 'poles_supply',
    slug: 'poles-supply',
    path: '/clerk/clerk1/opening-sheet?template=poles_supply',
    showInSidebar: true,
  },
  {
    key: 'it_related_items',
    label: 'IT Related Items',
    menuLabel: 'IT Related Items',
    templateKey: 'it_related_items',
    slug: 'it-related-items',
    path: '/clerk/clerk1/opening-sheet?template=it_related_items',
    showInSidebar: true,
  },
  {
    key: 'circuit_breakers',
    label: 'Circuit Breakers',
    menuLabel: 'Circuit Breakers',
    templateKey: 'circuit_breakers',
    slug: 'circuit-breakers',
    baseTemplateKey: 'material_1',
    description: 'Circuit Breakers (13 Columns, 4 Bidder Rows, Bid Security Group & BOC Officials)',
    path: '/clerk/clerk1/opening-sheet?template=circuit_breakers',
    showInSidebar: false,
  },
];

export function buildOpeningSheetUrl({
  clerkId = 'clerk1',
  tenderId,
  templateKey,
  slug,
}: {
  clerkId?: string;
  tenderId?: string | null;
  templateKey: string;
  slug?: string;
}): string {
  if (tenderId) {
    return `/clerk/${clerkId}/tenders/${encodeURIComponent(tenderId)}/opening-sheet?template=${encodeURIComponent(templateKey)}`;
  }
  if (slug) {
    return `/clerk/${clerkId}/opening-sheets/${slug}`;
  }
  return `/clerk/${clerkId}/records`;
}

/**
 * Items displayed in the Clerk sidebar Opening Sheets group (excludes hidden templates).
 */
export function getSidebarOpeningSheetItems(): OpeningSheetMenuItem[] {
  return OPENING_SHEET_MENU.filter(
    (item) => item.showInSidebar !== false && Boolean(item.templateKey)
  );
}

/**
 * All selectable template items from OPENING_SHEET_MENU (including hidden-from-sidebar items).
 */
export function getSelectableOpeningSheetItems(): OpeningSheetMenuItem[] {
  return OPENING_SHEET_MENU.filter((item) => Boolean(item.templateKey));
}
