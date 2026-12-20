const crypto = require('crypto');
const fs = require('fs');
require('dotenv').config();

const MAGIC = Buffer.from('DG01');
const LEGACY_ALGORITHM = 'aes-256-cbc';
const LEGACY_KEY = crypto.createHash('sha256').update(String(process.env.JWT_SECRET || '')).digest();

function deriveKeyFromPasskey(passkey, salt) {
  if (typeof passkey !== 'string' || passkey.length < 8) {
    throw new Error('Passkey must be at least 8 characters long.');
  }
  return crypto.scryptSync(passkey, salt, 32, { N: 16384, r: 8, p: 1 });
}

// New format: magic(4) | salt(16) | nonce(12) | authTag(16) | ciphertext.
// AES-GCM authenticates the encrypted content; legacy CBC payloads remain readable.
exports.encryptBufferWithPasskey = (buffer, passkey) => {
  if (!Buffer.isBuffer(buffer)) throw new TypeError('A Buffer is required for encryption.');
  const salt = crypto.randomBytes(16);
  const nonce = crypto.randomBytes(12);
  const key = deriveKeyFromPasskey(passkey, salt);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
  const ciphertext = Buffer.concat([cipher.update(buffer), cipher.final()]);
  return Buffer.concat([MAGIC, salt, nonce, cipher.getAuthTag(), ciphertext]);
};

exports.decryptBufferWithPasskey = (buffer, passkey) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 17) throw new Error('Invalid encrypted buffer');
  if (buffer.subarray(0, 4).equals(MAGIC)) {
    if (buffer.length < 48) throw new Error('Invalid AES-GCM payload');
    const salt = buffer.subarray(4, 20);
    const nonce = buffer.subarray(20, 32);
    const tag = buffer.subarray(32, 48);
    const ciphertext = buffer.subarray(48);
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveKeyFromPasskey(passkey, salt), nonce);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  }
  // Backward compatibility for files encrypted by the previous AES-CBC implementation.
  const key = crypto.createHash('sha256').update(String(passkey || '')).digest().subarray(0, 32);
  const iv = buffer.subarray(0, 16);
  const decipher = crypto.createDecipheriv(LEGACY_ALGORITHM, key, iv.length === 16 ? iv : LEGACY_IV);
  return Buffer.concat([decipher.update(buffer.subarray(16)), decipher.final()]);
};

// Deprecated legacy helpers retained only so older scripts do not fail at import time.
exports.encryptFile = (filePath) => {
  const data = fs.readFileSync(filePath);
  const key = crypto.createHash('sha256').update(String(process.env.JWT_SECRET || '')).digest();
  const nonce = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce);
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  fs.writeFileSync(filePath, Buffer.concat([MAGIC, nonce, cipher.getAuthTag(), encrypted]));
};
exports.decryptFile = (filePath, outputPath) => {
  const data = fs.readFileSync(filePath);
  const key = crypto.createHash('sha256').update(String(process.env.JWT_SECRET || '')).digest();
  if (data.subarray(0, 4).equals(MAGIC) && data.length >= 32) {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(4, 16));
    decipher.setAuthTag(data.subarray(16, 32));
    fs.writeFileSync(outputPath, Buffer.concat([decipher.update(data.subarray(32)), decipher.final()]));
    return;
  }
  // Legacy file helper format: AES-CBC with the old fixed IV.
  const legacyDecipher = crypto.createDecipheriv('aes-256-cbc', key, Buffer.from('1234567890123456'));
  fs.writeFileSync(outputPath, Buffer.concat([legacyDecipher.update(data), legacyDecipher.final()]));
};
