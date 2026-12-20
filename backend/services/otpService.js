// Simple in-memory OTP store for file access
// Note: This is an in-memory store - server restarts will clear OTPs. For production, use a persistent store like Redis or DB.
const otpStore = new Map(); // key -> { code, expiresAt, used, attempts }

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS = 5;

function _key(fileId, userEmail) {
  return `${fileId}::${userEmail}`;
}

function generateOtp(fileId, userEmail) {
  const code = String(Math.floor(100000 + Math.random() * 900000)); // 6-digit
  const expiresAt = Date.now() + OTP_TTL_MS;
  const entry = { code, expiresAt, used: false, attempts: 0 };
  otpStore.set(_key(fileId, userEmail), entry);
  // cleanup after ttl
  setTimeout(() => otpStore.delete(_key(fileId, userEmail)), OTP_TTL_MS + 1000);
  return code;
}

function consumeOtp(fileId, userEmail, code) {
  const key = _key(fileId, userEmail);
  const entry = otpStore.get(key);
  if (!entry) return { ok: false, reason: 'OTP not found or expired' };
  if (entry.used) return { ok: false, reason: 'OTP already used' };
  if (Date.now() > entry.expiresAt) {
    otpStore.delete(key);
    return { ok: false, reason: 'OTP expired' };
  }
  entry.attempts++;
  if (entry.attempts > MAX_ATTEMPTS) {
    otpStore.delete(key);
    return { ok: false, reason: 'Too many attempts' };
  }
  if (entry.code !== String(code)) {
    otpStore.set(key, entry);
    return { ok: false, reason: 'Invalid OTP' };
  }
  entry.used = true;
  otpStore.set(key, entry);
  return { ok: true };
}

module.exports = {
  generateOtp,
  consumeOtp,
};
