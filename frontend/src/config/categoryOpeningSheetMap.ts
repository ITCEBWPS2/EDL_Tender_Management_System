import {
  OPENING_SHEET_REGISTRY,
  REGISTRY_BY_KEY,
  SLUG_TO_KEY,
  ALIAS_TO_KEY,
  CATEGORY_NAME_TO_KEY,
  normalizeRegistryKey,
  getRegistryEntry,
  hasOpeningSheetTemplate,
  resolveCategoryNameToSheetKey,
} from './openingSheetRegistry';

export interface OpeningSheetOption {
  value: string;
  label: string;
  slug: string;
  categoryNames: string[];
  hasTemplate: boolean;
}

export const OPENING_SHEET_OPTIONS: OpeningSheetOption[] = OPENING_SHEET_REGISTRY
  .filter((entry) => entry.hasTemplate)
  .map((entry) => ({
    value: entry.key,
    label: entry.label,
    slug: entry.routeSlug,
    categoryNames: entry.categoryNames,
    hasTemplate: entry.hasTemplate,
  }));

export const SHEET_TYPE_KEY_TO_SLUG: Record<string, string> = OPENING_SHEET_REGISTRY.reduce(
  (acc, entry) => {
    if (entry.routeSlug) {
      acc[entry.key] = entry.routeSlug;
    }
    return acc;
  },
  {} as Record<string, string>
);

export const SHEET_SLUG_TO_TYPE_KEY: Record<string, string> = { ...SLUG_TO_KEY };

export const EXACT_CATEGORY_TO_TEMPLATE: Record<string, string> = Object.fromEntries(
  Object.entries(CATEGORY_NAME_TO_KEY).filter(([, key]) => Boolean(REGISTRY_BY_KEY[key]?.hasTemplate))
);

export const TEMPLATE_KEY_ALIASES: Record<string, string> = { ...ALIAS_TO_KEY };

export const CATEGORY_TO_OPENING_SHEET: Record<string, string> = { ...EXACT_CATEGORY_TO_TEMPLATE };

export const OPENING_SHEET_DESCRIPTION_PREFIX = 'Opening Schedule for ';
export const SHEET_FOOTER_LABEL = 'WPSII';

