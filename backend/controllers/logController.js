const db = require('../config/db');

exports.getAllLogs = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM logs ORDER BY id DESC LIMIT 1000');
    res.json(rows);
  } catch (err) {
    console.error('GetAllLogs', err);
    res.status(500).json({ error: 'Failed to fetch logs' });
    }
  };
  // per GDPR / privacy: user-facing logs endpoint removed. Only admin can fetch logs via /logs/all.
