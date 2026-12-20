const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/authMiddleware');
const storageService = require('../services/storageService');
const anomalyService = require('../services/anomalyService');
const { initializeAzure } = require('../config/azure');
const { execFile } = require('child_process');
const path = require('path');

// Apply authentication middleware to all admin routes
router.use(authenticateToken);

// Check if user is admin
const adminMiddleware = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};


// Dashboard drill-down and summary metrics used by the React admin dashboard.
router.get('/metrics/:metric_key/drilldown', adminMiddleware, async (req, res) => {
  try {
    const metricKey = String(req.params.metric_key || '').slice(0, 128);
    const [rows] = await require('../config/db').query(
      'SELECT id, file_id, metric_key, metric_value, meta, created_at FROM evaluation_results WHERE metric_key = ? ORDER BY created_at DESC LIMIT 100',
      [metricKey]
    );
    res.json({ rows, count: rows.length });
  } catch (error) {
    console.error('Metric drilldown error:', error.message);
    res.status(500).json({ error: 'Failed to fetch metric details.' });
  }
});

router.get('/metrics/encryption', adminMiddleware, async (_req, res) => {
  try {
    const [rows] = await require('../config/db').query(
      `SELECT COUNT(*) AS total, COUNT(*) AS success_count
       FROM evaluation_results WHERE metric_key = 'encrypt_ms'`
    );
    const total = Number(rows[0]?.total || 0);
    const success = Number(rows[0]?.success_count || 0);
    res.json({ stats: { success, failed: Math.max(0, total - success), success_rate: total ? success / total * 100 : 0 } });
  } catch (error) { res.status(500).json({ error: 'Failed to fetch encryption metrics.' }); }
});