export function buildSheetDescription(tenderDescription: string): string {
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

export function normalizeTemplateKeyAlias(key: string | null | undefined): string {
  return normalizeRegistryKey(key);
}

export function hasTemplate(sheetType: string | null | undefined): boolean {
  return hasOpeningSheetTemplate(sheetType);
}

/**
 * Exact category name -> template key lookup.
 * Returns null when the category has no opening sheet template (e.g. "Other" or unknown).
 */
export function getTemplateKeyForCategoryName(categoryName: string | null | undefined): string | null {
  const key = resolveCategoryNameToSheetKey(categoryName);
  if (!key || !hasOpeningSheetTemplate(key)) {
    return null;
  }
  return key;
}

/**
 * Resolves a Section 1 category name to the Section 2 dropdown value (including "other").
 */
export function getSection2ValueForCategoryName(categoryName: string | null | undefined): string {
  const key = resolveCategoryNameToSheetKey(categoryName);
  return key || '';
}

export function getOpeningSheetForCategory(category: string | null | undefined): string | null {
  return getTemplateKeyForCategoryName(category);
}

export function findCategoryIdForTemplateKey<T extends { id?: string; _id?: string; name: string }>(
  templateKey: string | null | undefined,
  categories: T[]
): string | null {
  if (!templateKey) return null;
  const canonical = normalizeRegistryKey(templateKey);
  if (!canonical) return null;

  const exactCat = categories.find(
    (c) => resolveCategoryNameToSheetKey(c.name) === canonical
  );
  if (exactCat) {
    return String(exactCat.id || exactCat._id || '');
  }
  if (canonical === 'material_1' || canonical === 'circuit_breakers') {
    const matCat = categories.find((c) => resolveCategoryNameToSheetKey(c.name) === 'material_1');
    if (matCat) return String(matCat.id || matCat._id || '');
    return 'material_1';
  }
  if (canonical === 'bolts_nuts') {
    const boltsCat = categories.find((c) => resolveCategoryNameToSheetKey(c.name) === 'bolts_nuts');
    if (boltsCat) return String(boltsCat.id || boltsCat._id || '');
    return 'bolts_nuts';
  }
  return null;
}

export function getOpeningSheetLabel(keyOrAlias: string | null | undefined): string {
  if (!keyOrAlias) return '';
  const entry = getRegistryEntry(keyOrAlias);
  if (entry) return entry.label;
  return String(keyOrAlias);
}

export function getOpeningSheetSidebarLabel(keyOrAlias: string | null | undefined): string {
  if (!keyOrAlias) return '';
  const entry = getRegistryEntry(keyOrAlias);
  if (entry) return entry.sidebarLabel;
  return String(keyOrAlias);
}

export interface ResolveOpeningSheetParams {
  category?: string | null;
  openingSheetCategoryId?: string | null;
  openingSheetType?: string | null;
  openingSheetTypeSource?: string | null;
  openingSheetOverridden?: boolean;
  categories?: Array<{ id?: string; _id?: string; name: string }>;
}

export interface ResolvedOpeningSheetState {
  /** Selected value for the Section 2 dropdown (canonical key, 'other', or '') */
  selectedKey: string;
  /** Canonical template key when a template exists, otherwise '' (e.g. for 'other') */
  sheetType: string;
  /** Source of the value ('auto' | 'manual') */
  source: 'auto' | 'manual';
  /** Unrecognized legacy value (only when neither registry nor categories matched) */
  unknownStoredValue: string | null;
}

/**
 * Resolves a loaded tender record's Section 2 Opening Sheet Type state into a canonical key.
 * Converts old label-style values ("Canteen", "Canteen Services", "Civil") and old category IDs
 * into their canonical template key in memory.
 */
export function resolveOpeningSheetForTender({
  category,
  openingSheetCategoryId,
  openingSheetType,
  openingSheetTypeSource,
  openingSheetOverridden,
  categories = [],
}: ResolveOpeningSheetParams): ResolvedOpeningSheetState {
  const source: 'auto' | 'manual' =
    openingSheetTypeSource === 'manual' || openingSheetOverridden === true ? 'manual' : 'auto';

  const rawType = String(openingSheetType || '').trim();
  const rawCatId = String(openingSheetCategoryId || '').trim();

  if (rawType) {
    const normalizedKey = normalizeRegistryKey(rawType);
    const entry = REGISTRY_BY_KEY[normalizedKey];
    if (entry) {
      return {
        selectedKey: entry.key,
        sheetType: entry.hasTemplate ? entry.key : '',
        source,
        unknownStoredValue: null,
      };
    }
    return {
      selectedKey: rawType,
      sheetType: '',
      source,
      unknownStoredValue: rawType,
    };
  }

  if (rawCatId) {
    const matchedCat = categories.find((c) => String(c.id || c._id || '') === rawCatId);
    if (matchedCat) {
      const catKey = resolveCategoryNameToSheetKey(matchedCat.name);
      if (catKey && REGISTRY_BY_KEY[catKey]) {
        return {
          selectedKey: catKey,
          sheetType: REGISTRY_BY_KEY[catKey].hasTemplate ? catKey : '',
          source,
          unknownStoredValue: null,
        };
      }
      return {
        selectedKey: rawCatId,
        sheetType: '',
        source,
        unknownStoredValue: matchedCat.name,
      };
    }
    const idAsKey = normalizeRegistryKey(rawCatId);
    if (REGISTRY_BY_KEY[idAsKey]) {
      return {
        selectedKey: idAsKey,
        sheetType: REGISTRY_BY_KEY[idAsKey].hasTemplate ? idAsKey : '',
        source,
        unknownStoredValue: null,
      };
    }
    return {
      selectedKey: rawCatId,
      sheetType: '',
      source,
      unknownStoredValue: rawCatId,
    };
  }

  // Fallback: infer from Section 1 tender category
  const fromCat = resolveCategoryNameToSheetKey(category);
  if (fromCat && REGISTRY_BY_KEY[fromCat]) {
    return {
      selectedKey: fromCat,
      sheetType: REGISTRY_BY_KEY[fromCat].hasTemplate ? fromCat : '',
      source: 'auto',
      unknownStoredValue: null,
    };
  }

  return {
    selectedKey: '',
    sheetType: '',
    source: 'auto',
    unknownStoredValue: null,
  };
}
