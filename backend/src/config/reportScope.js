/**
 * Central configuration for report category mapping and scope resolution.
 * Each report (Poles, Materials, Services) belongs strictly to its scope.
 */

const REPORT_SCOPES = {
  POLES: 'poles',
  MATERIALS: 'materials',
  SERVICES: 'services'
};

// Category regex matchers per report
const REPORT_CATEGORY_MATCHERS = {
  poles: [/^.*pole.*$/i],
  materials: [/^(materials|stores|goods)$/i],
  services: [/^(services|janitorial|security|hiring vehicle|renting building|consultancy)$/i]
};

// Known display categories per report
const REPORT_CATEGORIES = {
  poles: ['Poles', 'Concrete Poles'],
  materials: ['Materials', 'Stores', 'Goods'],
  services: ['Services', 'Janitorial', 'Security', 'Hiring Vehicle', 'Renting Building', 'Consultancy']
};

/**
 * Checks whether a category string falls into the given report scope.
 * @param {string} category 
 * @param {'poles'|'materials'|'services'} scope 
 * @returns {boolean}
 */
function isCategoryInScope(category, scope) {
  if (!category || !scope) return false;
  const matchers = REPORT_CATEGORY_MATCHERS[scope.toLowerCase()];
  if (!matchers) return false;
  const trimmed = String(category).trim();
  return matchers.some(regex => regex.test(trimmed));
}

/**
 * Builds a MongoDB query condition for Record.category matching the scope.
 * @param {'poles'|'materials'|'services'} scope 
 * @returns {object}
 */
function getCategoryFilterForScope(scope) {
  const matchers = REPORT_CATEGORY_MATCHERS[scope.toLowerCase()];
  if (!matchers || matchers.length === 0) return {};
  if (matchers.length === 1) {
    return { category: { $regex: matchers[0] } };
  }
  return {
    $or: matchers.map(r => ({ category: { $regex: r } }))
  };
}

module.exports = {
  REPORT_SCOPES,
  REPORT_CATEGORY_MATCHERS,
  REPORT_CATEGORIES,
  isCategoryInScope,
  getCategoryFilterForScope
};
