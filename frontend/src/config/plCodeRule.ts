/* Shared helper for conditional PL Code requirement (frontend) */

export const PL_CODE_REGEX = /^[A-Z]\d{4}$/;
export const PL_CODE_PLACEHOLDER = 'A0012';
export const PL_CODE_HELP_TEXT = 'One letter followed by 4 digits (optional), for example A0012';
export const PL_CODE_HELP_TEXT_OPTIONAL = 'One letter followed by 4 digits (optional)';

export function normalizePlCode(value: any): string {
  if (value === null || value === undefined) return '';
  return String(value).trim().toUpperCase().replace(/\s/g, '');
}

export const PL_CODE_REQUIRED_CATEGORIES: string[] = [
  'Materials',
  'Goods',
  'Stores',
  'Supplies',
  'Equipment',
  'Poles',
  'Cables',
  'Hardware'
];

export interface CategoryLike {
  id?: string;
  _id?: string;
  name?: string;
  label?: string;
  category?: string;
  category_name?: string;
  requiresPlCode?: boolean;
  requires_pl_code?: boolean;
}

/**
 * Returns true if the given category requires a PL Code.
 * Null-safe: returns false if category is undefined, null, or empty string.
 * Supports string (name or id) or Category-like object.
 * Checks category object flag if present, otherwise checks category name against
 * PL_CODE_REQUIRED_CATEGORIES (case-insensitive, trimmed).
 */
export function isPlCodeRequired(
  category?: string | CategoryLike | null,
  categoryObj?: CategoryLike | null
): boolean {
  if (categoryObj && typeof categoryObj === 'object') {
    if (typeof categoryObj.requiresPlCode === 'boolean') return categoryObj.requiresPlCode;
    if (typeof categoryObj.requires_pl_code === 'boolean') return categoryObj.requires_pl_code;
  }

  if (category === undefined || category === null || category === '') return false;

  let categoryName = '';
  if (typeof category === 'object') {
    if (typeof category.requiresPlCode === 'boolean') return category.requiresPlCode;
    if (typeof category.requires_pl_code === 'boolean') return category.requires_pl_code;
    categoryName = category.name || category.label || category.category_name || category.category || '';
  } else {
    categoryName = String(category);
  }

  const cleaned = categoryName.trim().toLowerCase();
  if (!cleaned) return false;

  return PL_CODE_REQUIRED_CATEGORIES.some(c => c.toLowerCase() === cleaned);
}

// Convenient alias for backwards compatibility
export const isPlRequired = isPlCodeRequired;