router.get('/metrics/geofencing', adminMiddleware, async (_req, res) => {
  try {
    const [rows] = await require('../config/db').query(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN LOWER(status) = 'success' THEN 1 ELSE 0 END) AS allowed_count
       FROM logs WHERE LOWER(action) LIKE '%access%' AND timestamp >= DATE_SUB(NOW(), INTERVAL 30 DAY)`
    );
    const total = Number(rows[0]?.total || 0);
    const allowed = Number(rows[0]?.allowed_count || 0);
    res.json({ stats: { allowed, blocked: Math.max(0, total - allowed), total } });
  } catch (error) { res.status(500).json({ error: 'Failed to fetch geofencing metrics.' }); }
});

router.get('/metrics/health', adminMiddleware, async (_req, res) => {
  try {
    const [rows] = await require('../config/db').query(
      `SELECT COUNT(*) AS total, SUM(CASE WHEN LOWER(status) = 'success' THEN 1 ELSE 0 END) AS successful
       FROM logs WHERE timestamp >= DATE_SUB(NOW(), INTERVAL 7 DAY)`
    );
    const total = Number(rows[0]?.total || 0);
    const successful = Number(rows[0]?.successful || 0);
    const score = total ? Math.round(successful / total * 100) : null;
    res.json({ healthScore: score, status: total ? 'Based on the last 7 days of audit logs' : 'No recent audit data', sampleSize: total });
  } catch (error) { res.status(500).json({ error: 'Failed to calculate system health.' }); }
});

// Get current storage mode
router.get('/storage-mode', adminMiddleware, async (req, res) => {
  try {
    const mode = await storageService.getStorageMode();
    res.json({ mode });
  } catch (error) {
    console.error('Get storage mode error:', error);
    res.status(500).json({ error: 'Failed to get storage mode' });
  }
});

// Set storage mode
router.post('/storage-mode', adminMiddleware, async (req, res) => {
  try {
    const { mode } = req.body;
    
    if (!mode || (mode !== 'local' && mode !== 'azure')) {
      return res.status(400).json({ error: 'Invalid storage mode. Must be "local" or "azure"' });
    }

    // If switching to Azure, check if it's available
    if (mode === 'azure') {
      const azureAvailable = await initializeAzure();
      if (!azureAvailable) {
        return res.status(400).json({ 
          error: 'Azure storage is not available. Please check your Azure configuration.' 
        });
      }
    }

    await storageService.setStorageMode(mode);
    res.json({ 
      message: `Storage mode changed to ${mode}`,
      mode 
    });
  } catch (error) {
    console.error('Set storage mode error:', error);
    res.status(500).json({ error: error.message || 'Failed to set storage mode' });
  }
});

// Get storage statistics
router.get('/storage-stats', adminMiddleware, async (req, res) => {
  try {
    const mode = await storageService.getStorageMode();
    
    // Get file count from database
    const db = require('../config/db');
    const [rows] = await db.query('SELECT COUNT(*) as count FROM files');
    const fileCount = rows[0].count;

    // Get storage info based on mode
    let storageInfo = {
      mode,
      fileCount,
      available: true
    };

    if (mode === 'azure') {
      const { isAzureAvailable } = require('../config/azure');
      storageInfo.available = isAzureAvailable();
    }

    res.json(storageInfo);
  } catch (error) {
    console.error('Get storage stats error:', error);
    res.status(500).json({ error: 'Failed to get storage statistics' });
  }
});

// Get evaluation metrics (performance/test results)
router.get('/evaluations', adminMiddleware, async (req, res) => {
  try {
    const db = require('../config/db');
    const [rows] = await db.query('SELECT * FROM evaluation_results ORDER BY created_at DESC LIMIT 1000');
    res.json({ results: rows });
  } catch (error) {
    console.error('Get evaluations error:', error);
    res.status(500).json({ error: 'Failed to fetch evaluation results' });
  }
});

// Aggregated evaluation summary for visualizations
router.get('/evaluations/stats/summary', adminMiddleware, async (req, res) => {
  try {
    const db = require('../config/db');

    const requestedDays = Number.parseInt(req.query.days, 10);
    const days = Number.isInteger(requestedDays) ? Math.min(365, Math.max(1, requestedDays)) : 7;

    // Aggregate the live database rows for the requested window.
    const [metrics] = await db.query(`
      SELECT metric_key,
             COUNT(*) as count,
             ROUND(AVG(metric_value), 2) as avg_value,
             ROUND(MIN(metric_value), 2) as min_value,
             ROUND(MAX(metric_value), 2) as max_value
      FROM evaluation_results
      WHERE created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
      GROUP BY metric_key
      ORDER BY count DESC
      LIMIT 200
    `, [days]);

    // Log-based suspicious activity counts (last 7 days)
    const [logStats] = await db.query(`
      SELECT 
        COUNT(*) as total_logs,
        SUM(CASE WHEN LOWER(action) LIKE '%failed%' OR LOWER(action) LIKE '%unauthorized%' OR LOWER(action) LIKE '%denied%' THEN 1 ELSE 0 END) as suspicious_count
      FROM logs
      WHERE timestamp >= DATE_SUB(NOW(), INTERVAL ? DAY)
    `, [days]);

    // Geofencing failures from user_location_access
    const [geo] = await db.query(`
      SELECT COUNT(*) as geofence_failures
      FROM user_location_access
      WHERE allowed = 0 AND timestamp >= DATE_SUB(NOW(), INTERVAL ? DAY)
    `, [days]);

    // Watermark robustness metric (if tests exist)
    const [wm] = await db.query(`
      SELECT ROUND(AVG(metric_value),2) as avg_watermark_score
      FROM evaluation_results
      WHERE metric_key LIKE '%watermark%' AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
    `, [days]);

    // Signature verification metric (if present)
    const [sig] = await db.query(`
      SELECT ROUND(AVG(metric_value),2) as avg_signature_ms
      FROM evaluation_results
      WHERE metric_key LIKE '%signature%' AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
    `, [days]);

    res.json({
      days,
      metrics,
      logStats: logStats[0] || { total_logs: 0, suspicious_count: 0 },
      geofenceFailures: geo[0]?.geofence_failures || 0,
      watermark: wm[0] || { avg_watermark_score: null },
      signature: sig[0] || { avg_signature_ms: null }
    });
  } catch (error) {
    console.error('Get evaluation summary error:', error);
    res.status(500).json({ error: 'Failed to fetch evaluation summary' });
  }
});

// Time-series data for a particular metric (last N days)
router.get('/evaluations/stats/timeseries/:metric', adminMiddleware, async (req, res) => {
  try {
    const metric = String(req.params.metric || '').slice(0, 100);
    const requestedDays = Number.parseInt(req.query.days, 10);
    const days = Number.isInteger(requestedDays) ? Math.min(365, Math.max(1, requestedDays)) : 7;
    const db = require('../config/db');

    const [rows] = await db.query(`
      SELECT DATE(created_at) as date, ROUND(AVG(metric_value),2) as avg_value, COUNT(*) as count
      FROM evaluation_results
      WHERE metric_key = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `, [metric, days]);

    res.json({ timeseries: rows });
  } catch (error) {
    console.error('Get timeseries error:', error);
    res.status(500).json({ error: 'Failed to fetch timeseries data' });
  }
});

// Anomaly stats and log summary for visualization
router.get('/evaluations/stats/anomaly', adminMiddleware, async (req, res) => {
  try {
    const db = require('../config/db');

    // Get recent anomaly-related evaluation metrics
    const [metrics] = await db.query(`
      SELECT metric_key, metric_value, meta, created_at
      FROM evaluation_results
      WHERE metric_key LIKE '%anomaly%' OR metric_key LIKE '%detection%'
      ORDER BY created_at DESC
      LIMIT 200
    `);

    // Log statistics grouped by date (last 7 days)
    const [logStats] = await db.query(`
      SELECT 
        DATE(timestamp) as log_date,
        COUNT(*) as total_logs,
        SUM(CASE WHEN LOWER(action) LIKE '%failed%' OR LOWER(action) LIKE '%unauthorized%' OR LOWER(action) LIKE '%denied%' THEN 1 ELSE 0 END) as suspicious_count
      FROM logs
      WHERE timestamp >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      GROUP BY DATE(timestamp)
      ORDER BY log_date ASC
    `);

    res.json({ metrics, logStats });
  } catch (error) {
    console.error('Get anomaly stats error:', error);
    res.status(500).json({ error: 'Failed to fetch anomaly stats' });
  }
});

// Server-side rule-based anomaly detection (returns detected anomalies based on recent logs)
router.get('/anomalies', adminMiddleware, async (req, res) => {
  try {
    const db = require('../config/db');
    // Allow custom thresholds via query params
    const options = {
      downloadThreshold: parseInt(req.query.downloadThreshold || req.query.downloadsThreshold) || undefined,
      failedLoginThreshold: parseInt(req.query.failedLoginThreshold) || undefined,
      failedContentThreshold: parseInt(req.query.failedContentThreshold) || undefined
    };
    const anomalies = await anomalyService.detectAnomalies(db, options);
    
    // Sort by severity (high first)
    anomalies.sort((a, b) => {
      const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      return (severityOrder[b.severity] || 0) - (severityOrder[a.severity] || 0);
    });
    
    res.json({ 
      anomalies,
      count: anomalies.length,
      criticalSeverity: anomalies.filter(a => a.severity === 'critical').length,
      highSeverity: anomalies.filter(a => a.severity === 'high').length,
      mediumSeverity: anomalies.filter(a => a.severity === 'medium').length,
      lowSeverity: anomalies.filter(a => a.severity === 'low').length
    });
  } catch (error) {
    console.error('Get anomalies error:', error);
    res.status(500).json({ error: 'Failed to detect anomalies' });
  }
});

// Acknowledge an anomaly (no persistence for now, just returns ok). Frontend can call this to clear UI.
router.post('/anomalies/ack', adminMiddleware, async (req, res) => {
  try {
    const db = require('../config/db');
    const id = Number(req.body && req.body.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'A valid alert id is required' });
    const updated = await anomalyService.updateAlertStatus(db, id, 'acknowledged', req.user && req.user.email);
    if (!updated) return res.status(404).json({ error: 'Alert not found' });
    res.json({ message: 'acknowledged', id });
  } catch (error) {
    console.error('Ack anomaly error:', error);
    res.status(500).json({ error: 'Failed to acknowledge anomaly' });
  }
});

// Cleanup expired access rules
router.post('/cleanup-expired-access', adminMiddleware, async (req, res) => {
  try {
    const db = require('../config/db');
    const [result] = await db.query(
      'DELETE FROM access_rules WHERE expiry_time IS NOT NULL AND expiry_time < NOW()'
    );
    res.json({ 
      message: 'Expired access rules cleaned up',
      deleted: result.affectedRows || 0
    });
  } catch (error) {
    console.error('Cleanup expired access error:', error);
    res.status(500).json({ error: 'Failed to cleanup expired access' });
  }
});

// Accept client-side upload metrics and record them
router.post('/evaluations/client', adminMiddleware, async (req, res) => {
  try {
    const { file_id, client_ms, meta } = req.body || {};
    if (!client_ms) return res.status(400).json({ error: 'client_ms required' });
    const db = require('../config/db');
    await db.query('INSERT INTO evaluation_results (file_id, metric_key, metric_value, meta) VALUES (?, ?, ?, ?)', [
      file_id || null, 'client_upload_ms', Number(client_ms), JSON.stringify(meta || {})
    ]);
    res.json({ message: 'client metric recorded' });
  } catch (error) {
    console.error('Record client metric error:', error);
    res.status(500).json({ error: 'Failed to record client metric' });
  }
});

// Run evaluation script on server (allowed list only)
router.post('/evaluations/run/:script', adminMiddleware, async (req, res) => {
  try {
    const allowed = {
      encryption: '1_encryption_performance_eval.js',
      signature: '2_signature_verification_eval.js',
      watermark: '3_watermark_robustness_eval.js',
      access_control: '4_access_control_eval.js',
      anomaly: '5_anomaly_detection_eval.js',
      report: '6_generate_comprehensive_report.js'
    };
    const scriptKey = req.params.script;
    if (!allowed[scriptKey]) return res.status(400).json({ error: 'Invalid script name' });

    const scriptPath = path.join(__dirname, '..', 'scripts', allowed[scriptKey]);

    // Execute node script (non-blocking) and stream output
    const child = execFile(process.execPath, [scriptPath], { cwd: path.join(__dirname, '..') }, (err, stdout, stderr) => {
      if (err) {
        console.error('Evaluation script error:', err, stderr);
        return; // we don't send response here because we'll send initial ack below
      }
      console.log(`Evaluation script ${scriptKey} finished`);
    });

    // Immediate response acknowledging start
    res.json({ message: 'Script started', script: scriptKey });
  } catch (error) {
    console.error('Run evaluation error:', error);
    res.status(500).json({ error: 'Failed to start evaluation' });
  }
});

// Migrate all files to new storage (for switching storage modes)
router.post('/migrate-storage', adminMiddleware, async (req, res) => {
  try {
    const { targetMode } = req.body;
    
    if (!targetMode || (targetMode !== 'local' && targetMode !== 'azure')) {
      return res.status(400).json({ error: 'Invalid target storage mode' });
    }

    const currentMode = await storageService.getStorageMode();
    
    if (currentMode === targetMode) {
      return res.status(400).json({ error: 'Already using the specified storage mode' });
    }

    // Get all files from database
    const db = require('../config/db');
    const [files] = await db.query('SELECT filename FROM files');
    
    const results = {
      total: files.length,
      migrated: 0,
      failed: 0,
      errors: []
    };

    // Migrate each file
    for (const file of files) {
      try {
        if (targetMode === 'azure') {
          await storageService.migrateFileToAzure(file.filename);
        } else {
          await storageService.migrateFileToLocal(file.filename);
        }
        results.migrated++;
      } catch (error) {
        results.failed++;
        results.errors.push({
          filename: file.filename,
          error: error.message
        });
      }
    }

    // Update storage mode after successful migration
    if (results.failed === 0) {
      await storageService.setStorageMode(targetMode);
    }

    res.json({
      message: `Migration completed. ${results.migrated} files migrated, ${results.failed} failed.`,
      results
    });
  } catch (error) {
    console.error('Storage migration error:', error);
    res.status(500).json({ error: 'Storage migration failed' });
  }
});

// Get evaluation performance data for visualizations
router.get('/evaluations/performance', adminMiddleware, async (req, res) => {
  try {
    const fs = require('fs');
    const path = require('path');
    const resultsDir = path.join(__dirname, '..', 'evaluation_results');

    // Check if evaluation results exist
    if (!fs.existsSync(resultsDir)) {
      return res.json({ 
        hasResults: false,
        message: 'No evaluation results available yet'
      });
    }

    // Read encryption results for performance graph
    const encryptionFile = path.join(resultsDir, 'encryption', 'encryption_results.json');
    let encryptionData = null;
    let encryptionGraphData = null;

    if (fs.existsSync(encryptionFile)) {
      const rawData = JSON.parse(fs.readFileSync(encryptionFile, 'utf-8'));
      encryptionData = rawData;
      
      // Transform for chart.js line chart (file size vs encryption time)
      const fileSizeLabels = [];
      const encryptionTimes = [];
      const decryptionTimes = [];
      const throughputData = [];

      if (rawData.results && Array.isArray(rawData.results)) {
        rawData.results.forEach(result => {
          // Support multiple possible field names (label, testName, fileSizeMB)
          const label = result.label || result.testName || (result.fileSizeMB ? `${result.fileSizeMB} MB` : null) || (result.testNameLabel || null);
          const enc = parseFloat(result.avgEncryptionTimeMs || result.encryptionTimeMs || result.avgEncMs || 0) || 0;
          const dec = parseFloat(result.avgDecryptionTimeMs || result.decryptionTimeMs || result.avgDecMs || 0) || 0;
          const tp = parseFloat(result.avgThroughputMBps || result.throughputMBps || result.avgThroughput || 0) || 0;

          // Only include entries that have a usable label
          if (label) {
            fileSizeLabels.push(label);
            encryptionTimes.push(enc);
            decryptionTimes.push(dec);
            throughputData.push(tp);
          }
        });
      }

      encryptionGraphData = {
        labels: fileSizeLabels,
        datasets: [
          {
            label: 'Encryption Time (ms)',
            data: encryptionTimes,
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            tension: 0.3,
            fill: true
          },
          {
            label: 'Decryption Time (ms)',
            data: decryptionTimes,
            borderColor: '#ef4444',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            tension: 0.3,
            fill: true
          }
        ]
      };
    }

    // Read signature results
    const signatureFile = path.join(resultsDir, 'signatures', 'signature_results.json');
    let signatureData = null;

    if (fs.existsSync(signatureFile)) {
      signatureData = JSON.parse(fs.readFileSync(signatureFile, 'utf-8'));
    }

    // Read watermark results
    const watermarkFile = path.join(resultsDir, 'watermarks', 'watermark_results.json');
    let watermarkData = null;
    let watermarkGraphData = null;

    if (fs.existsSync(watermarkFile)) {
      const rawData = JSON.parse(fs.readFileSync(watermarkFile, 'utf-8'));
      watermarkData = rawData;

      // Transform for attack comparison chart
      const attacks = [];
      const similarityScores = [];
      const detectionSuccesses = [];

      if (rawData.results && Array.isArray(rawData.results)) {
        const attackMap = new Map();

        rawData.results.forEach(result => {
          const attack = result.attack || result.attackType || result.test || 'Unknown';
          if (!attackMap.has(attack)) {
            attackMap.set(attack, { similarities: [], successes: [] });
          }
          const data = attackMap.get(attack);
          const sim = parseFloat(result.similarityPercentage || result.similarity || result.similarity_percent || 0) || 0;
          const succ = (result.detectionSuccess === true || result.detected === true || String(result.detectionSuccess).toLowerCase() === 'true') ? 1 : 0;
          data.similarities.push(sim);
          data.successes.push(succ);
        });

        attackMap.forEach((values, attack) => {
          attacks.push(attack);
          const avgSimilarity = values.similarities.length ? (values.similarities.reduce((a, b) => a + b, 0) / values.similarities.length) : 0;
          const successRate = values.successes.length ? ((values.successes.reduce((a, b) => a + b, 0) / values.successes.length) * 100) : 0;
          similarityScores.push(Number(avgSimilarity.toFixed(2)));
          detectionSuccesses.push(Number(successRate.toFixed(2)));
        });
      }

      watermarkGraphData = {
        labels: attacks,
        datasets: [
          {
            label: 'Avg Similarity %',
            data: similarityScores,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            tension: 0.3,
            fill: true
          },
          {
            label: 'Detection Success %',
            data: detectionSuccesses,
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245, 158, 11, 0.1)',
            tension: 0.3,
            fill: true
          }
        ]
      };
    }

    // Read access control results
    const accessControlFile = path.join(resultsDir, 'access_control', 'access_control_results.json');
    let accessControlData = null;

    if (fs.existsSync(accessControlFile)) {
      accessControlData = JSON.parse(fs.readFileSync(accessControlFile, 'utf-8'));
    }

    // Read anomaly detection results
    const anomalyFile = path.join(resultsDir, 'anomaly_detection', 'anomaly_detection_results.json');
    let anomalyData = null;

    if (fs.existsSync(anomalyFile)) {
      anomalyData = JSON.parse(fs.readFileSync(anomalyFile, 'utf-8'));
    }

    // Read comprehensive report
    const reportFile = path.join(resultsDir, 'COMPREHENSIVE_EVALUATION_REPORT.json');
    let comprehensiveReport = null;

    if (fs.existsSync(reportFile)) {
      comprehensiveReport = JSON.parse(fs.readFileSync(reportFile, 'utf-8'));
    }

    res.json({
      hasResults: true,
      encryption: {
        data: encryptionData,
        graphData: encryptionGraphData,
        summary: encryptionData?.summary || null
      },
      signature: {
        data: signatureData,
        summary: signatureData?.summary || null
      },
      watermark: {
        data: watermarkData,
        graphData: watermarkGraphData,
        summary: watermarkData?.summary || null
      },
      accessControl: {
        data: accessControlData,
        summary: accessControlData?.summary || null
      },
      anomaly: {
        data: anomalyData,
        summary: anomalyData?.summary || null
      },
      comprehensive: comprehensiveReport
    });
  } catch (error) {
    console.error('Get evaluation performance error:', error);
    res.status(500).json({ error: 'Failed to fetch evaluation performance data' });
  }
});

// Feature-specific metric endpoints for frontend convenience
router.get('/metrics/watermarking', adminMiddleware, async (_req, res) => {
  try {
    const db = require('../config/db');
    const [rows] = await db.query(`
      SELECT COUNT(*) AS applied, ROUND(AVG(metric_value), 2) AS avg_ms
      FROM evaluation_results
      WHERE metric_key = 'watermark_ms'
    `);
    const applied = Number(rows[0]?.applied || 0);
    res.json({ stats: { applied, failed: 0, total: applied }, performance: { averageTimeMs: rows[0]?.avg_ms ?? null } });
  } catch (error) {
    console.error('Get watermarking metrics error:', error);
    res.status(500).json({ error: 'Failed to fetch watermarking metrics' });
  }
});

router.get('/metrics/signature', adminMiddleware, async (_req, res) => {
  try {
    const db = require('../config/db');
    const [rows] = await db.query(`
      SELECT COUNT(*) AS signed, ROUND(AVG(metric_value), 2) AS avg_ms
      FROM evaluation_results
      WHERE metric_key = 'sign_ms'
    `);
    const signed = Number(rows[0]?.signed || 0);
    res.json({ stats: { signed, success: signed, failed: 0, total: signed }, performance: { averageTimeMs: rows[0]?.avg_ms ?? null } });
  } catch (error) {
    console.error('Get signature metrics error:', error);
    res.status(500).json({ error: 'Failed to fetch signature metrics' });
  }
});

// Document Management Endpoints

// Get all documents with ownership and metadata
router.get('/documents', adminMiddleware, async (req, res) => {
  try {
    const db = require('../config/db');
    
    const [documents] = await db.query(`
      SELECT 
        f.id,
        f.filename,
        f.originalname,
        f.uploaded_at,
        f.owner_id,
        u.email as owner_email,
        u.name as owner_name,
        f.storage_mode,
        f.file_size_bytes,
        f.signature_hash,
        f.watermark_applied,
        f.watermark_email,
        f.encryption_algorithm,
        f.last_verified_at,
        COUNT(DISTINCT a.id) as access_rules_count,
        COUNT(DISTINCT l.id) as log_entries_count
      FROM files f
      LEFT JOIN users u ON f.owner_id = u.id
      LEFT JOIN access_rules a ON f.id = a.file_id
      LEFT JOIN logs l ON f.id = l.file_id
      GROUP BY f.id, f.filename, f.originalname, f.uploaded_at, f.owner_id, u.email, u.name, f.storage_mode, f.file_size_bytes, f.signature_hash, f.watermark_applied, f.watermark_email, f.encryption_algorithm, f.last_verified_at
      ORDER BY f.uploaded_at DESC
    `);
    
    res.json({ documents });
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

// Verify document authenticity (signature verification)
router.post('/documents/:id/verify-authenticity', adminMiddleware, async (req, res) => {
  try {
    const fileId = req.params.id;
    const db = require('../config/db');
    
    // Get file info including stored signature
    const [files] = await db.query('SELECT * FROM files WHERE id = ?', [fileId]);
    if (!files.length) {
      return res.status(404).json({ error: 'Document not found' });
    }
    const file = files[0];
    
    // Check if file exists in storage
    const storageService = require('../services/storageService');
    const fileExists = await storageService.fileExists(file.filename);
    if (!fileExists) {
      return res.status(404).json({ error: 'Document not found in storage' });
    }
    
    // Download and verify signature
    const fileData = await storageService.downloadFile(file.filename);
    const signUtil = require('../utils/sign');
    
    // The HMAC is keyed with the uploader's passkey. The server deliberately does not
    // store that passkey, so an administrator must supply it to perform real verification.
    const passkey = req.body && req.body.passkey;
    if (!passkey) {
      return res.status(400).json({ error: 'Document passkey is required for cryptographic signature verification.' });
    }
    const verification = await signUtil.verifyDocumentSignature(fileData.buffer, file.signature_hash, passkey);
    const isValid = verification.isValid === true;
    
    // Get watermark info
    const [wmRecs] = await db.query('SELECT * FROM document_watermarks WHERE file_id = ? ORDER BY applied_at DESC LIMIT 1', [fileId]);
    const watermarkDetected = wmRecs.length > 0;
    
    const verificationResult = {
      isValid,
      hasSignature: file.signature_hash !== null,
      signatureAlgorithm: file.signature_algorithm,
      watermarkApplied: file.watermark_applied,
      watermarkDetected,
      watermarkEmail: file.watermark_email,
      encryptionAlgorithm: file.encryption_algorithm,
      message: verification.message,
    };

    const signatureDetails = {
      id: file.id,
      hash: file.signature_hash,
      algorithm: file.signature_algorithm,
      signedBy: file.owner_id || null,
      createdAt: file.uploaded_at || null
    };

    // Update last verified timestamp
    await db.query('UPDATE files SET last_verified_at = NOW() WHERE id = ?', [fileId]);

    // Record verification in document_verifications table
    try {
      await db.query(`
        INSERT INTO document_verifications 
        (file_id, verified_by, signature_valid, watermark_detected, encryption_confirmed, verification_details) 
        VALUES (?, ?, ?, ?, ?, ?)
      `, [fileId, req.user.email, verificationResult.isValid, verificationResult.watermarkDetected, isValid, JSON.stringify({ ...verificationResult, cryptographicVerification: verification })]);
    } catch (e) {
      console.warn('Failed to record verification:', e);
    }
    
    // Log the verification
    const logger = require('../utils/logger');
    logger.logAction(req.user.email, 'verify_authenticity', fileId, verificationResult.isValid ? 'success' : 'failed', req);
    
    res.json({
      documentId: fileId,
      filename: file.originalname,
      verification: { ...verificationResult, ...verification },
      signature: signatureDetails,
      verifiedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Verify authenticity error:', error);
    res.status(500).json({ error: 'Failed to verify document authenticity' });
  }
});

// Get document access history and metadata
router.get('/documents/:id/details', adminMiddleware, async (req, res) => {
  try {
    const fileId = req.params.id;
    const db = require('../config/db');
    
    // Get file info
    const [files] = await db.query(`
      SELECT f.*, u.email as owner_email, u.name as owner_name
      FROM files f
      LEFT JOIN users u ON f.owner_id = u.id
      WHERE f.id = ?
    `, [fileId]);
    
    if (!files.length) {
      return res.status(404).json({ error: 'Document not found' });
    }
    const file = files[0];
    
    // Get access rules
    const [accessRules] = await db.query(`
      SELECT a.*, u.email as granted_to_email, u.name as granted_to_name
      FROM access_rules a
      LEFT JOIN users u ON a.user_email = u.email
      WHERE a.file_id = ?
      ORDER BY a.created_at DESC
    `, [fileId]);
    
    // Get recent logs
    const [logs] = await db.query(`
      SELECT l.*, u.email as user_email, u.name as user_name
      FROM logs l
      LEFT JOIN users u ON l.user_email = u.email
      WHERE l.file_id = ?
      ORDER BY l.timestamp DESC
      LIMIT 50
    `, [fileId]);
    
    // Get signature verification history
    const [signatureLogs] = await db.query(`
      SELECT * FROM logs 
      WHERE file_id = ? AND action = 'verify_authenticity'
      ORDER BY timestamp DESC
      LIMIT 10
    `, [fileId]);

    // Get watermark details
    const [watermarks] = await db.query(`
      SELECT * FROM document_watermarks
      WHERE file_id = ?
      ORDER BY applied_at DESC
    `, [fileId]);

    // Get signature details
    const [signatures] = await db.query(`
      SELECT id, signature_hash, signature_algorithm, created_at, verified_count, last_verified_at
      FROM document_signatures
      WHERE file_id = ?
    `, [fileId]);

    // Get verification history
    const [verifications] = await db.query(`
      SELECT verified_by, signature_valid, watermark_detected, encryption_confirmed, verification_details, verified_at
      FROM document_verifications
      WHERE file_id = ?
      ORDER BY verified_at DESC
      LIMIT 20
    `, [fileId]);
    
    res.json({
      document: file,
      accessRules,
      logs,
      watermarks,
      signatures,
      verifications,
      signatureVerifications: signatureLogs
    });
  } catch (error) {
    console.error('Get document details error:', error);
    res.status(500).json({ error: 'Failed to fetch document details' });
  }
});

module.exports = router;


