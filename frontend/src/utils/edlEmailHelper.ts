/**
 * Frontend EDL Email Helper
 */

export const DEFAULT_EDL_DOMAIN = 'edl.lk';

export function getEdlDomain(): string {
  const envDomain = (import.meta as any).env?.VITE_EDL_EMAIL_DOMAIN;
  return String(envDomain || DEFAULT_EDL_DOMAIN).trim().toLowerCase().replace(/^@/, '');
}

export function isAllowNonEdlEmails(): boolean {
  const allow = (import.meta as any).env?.VITE_ALLOW_NON_EDL_EMAILS;
  return allow === 'true' || allow === true;
}

const PREFIX_TITLES = [
  'eng', 'dr', 'mr', 'mrs', 'ms', 'miss', 'rev', 'prof', 'ch.eng', 'cheng',
  'eur.eng', 'eureng', 'attorney', 'hon', 'honorable', 'deshabandu', 'deshamanya',
  'vidya', 'justice'
];

const SUFFIX_QUALIFICATIONS = [
  'phd', 'ceng', 'c.eng', 'bsc', 'msc', 'mba', 'llb', 'llm', 'ba', 'ma', 'mbbs',
  'mdes', 'pmp', 'fiesl', 'miesl', 'eng'
];

function removeDiacritics(str: string): string {
  if (!str) return '';
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function buildEdlEmail(fullName: string, customDomain?: string): { email: string; needsReview: boolean; words: string[] } {
  const domain = (customDomain || getEdlDomain()).toLowerCase().replace(/^@/, '');

  if (!fullName || typeof fullName !== 'string') {
    return { email: '', needsReview: true, words: [] };
  }

  let clean = removeDiacritics(fullName).toLowerCase();
  clean = clean.replace(/[’'‛`]/g, '');
  clean = clean.replace(/[.,/#!$%^&*;:{}=\-_~()\[\]\\|<>?"+]/g, ' ');

  let tokens = clean.split(/\s+/).filter(Boolean);

  while (tokens.length > 0 && PREFIX_TITLES.includes(tokens[0])) {
    tokens.shift();
  }

  while (tokens.length > 0 && SUFFIX_QUALIFICATIONS.includes(tokens[tokens.length - 1])) {
    tokens.pop();
  }

  const realWords = tokens.filter(t => t.length > 1 && /^[a-z]+$/.test(t));

  if (realWords.length === 0) {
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

export function validateEdlEmail(
  email: string,
  options?: { requireEdlDomain?: boolean; allowedDomain?: string }
): { valid: boolean; error: string | null; isEdlDomain: boolean } {
  const requireEdlDomain = options?.requireEdlDomain ?? !isAllowNonEdlEmails();
  const allowedDomain = options?.allowedDomain || getEdlDomain();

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
