const { encryptSecret, decryptSecret, getEncryptionKey } = require('../src/utils/crypto');

describe('Crypto Settings Encryption Utility (AES-256-GCM)', () => {
  const originalKey = process.env.SETTINGS_ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.SETTINGS_ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  });

  afterAll(() => {
    if (originalKey) {
      process.env.SETTINGS_ENCRYPTION_KEY = originalKey;
    } else {
      delete process.env.SETTINGS_ENCRYPTION_KEY;
    }
  });

  it('encrypts and decrypts passwords cleanly', () => {
    const secret = 'super-secret-edl-password-123!';
    const encrypted = encryptSecret(secret);

    expect(encrypted).toMatch(/^enc:gcm:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
    expect(encrypted).not.toContain(secret);

    const decrypted = decryptSecret(encrypted);
    expect(decrypted).toBe(secret);
  });

  it('handles empty or null input gracefully', () => {
    expect(encryptSecret('')).toBe('');
    expect(encryptSecret(null)).toBe('');
    expect(decryptSecret('')).toBe('');
    expect(decryptSecret(null)).toBe('');
  });

  it('passes legacy plaintext through decryptSecret without error', () => {
    const legacyPlain = 'my-legacy-unencrypted-password';
    expect(decryptSecret(legacyPlain)).toBe(legacyPlain);
  });

  it('throws a helpful error if SETTINGS_ENCRYPTION_KEY is missing', () => {
    delete process.env.SETTINGS_ENCRYPTION_KEY;
    expect(() => getEncryptionKey()).toThrow(/SETTINGS_ENCRYPTION_KEY environment variable is missing/);
  });
});
