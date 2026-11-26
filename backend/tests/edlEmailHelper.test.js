const { buildEdlEmail, validateEdlEmail, getEdlDomain } = require('../src/utils/edlEmailHelper');

describe('EDL Email Helper (buildEdlEmail & validateEdlEmail)', () => {
  beforeEach(() => {
    delete process.env.EDL_EMAIL_DOMAIN;
  });

  describe('buildEdlEmail', () => {
    it('handles standard two-part names: "Nimal Perera"', () => {
      const res = buildEdlEmail('Nimal Perera');
      expect(res.email).toBe('nimal.perera@edl.lk');
      expect(res.needsReview).toBe(false);
    });

    it('strips professional prefix titles: "Eng. Nimal Perera"', () => {
      const res = buildEdlEmail('Eng. Nimal Perera');
      expect(res.email).toBe('nimal.perera@edl.lk');
      expect(res.needsReview).toBe(false);
    });

    it('strips doctor and initials: "Dr. K. M. Silva"', () => {
      // "Dr." stripped, initials "K." & "M." stripped, leaves "silva"
      const res = buildEdlEmail('Dr. K. M. Silva');
      expect(res.email).toBe('silva@edl.lk');
      expect(res.needsReview).toBe(true);
    });

    it('handles titles with multiple real words: "Prof. Anura Kumara Dissanayake"', () => {
      // First two real words: anura & kumara
      const res = buildEdlEmail('Prof. Anura Kumara Dissanayake');
      expect(res.email).toBe('anura.kumara@edl.lk');
      expect(res.needsReview).toBe(false);
    });

    it('strips qualifications and post-nominal letters: "Eng. Sunil Bandara PhD C.Eng"', () => {
      const res = buildEdlEmail('Eng. Sunil Bandara PhD C.Eng');
      expect(res.email).toBe('sunil.bandara@edl.lk');
      expect(res.needsReview).toBe(false);
    });

    it('normalizes diacritics, extra whitespace and mixed casing: "   DR.  Renée   D’Silva   "', () => {
      const res = buildEdlEmail("   DR.  Renée   D’Silva   ");
      expect(res.email).toBe('renee.dsilva@edl.lk');
      expect(res.needsReview).toBe(false);
    });

    it('handles single names cleanly: "Kavindu"', () => {
      const res = buildEdlEmail('Kavindu');
      expect(res.email).toBe('kavindu@edl.lk');
      expect(res.needsReview).toBe(true);
    });

    it('handles empty or non-string input safely', () => {
      expect(buildEdlEmail('').email).toBe('');
      expect(buildEdlEmail(null).email).toBe('');
      expect(buildEdlEmail(undefined).email).toBe('');
    });

    it('respects custom domain when provided or set in env', () => {
      process.env.EDL_EMAIL_DOMAIN = 'ceb.lk';
      expect(buildEdlEmail('Nimal Perera').email).toBe('nimal.perera@ceb.lk');

      expect(buildEdlEmail('Nimal Perera', 'custom.org').email).toBe('nimal.perera@custom.org');
    });
  });

  describe('validateEdlEmail', () => {
    it('accepts valid edl.lk addresses', () => {
      const res = validateEdlEmail('nimal.perera@edl.lk');
      expect(res.valid).toBe(true);
      expect(res.isEdlDomain).toBe(true);
      expect(res.error).toBeNull();
    });

    it('rejects non-edl addresses when requireEdlDomain is true (production default)', () => {
      const res = validateEdlEmail('nimal.perera@gmail.com', { requireEdlDomain: true });
      expect(res.valid).toBe(false);
      expect(res.isEdlDomain).toBe(false);
      expect(res.error).toMatch(/official EDL domain/i);
    });

    it('allows non-edl addresses when requireEdlDomain is false (dev setting)', () => {
      const res = validateEdlEmail('nimal.perera@gmail.com', { requireEdlDomain: false });
      expect(res.valid).toBe(true);
      expect(res.isEdlDomain).toBe(false);
      expect(res.error).toBeNull();
    });

    it('rejects invalid email formats', () => {
      const res = validateEdlEmail('invalid-email');
      expect(res.valid).toBe(false);
      expect(res.error).toMatch(/valid email format/i);
    });
  });
});
