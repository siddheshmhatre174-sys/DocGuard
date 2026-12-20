'use strict';

const db = require('../config/db');

// In-process sliding-window limiter. For multiple backend instances, replace with Redis.
function createLoginRateLimiter(options = {}) {
  const windowMs = Math.max(60_000, Number(options.windowMs) || 15 * 60_000);
  const maxAttempts = Math.max(3, Number(options.maxAttempts) || 10);
  const buckets = new Map();
  let lastSweep = Date.now();

  return function loginRateLimiter(req, res, next) {
    const now = Date.now();
    if (now - lastSweep > 60_000) {
      for (const [key, value] of buckets) if (now - value.start > windowMs) buckets.delete(key);
      lastSweep = now;
    }
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 150);
    const keys = [`ip:${ip}`, `account:${email || 'unknown'}`];
    const counts = keys.map(key => {
      let bucket = buckets.get(key);
      if (!bucket || now - bucket.start >= windowMs) { bucket = { start: now, count: 0 }; buckets.set(key, bucket); }
      bucket.count += 1;
      return bucket.count;
    });
    const attempts = Math.max(...counts);
    res.setHeader('RateLimit-Limit', String(maxAttempts));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, maxAttempts - attempts)));
    if (attempts > maxAttempts) {
      void writeSecurityLog({ email, action: 'rate_limit_exceeded', status: 'denied', req });
      return res.status(429).json({ error: 'Too many login attempts. Please wait and try again.' });
    }
    next();
  };
}

function createSensitiveRateLimiter(options = {}) {
  const windowMs = Math.max(10_000, Number(options.windowMs) || 60_000);
  const maxRequests = Math.max(10, Number(options.maxRequests) || 120);
  const buckets = new Map();
  let lastSweep = Date.now();
  return function sensitiveRateLimiter(req, res, next) {
    const now = Date.now();
    if (now - lastSweep > 60_000) {
      for (const [key, value] of buckets) if (now - value.start > windowMs) buckets.delete(key);
      lastSweep = now;
    }
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const actor = req.user?.id ? `user:${req.user.id}` : `ip:${ip}`;
    const key = `${actor}:${req.baseUrl || ''}${req.route?.path || req.path}`;
    let bucket = buckets.get(key);
    if (!bucket || now - bucket.start >= windowMs) {
      bucket = { start: now, count: 0 };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > maxRequests) {
      void writeSecurityLog({ email: req.user?.email, action: 'rate_limit_exceeded', status: 'denied', req,
        metadata: { route: req.originalUrl, limit: maxRequests, window_ms: windowMs } });
      return res.status(429).json({ error: 'Too many requests. Please slow down and try again.' });
    }
    next();
  };
}

async function writeSecurityLog({ email, action, status, req, fileId = null, metadata = {} }) {
  try {
    await db.query(
      `INSERT INTO logs (user_email, action, file_id, status, ip_address, user_agent, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [email || req?.user?.email || null, action, fileId,
       status, req?.ip || req?.socket?.remoteAddress || null,
       String(req?.get?.('user-agent') || '').slice(0, 1000), JSON.stringify(metadata)]
    );
  } catch (error) {
    // Do not break the user request if telemetry storage is temporarily unavailable.
    console.error('[security-audit] Could not persist event:', error.message);
  }
}

function securityAuditMiddleware(req, res, next) {
  const startedAt = Date.now();
  res.on('finish', () => {
    const path = String(req.originalUrl || req.url || '').split('?')[0];
    if (/^\/auth\/login(?:\/|$)/i.test(path)) return; // login controller writes one enriched event itself
    if (!(/^\/access(\/|$)/i.test(path) || /^\/files\/my-files$/i.test(path))) return;
    const method = req.method.toUpperCase();
    let action = 'api_request';
    if (/auth\/login/i.test(path)) action = 'login';
    else if (/upload/i.test(path)) action = 'upload';
    else if (/download/i.test(path)) action = 'download';
    else if (/view/i.test(path)) action = 'view';
    else if (/access/i.test(path)) action = 'access_request';
    const status = res.statusCode >= 400 ? (res.statusCode === 401 || res.statusCode === 403 ? 'denied' : 'failed') : 'success';
    const email = req.user?.email || req.body?.email || req.query?.email || null;
    const idMatch = path.match(/\/(?:files|access)\/(\d+)/i);
    void writeSecurityLog({ email, action, status, req, fileId: idMatch ? Number(idMatch[1]) : null,
      metadata: { method, path, http_status: res.statusCode, duration_ms: Date.now() - startedAt } });
  });
  next();
}

module.exports = { createLoginRateLimiter, createSensitiveRateLimiter, securityAuditMiddleware, writeSecurityLog };
