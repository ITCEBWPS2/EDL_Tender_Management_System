/**
 * Single source of truth for the Opening Sheets sidebar menu and template registry.
 *
 * How to add a new sheet type later:
 * - Top-level item: add `{ key: 'my_key', label: 'My Label', templateKey: 'my_key', slug: 'my-key' }` to `OPENING_SHEET_MENU`.
 * - Child item under a group (e.g. Material Supplies): add the entry to that group's `children` array.
 */

export interface OpeningSheetMenuItem {
  key: string;
  label: string;
  templateKey?: string;
  slug?: string;
  path?: string;
  alwaysUseSelectionPage?: boolean;
  baseTemplateKey?: string;
  description?: string;
  children?: OpeningSheetMenuItem[];
}

export const OPENING_SHEET_MENU: OpeningSheetMenuItem[] = [
  {
    key: 'building_rental',
    label: 'Building Rental',
    templateKey: 'building_rental',
    slug: 'building-rental',
    path: '/clerk/clerk1/opening-sheet?template=building_rental',
  },
  {
    key: 'vehicle_hiring',
    label: 'Vehicle Hiring',
    templateKey: 'vehicle_hiring',
    slug: 'vehicle-hiring',
    path: '/clerk/clerk1/opening-sheet?template=vehicle_hiring',
  },
  {
    key: 'security_services',
    label: 'Security Services',
    templateKey: 'security_services',
    slug: 'security-services',
    path: '/clerk/clerk1/opening-sheet?template=security_services',
  },
  {
    key: 'janitorial_services',
    label: 'Janitorial Services',
    templateKey: 'janitorial_services',
    slug: 'janitorial-services',
    path: '/clerk/clerk1/opening-sheet?template=janitorial_services',
  },
  {
    // TODO: layout pending official document (clone of Janitorial Services)
    key: 'canteen_services',
    label: 'Canteen Services',
    templateKey: 'canteen_services',
    slug: 'canteen-services',
    baseTemplateKey: 'janitorial_services',
    description: 'Canteen Services (clone of Janitorial layout, pending official format)',
    path: '/clerk/clerk1/opening-sheet?template=canteen_services',
  },
  {
    key: 'civil_boq_numbered',
    label: 'Civil Works',
    templateKey: 'civil_boq_numbered',
    slug: 'civil',
    path: '/clerk/clerk1/opening-sheet?template=civil_boq_numbered',
  },
  {
    key: 'material_supplies_group',
    label: 'Material Supplies',
    children: [
      {
        key: 'material_1',
        label: 'Material 1',
        templateKey: 'material_1',
        slug: 'material-1',
        alwaysUseSelectionPage: true,
        path: '/clerk/clerk1/opening-sheets/material-1',
      },
      {
        key: 'material_2',
        label: 'Material 2',
        templateKey: 'material_2',
        slug: 'material-2',
        alwaysUseSelectionPage: true,
        path: '/clerk/clerk1/opening-sheets/material-2',
      },
      {
        key: 'poles_supply',
        label: 'Poles Supply',
        templateKey: 'poles_supply',
        slug: 'poles-supply',
        path: '/clerk/clerk1/opening-sheet?template=poles_supply',
      },
      {
        key: 'circuit_breakers',
        label: 'Circuit Breakers',
        templateKey: 'circuit_breakers',
        slug: 'circuit-breakers',
        baseTemplateKey: 'material_1',
        description: 'Circuit Breakers (13 Columns, 4 Bidder Rows, Bid Security Group & BOC Officials)',
        path: '/clerk/clerk1/opening-sheet?template=circuit_breakers',
      },
      {
        key: 'bolts_nuts',
        label: 'Bolts & Nuts',
        templateKey: 'bolts_nuts',
        slug: 'bolts-nuts',
        baseTemplateKey: 'material_1',
        description: 'Bolts & Nuts (14 Columns, Item Rows, Bid Security Group & BOC Officials)',
        path: '/clerk/clerk1/opening-sheet?template=bolts_nuts',
      },
    ],
  },
  {
    key: 'it_related_items',
    label: 'IT Equipment',
    templateKey: 'it_related_items',
    slug: 'it-related-items',
    path: '/clerk/clerk1/opening-sheet?template=it_related_items',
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
 * Flatten OPENING_SHEET_MENU into selectable template items.
 */
export function getSelectableOpeningSheetItems(): OpeningSheetMenuItem[] {
  const result: OpeningSheetMenuItem[] = [];
  for (const item of OPENING_SHEET_MENU) {
    if (item.children && item.children.length > 0) {
      result.push(...item.children);
    } else if (item.templateKey) {
      result.push(item);
    }
  }
  return result;
}
