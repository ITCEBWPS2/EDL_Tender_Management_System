/**
 * Shared EDL Email Generation and Validation Utilities
 *
 * Rules:
 * - Domain is configurable via EDL_EMAIL_DOMAIN (default: 'edl.lk')
 * - Strips professional, honorific, and academic titles/prefixes/suffixes
 * - Strips punctuation, initials, diacritics, and normalizes spacing
 * - Takes first real name and second real name to produce: firstname.secondname@domain
 * - Flags single-word names as { email, needsReview: true }
 */

const DEFAULT_EDL_DOMAIN = 'edl.lk';

function getEdlDomain() {
  const envDomain = typeof process !== 'undefined' && process.env && process.env.EDL_EMAIL_DOMAIN
    ? process.env.EDL_EMAIL_DOMAIN
    : DEFAULT_EDL_DOMAIN;
  return String(envDomain || DEFAULT_EDL_DOMAIN).trim().toLowerCase().replace(/^@/, '');
}

/**
 * Common honorifics, titles, and abbreviations to strip from full names
 */
const PREFIX_TITLES = [
  'eng', 'dr', 'mr', 'mrs', 'ms', 'miss', 'rev', 'prof', 'ch.eng', 'cheng',
  'eur.eng', 'eureng', 'attorney', 'hon', 'honorable', 'deshabandu', 'deshamanya',
  'vidya', 'justice'
];

const SUFFIX_QUALIFICATIONS = [
  'phd', 'ceng', 'c.eng', 'bsc', 'msc', 'mba', 'llb', 'llm', 'ba', 'ma', 'mbbs',
  'mdes', 'pmp', 'fiesl', 'miesl', 'eng'
];

/**
 * Cleans diacritics / accents from characters (e.g. é -> e)
 */
function removeDiacritics(str) {
  if (!str) return '';
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Builds suggested EDL email from a person's full name.
 *
 * @param {string} fullName
 * @param {string} [customDomain]
 * @returns {{ email: string, needsReview: boolean, words: string[] }}
 */
function buildEdlEmail(fullName, customDomain) {
  const domain = (customDomain || getEdlDomain()).toLowerCase().replace(/^@/, '');

  if (!fullName || typeof fullName !== 'string') {
    return { email: '', needsReview: true, words: [] };
  }

  // Normalize diacritics and convert to lowercase
  let clean = removeDiacritics(fullName).toLowerCase();

  // Replace curly apostrophes / quotes, punctuation with spaces
  clean = clean.replace(/[’'‛`]/g, '');
  clean = clean.replace(/[.,/#!$%^&*;:{}=\-_~()\[\]\\|<>?"+]/g, ' ');

  // Split into tokens
  let tokens = clean.split(/\s+/).filter(Boolean);

  // Remove common prefix titles from the beginning
  while (tokens.length > 0 && PREFIX_TITLES.includes(tokens[0])) {
    tokens.shift();
  }

  // Remove common suffix qualifications from the end
  while (tokens.length > 0 && SUFFIX_QUALIFICATIONS.includes(tokens[tokens.length - 1])) {
    tokens.pop();
  }

  // Filter out single-letter tokens (initials e.g. "k", "m")
  const realWords = tokens.filter(t => t.length > 1 && /^[a-z]+$/.test(t));

  if (realWords.length === 0) {
    // If only single letters existed, fallback to whatever alpha characters are available
    const letters = tokens.filter(t => /^[a-z]+$/.test(t));
    if (letters.length >= 2) {
      return {
        email: `${letters[0]}.${letters[1]}@${domain}`,
        needsReview: true,
        words: letters
      };
    }
    if (letters.length === 1) {
      return {
        email: `${letters[0]}@${domain}`,
        needsReview: true,
        words: letters
      };
    }
    return { email: '', needsReview: true, words: [] };
  }

  if (realWords.length === 1) {
    return {
      email: `${realWords[0]}@${domain}`,
      needsReview: true,
      words: realWords
    };
  }

  const firstName = realWords[0];
  const secondName = realWords[1];

  return {
    email: `${firstName}.${secondName}@${domain}`,
    needsReview: false,
    words: realWords
  };
}

/**
 * Checks if an email has a valid format and optionally belongs to the required domain.
 *
 * @param {string} email
 * @param {Object} [options]
 * @param {boolean} [options.requireEdlDomain=true]
 * @param {string} [options.allowedDomain]
 * @returns {{ valid: boolean, error: string | null, isEdlDomain: boolean }}
 */
function validateEdlEmail(email, options = {}) {
  const {
    requireEdlDomain = true,
    allowedDomain = getEdlDomain()
  } = options;

  if (!email || typeof email !== 'string' || !email.trim()) {
    return { valid: false, error: 'Email address is required', isEdlDomain: false };
  }

  const clean = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(clean)) {
    return { valid: false, error: 'Please enter a valid email format', isEdlDomain: false };
  }

  const domain = clean.split('@')[1];
  const targetDomain = allowedDomain.toLowerCase().replace(/^@/, '');
  const isEdl = domain === targetDomain;

  if (requireEdlDomain && !isEdl) {
    return {
      valid: false,
      error: `Email must belong to official EDL domain (@${targetDomain})`,
      isEdlDomain: false
    };
  }

  return { valid: true, error: null, isEdlDomain: isEdl };
}

module.exports = {
  getEdlDomain,
  buildEdlEmail,
  validateEdlEmail,
  DEFAULT_EDL_DOMAIN
};
