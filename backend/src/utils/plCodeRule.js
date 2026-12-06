/*
 * Shared helper for conditional PL Code requirement.
 * Materials / Goods / Stores / Supplies / Equipment / Poles / Cables / Hardware categories require a PL Code.
 * Other categories (Services, Works, Consultancy, Hiring Vehicle, Janitorial, Security, Renting Building, Civil, Other) make PL Code optional.
 *
 * PL Code format: one letter (A-Z) followed by exactly 4 digits, e.g. A0012, B3801.
 * Regex: /^[A-Z]\d{4}$/
 */

/** Regex for the PL Code format: one uppercase letter + exactly 5 digits. */
const PL_CODE_REGEX = /^[A-Z]\d{5}$/;

/** Placeholder text shown in PL Code input fields. */
const PL_CODE_PLACEHOLDER = 'A02122';

/** Help text shown below PL Code input fields. */
const PL_CODE_HELP_TEXT = 'One letter followed by 5 digits, e.g. A02122';

function formatPlCodeDisplay(value) {
  const norm = normalizePlCode(value);
  if (!norm) return '';
  if (/^[A-Z]\d{5}$/.test(norm)) {
    return `${norm[0]} ${norm.slice(1, 3)} ${norm.slice(3, 5)} ${norm.slice(5)}`;
  }
  return norm;
}

/**
 * Normalize a PL Code value: trim whitespace, convert to uppercase, remove internal spaces.
 * Returns '' for empty/null/undefined values.
 */
function normalizePlCode(value) {
  if (!value) return '';
  return String(value).trim().toUpperCase().replace(/\s/g, '');
}

const PL_CODE_REQUIRED_CATEGORIES = [
  'Materials',
  'Goods',
  'Stores',
  'Supplies',
  'Equipment',
  'Poles',
  'Cables',
  'Hardware'
];

/**
 * Returns true if the given category (string or Category object) requires a PL Code.
 * Comparison is case-insensitive and trims whitespace.
 */
function isPlCodeRequired(category, categoryDoc) {
  if (categoryDoc && typeof categoryDoc === 'object') {
    if (typeof categoryDoc.requires_pl_code === 'boolean') {
      return categoryDoc.requires_pl_code;
    }
    if (typeof categoryDoc.requiresPlCode === 'boolean') {
      return categoryDoc.requiresPlCode;
    }
  }

  if (category === undefined || category === null || category === '') return false;

  let categoryName = '';
  if (typeof category === 'object') {
    if (typeof category.requires_pl_code === 'boolean') return category.requires_pl_code;
    if (typeof category.requiresPlCode === 'boolean') return category.requiresPlCode;
    categoryName = category.name || category.label || category.category_name || category.category || '';
  } else {
    categoryName = String(category);
  }

  const cleaned = categoryName.trim().toLowerCase();
  if (!cleaned) return false;

  return PL_CODE_REQUIRED_CATEGORIES.some(
    (c) => c.toLowerCase() === cleaned
  );
}

module.exports = {
  PL_CODE_REGEX,
  PL_CODE_PLACEHOLDER,
  PL_CODE_HELP_TEXT,
  normalizePlCode,
  formatPlCodeDisplay,
  PL_CODE_REQUIRED_CATEGORIES,
  isPlCodeRequired,
  isPlRequired: isPlCodeRequired
};
