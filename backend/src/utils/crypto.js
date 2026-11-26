const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 96 bits recommended for GCM
const AUTH_TAG_LENGTH = 16;

/**
 * Gets or validates the 32-byte encryption key from environment variable.
 * Key must be 32 bytes (64 hex characters, or 32 raw characters).
 */
function getEncryptionKey() {
  const envKey = process.env.SETTINGS_ENCRYPTION_KEY;
  if (!envKey) {
    throw new Error('SETTINGS_ENCRYPTION_KEY environment variable is missing. It is required for encrypting sensitive settings at rest.');
  }

  const clean = String(envKey).trim();
  if (clean.length === 64 && /^[0-9a-fA-F]+$/.test(clean)) {
    return Buffer.from(clean, 'hex');
  }

  // If provided as raw string or base64
  if (Buffer.byteLength(clean, 'utf8') === 32) {
    return Buffer.from(clean, 'utf8');
  }

  // Derive a consistent 32-byte key using SHA-256 if arbitrary string is passed
  return crypto.createHash('sha256').update(clean).digest();
}

/**
 * Encrypts a plaintext string using AES-256-GCM.
 * Output format: "enc:gcm:<iv_hex>:<tag_hex>:<ciphertext_hex>"
 */
function encryptSecret(plaintext) {
  if (plaintext === null || plaintext === undefined || plaintext === '') {
    return '';
  }

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(String(plaintext), 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  return `enc:gcm:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypts a ciphertext encrypted by encryptSecret.
 * If the string does not have the "enc:gcm:" prefix, returns it as-is (for backward compatibility).
 */
function decryptSecret(cipherText) {
  if (!cipherText || typeof cipherText !== 'string') {
    return '';
  }

  if (!cipherText.startsWith('enc:gcm:')) {
    // Unencrypted legacy value
    return cipherText;
  }

  const parts = cipherText.split(':');
  if (parts.length !== 5) {
    throw new Error('Malformed encrypted secret format');
  }

  const iv = Buffer.from(parts[2], 'hex');
  const authTag = Buffer.from(parts[3], 'hex');
  const encrypted = parts[4];

  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

module.exports = {
  encryptSecret,
  decryptSecret,
  getEncryptionKey
};
