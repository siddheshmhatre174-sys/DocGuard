'use strict';
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const anomalyService = require('../services/anomalyService');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

router.use(authenticateToken, requireAdmin);

router.get('/health', async (_req, res) => {
  try {
    await db.query('SELECT 1 FROM security_alerts LIMIT 1');
    res.json({ status: 'ok', detector: 'rule-based-risk-scoring', persistence: 'enabled' });
  } catch (error) {
    res.status(503).json({ status: 'not_ready', message: 'Apply database/001_security_framework.sql first.' });
  }
});

router.get('/anomalies', async (req, res) => {
  try {
    const options = {
      windowMinutes: req.query.windowMinutes,
      failedLoginThreshold: req.query.failedLoginThreshold,
      failedLoginIpThreshold: req.query.failedLoginIpThreshold,
      deniedAccessThreshold: req.query.deniedAccessThreshold,
      downloadThreshold: req.query.downloadThreshold,
      distinctFilesThreshold: req.query.distinctFilesThreshold
    };
    const anomalies = await anomalyService.detectAnomalies(db, options);
    res.json({ anomalies, count: anomalies.length,
      critical: anomalies.filter(x => x.severity === 'critical').length,
      high: anomalies.filter(x => x.severity === 'high').length,
      medium: anomalies.filter(x => x.severity === 'medium').length,
      low: anomalies.filter(x => x.severity === 'low').length });
  } catch (error) {
    console.error('[security] Detection failed:', error);
    res.status(500).json({ error: 'Anomaly detection failed. Check that the security migration has been applied.' });
  }
});

router.patch('/anomalies/:id/status', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body?.status || '');
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid alert ID' });
    if (!['open', 'acknowledged', 'resolved'].includes(status)) return res.status(400).json({ error: 'Status must be open, acknowledged, or resolved' });
    const updated = await anomalyService.updateAlertStatus(db, id, status, req.user?.email);
    if (!updated) return res.status(404).json({ error: 'Alert not found' });
    res.json({ message: 'Alert status updated', id, status });
  } catch (error) {
    console.error('[security] Alert update failed:', error);
    res.status(500).json({ error: 'Could not update alert status' });
  }
});

router.get('/summary', async (_req, res) => {
  try {
    const [rows] = await db.query(`SELECT severity, status, COUNT(*) AS count
      FROM security_alerts GROUP BY severity, status ORDER BY severity, status`);
    const [events] = await db.query(`SELECT COUNT(*) AS total_events,
      SUM(CASE WHEN LOWER(status) IN ('failed','denied','failure','forbidden') THEN 1 ELSE 0 END) AS failed_events
      FROM logs WHERE timestamp >= DATE_SUB(NOW(), INTERVAL 24 HOUR)`);
    res.json({ alerts: rows, last24Hours: events[0] || { total_events: 0, failed_events: 0 } });
  } catch (error) {
    res.status(500).json({ error: 'Could not load security summary' });
  }
});

module.exports = router;
