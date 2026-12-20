const db = require('../config/db');

// Persist legacy events with source context for the security analytics engine.
exports.logAction = async (userEmail, action, fileId, status, req = null) => {
  try {
    await db.query(
      `INSERT INTO logs (user_email, action, file_id, status, ip_address, user_agent, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userEmail || req?.user?.email || null, action, fileId, status,
       req?.ip || req?.socket?.remoteAddress || null,
       String(req?.get?.('user-agent') || '').slice(0, 1000),
       JSON.stringify({ method: req?.method || null, path: req?.originalUrl || null })]
    );
  } catch (err) {
    console.error('Failed to write log', err);
  }
};
