const crypto = require('crypto');

exports.createHmacSignature = (buffer, passkey) => {
  if (!passkey) throw new Error('A document passkey is required to sign content.');
  return crypto.createHmac('sha256', String(passkey)).update(buffer).digest('hex');
};

exports.verifyDocumentSignature = async (buffer, expectedSignature, passkey) => {
  try {
    if (!Buffer.isBuffer(buffer) || !buffer.length || !expectedSignature || !passkey) {
      return { isValid: false, message: 'Document content, stored signature, and passkey are required.' };
    }
    const actual = exports.createHmacSignature(buffer, passkey);
    const expected = String(expectedSignature).trim().toLowerCase();
    const a = Buffer.from(actual, 'hex');
    const b = Buffer.from(expected, 'hex');
    const isValid = a.length === b.length && crypto.timingSafeEqual(a, b);
    return { isValid, documentHash: crypto.createHash('sha256').update(buffer).digest('hex'), algorithm: 'HMAC-SHA256', message: isValid ? 'Document signature verified.' : 'Signature mismatch: content or passkey is incorrect.' };
  } catch (error) {
    return { isValid: false, error: error.message, message: 'Signature verification failed.' };
  }
};
