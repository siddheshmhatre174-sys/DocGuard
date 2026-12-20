'use strict';

const DEFAULTS = Object.freeze({
  windowMinutes: 15,
  failedLoginThreshold: 5,
  failedLoginIpThreshold: 12,
  deniedAccessThreshold: 5,
  downloadThreshold: 20,
  distinctFilesThreshold: 10,
  criticalScore: 85,
  highScore: 65,
  mediumScore: 40,
  maxRows: 5000
});

const num = (value, fallback, min, max) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.floor(n))) : fallback;
};

function severity(score) {
  if (score >= DEFAULTS.criticalScore) return 'critical';
  if (score >= DEFAULTS.highScore) return 'high';
  if (score >= DEFAULTS.mediumScore) return 'medium';
  return 'low';
}

function fingerprint(type, subject, windowStart) {
  return `${type}:${String(subject || 'unknown').toLowerCase()}:${windowStart}`.slice(0, 190);
}

async function persistAlert(db, item) {
  const sql = `INSERT INTO security_alerts
    (fingerprint, anomaly_type, severity, subject, user_email, ip_address, file_id,
     description, risk_score, occurrence_count, evidence_json, first_seen, last_seen, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), 'open')
    ON DUPLICATE KEY UPDATE
      severity = VALUES(severity), description = VALUES(description),
      risk_score = GREATEST(risk_score, VALUES(risk_score)),
      occurrence_count = GREATEST(occurrence_count, VALUES(occurrence_count)),
      evidence_json = VALUES(evidence_json), last_seen = NOW(),
      status = IF(status = 'resolved', 'open', status)`;
  const [result] = await db.query(sql, [
    item.fingerprint, item.type, item.severity, item.subject || null,
    item.user_email || null, item.ip_address || null, item.file_id || null,
    item.description, item.risk_score, item.count || 1,
    JSON.stringify(item.evidence || {})
  ]);
  return result;
}

/**
 * Detects suspicious patterns from the enriched `logs` table and persists alerts.
 * Requires database/001_security_framework.sql to be applied.
 * Returns the currently open/acknowledged alerts, newest first.
 */
