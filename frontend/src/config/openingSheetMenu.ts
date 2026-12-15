import {
  OPENING_SHEET_REGISTRY,
  getSidebarOpeningSheetEntries,
} from './openingSheetRegistry';

export interface OpeningSheetMenuItem {
  key: string;
  label: string;
  menuLabel: string;
  templateKey: string;
  slug: string;
  path?: string;
  showInSidebar?: boolean;
  alwaysUseSelectionPage?: boolean;
}

export const OPENING_SHEET_MENU: OpeningSheetMenuItem[] = OPENING_SHEET_REGISTRY
  .filter((entry) => entry.hasTemplate && Boolean(entry.routeSlug))
  .map((entry) => ({
    key: entry.key,
    label: entry.label,
    menuLabel: entry.sidebarLabel,
    templateKey: entry.key,
    slug: entry.routeSlug,
    path: `/clerk/clerk1/opening-sheet?template=${encodeURIComponent(entry.key)}`,
    showInSidebar: entry.showInSidebar,
  }));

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
 * Items displayed in the Clerk sidebar Opening Sheets group.
 */
export function getSidebarOpeningSheetItems(): OpeningSheetMenuItem[] {
  const sidebarKeys = new Set(getSidebarOpeningSheetEntries().map((e) => e.key));
  return OPENING_SHEET_MENU.filter((item) => sidebarKeys.has(item.templateKey));
}

/**
 * All selectable template items from OPENING_SHEET_MENU (including hidden-from-sidebar items).
 */
export function getSelectableOpeningSheetItems(): OpeningSheetMenuItem[] {
  return OPENING_SHEET_MENU.filter((item) => Boolean(item.templateKey));
}