async function detectAnomalies(db, options = {}) {
  const cfg = {
    windowMinutes: num(options.windowMinutes, DEFAULTS.windowMinutes, 1, 10080),
    failedLoginThreshold: num(options.failedLoginThreshold, DEFAULTS.failedLoginThreshold, 2, 1000),
    failedLoginIpThreshold: num(options.failedLoginIpThreshold, DEFAULTS.failedLoginIpThreshold, 3, 2000),
    deniedAccessThreshold: num(options.deniedAccessThreshold, DEFAULTS.deniedAccessThreshold, 2, 1000),
    downloadThreshold: num(options.downloadThreshold, DEFAULTS.downloadThreshold, 3, 5000),
    distinctFilesThreshold: num(options.distinctFilesThreshold, DEFAULTS.distinctFilesThreshold, 3, 5000),
    maxRows: num(options.maxRows, DEFAULTS.maxRows, 100, 10000)
  };
  const windowStart = new Date(Date.now() - cfg.windowMinutes * 60000);
  const windowKey = String(Math.floor(Date.now() / (cfg.windowMinutes * 60000))); // fixed bucket prevents duplicate alerts on dashboard refresh
  const candidates = [];

  const [failedUsers] = await db.query(
    `SELECT user_email, ip_address, COUNT(*) AS event_count,
            COUNT(DISTINCT ip_address) AS source_ips
       FROM logs
      WHERE LOWER(action) IN ('login','auth_login','login_attempt')
        AND LOWER(status) IN ('failed','failure','denied')
        AND timestamp >= DATE_SUB(NOW(), INTERVAL ? MINUTE)
      GROUP BY user_email, ip_address
     HAVING COUNT(*) >= ? ORDER BY event_count DESC LIMIT 200`,
    [cfg.windowMinutes, cfg.failedLoginThreshold]
  );
  for (const row of failedUsers) {
    const count = Number(row.event_count);
    const score = Math.min(100, 45 + count * 7);
    candidates.push({ type: 'failed_login_burst', subject: row.user_email, user_email: row.user_email,
      ip_address: row.ip_address, count, risk_score: score,
      description: `${count} failed login attempts for this account/source within ${cfg.windowMinutes} minutes.`,
      evidence: { threshold: cfg.failedLoginThreshold, window_minutes: cfg.windowMinutes, source_ips: Number(row.source_ips) } });
  }

  const [failedIps] = await db.query(
    `SELECT ip_address, COUNT(*) AS event_count,
            COUNT(DISTINCT user_email) AS targeted_accounts
       FROM logs
      WHERE LOWER(action) IN ('login','auth_login','login_attempt')
        AND LOWER(status) IN ('failed','failure','denied')
        AND ip_address IS NOT NULL AND timestamp >= DATE_SUB(NOW(), INTERVAL ? MINUTE)
      GROUP BY ip_address
     HAVING COUNT(*) >= ? ORDER BY event_count DESC LIMIT 200`,
    [cfg.windowMinutes, cfg.failedLoginIpThreshold]
  );
  for (const row of failedIps) {
    const count = Number(row.event_count);
    const score = Math.min(100, 60 + count * 3 + Math.min(20, Number(row.targeted_accounts) * 4));
    candidates.push({ type: 'credential_stuffing_source', subject: row.ip_address, ip_address: row.ip_address,
      count, risk_score: score, description: `${count} failed logins from one IP targeting ${row.targeted_accounts} account(s).`,
      evidence: { targeted_accounts: Number(row.targeted_accounts), threshold: cfg.failedLoginIpThreshold } });
  }

  const [denied] = await db.query(
    `SELECT user_email, ip_address, COUNT(*) AS event_count,
            COUNT(DISTINCT file_id) AS distinct_files
       FROM logs
      WHERE (LOWER(status) IN ('denied','unauthorized','forbidden')
             OR LOWER(action) LIKE '%denied%' OR LOWER(action) LIKE '%unauthorized%')
        AND timestamp >= DATE_SUB(NOW(), INTERVAL ? MINUTE)
      GROUP BY user_email, ip_address
     HAVING COUNT(*) >= ? ORDER BY event_count DESC LIMIT 200`,
    [cfg.windowMinutes, cfg.deniedAccessThreshold]
  );
  for (const row of denied) {
    const count = Number(row.event_count);
    const score = Math.min(100, 50 + count * 8 + Math.min(15, Number(row.distinct_files) * 2));
    candidates.push({ type: 'repeated_access_denial', subject: row.user_email || row.ip_address,
      user_email: row.user_email, ip_address: row.ip_address, count, risk_score: score,
      description: `${count} denied/unauthorized actions involving ${row.distinct_files} distinct file(s).`,
      evidence: { distinct_files: Number(row.distinct_files), threshold: cfg.deniedAccessThreshold } });
  }

  const [downloads] = await db.query(
    `SELECT user_email, ip_address, COUNT(*) AS event_count,
            COUNT(DISTINCT file_id) AS distinct_files
       FROM logs
      WHERE LOWER(action) LIKE '%download%' AND LOWER(status) IN ('success','succeeded','ok')
        AND timestamp >= DATE_SUB(NOW(), INTERVAL ? MINUTE)
      GROUP BY user_email, ip_address
     HAVING COUNT(*) >= ? OR COUNT(DISTINCT file_id) >= ?
      ORDER BY event_count DESC LIMIT 200`,
    [cfg.windowMinutes, cfg.downloadThreshold, cfg.distinctFilesThreshold]
  );
  for (const row of downloads) {
    const count = Number(row.event_count), files = Number(row.distinct_files);
    const score = Math.min(100, 35 + Math.max(0, count - cfg.downloadThreshold) * 2 + Math.max(0, files - cfg.distinctFilesThreshold) * 3);
    candidates.push({ type: 'bulk_download_activity', subject: row.user_email || row.ip_address,
      user_email: row.user_email, ip_address: row.ip_address, count, risk_score: score,
      description: `${count} successful downloads across ${files} distinct files within ${cfg.windowMinutes} minutes.`,
      evidence: { distinct_files: files, thresholds: { downloads: cfg.downloadThreshold, distinct_files: cfg.distinctFilesThreshold } } });
  }

  // Explicit security signals emitted by application middleware/services.
  const [signals] = await db.query(
    `SELECT user_email, ip_address, action, file_id, COUNT(*) AS event_count,
            MAX(timestamp) AS last_seen
       FROM logs
      WHERE LOWER(action) IN ('geofence_violation','rate_limit_exceeded','account_lockout',
                              'file_integrity_failure','suspicious_share')
        AND timestamp >= DATE_SUB(NOW(), INTERVAL ? MINUTE)
      GROUP BY user_email, ip_address, action, file_id
      ORDER BY event_count DESC LIMIT 200`, [Math.max(cfg.windowMinutes, 60)]
  );
  for (const row of signals) {
    const score = row.action === 'file_integrity_failure' ? 100 : row.action === 'account_lockout' ? 85 : 70;
    candidates.push({ type: row.action, subject: row.user_email || row.ip_address || row.file_id,
      user_email: row.user_email, ip_address: row.ip_address, file_id: row.file_id,
      count: Number(row.event_count), risk_score: score,
      description: `Security signal '${row.action}' recorded ${row.event_count} time(s).`,
      evidence: { action: row.action, last_seen: row.last_seen } });
  }

  for (const item of candidates) {
    item.severity = severity(item.risk_score);
    item.fingerprint = fingerprint(item.type, item.subject, windowKey);
    await persistAlert(db, item);
  }

  const [alerts] = await db.query(
    `SELECT id, fingerprint, anomaly_type AS type, severity, subject, user_email,
            ip_address, file_id, description, risk_score, occurrence_count,
            evidence_json, first_seen, last_seen, status
       FROM security_alerts
      WHERE status IN ('open','acknowledged')
      ORDER BY FIELD(severity,'critical','high','medium','low'), last_seen DESC
      LIMIT 500`
  );
  return alerts.map(a => ({ ...a, evidence: safeJson(a.evidence_json), evidence_json: undefined,
    count: Number(a.occurrence_count), risk_score: Number(a.risk_score) }));
}

function safeJson(value) {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch (_) { return {}; }
}

async function updateAlertStatus(db, id, status, actor) {
  if (!['acknowledged', 'resolved', 'open'].includes(status)) throw new Error('Invalid alert status');
  const [result] = await db.query(
    `UPDATE security_alerts SET status = ?, resolved_by = ?,
       resolved_at = IF(? = 'resolved', NOW(), NULL), updated_at = NOW()
     WHERE id = ?`, [status, actor || null, status, id]
  );
  return result.affectedRows > 0;
}

module.exports = { detectAnomalies, updateAlertStatus, DEFAULTS };
