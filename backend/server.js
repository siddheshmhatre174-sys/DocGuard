require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const fileRoutes = require('./routes/fileRoutes');
const accessRoutes = require('./routes/accessRoutes');
const logRoutes = require('./routes/logRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { initializeAzure } = require('./config/azure');
const accessCleanupService = require('./services/accessCleanupService');
const securityRoutes = require('./routes/securityRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const { securityAuditMiddleware } = require('./middleware/securityMiddleware');

const app = express();
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',').map(v => v.trim()).filter(Boolean);
app.use(cors({ origin(origin, callback) {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error('Origin is not allowed by CORS'));
}, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : false);
app.use(securityAuditMiddleware);

app.use('/auth', authRoutes);
app.use('/files', fileRoutes);
app.use('/access', accessRoutes);
app.use('/logs', logRoutes);
app.use('/admin', adminRoutes);
app.use('/security', securityRoutes);
app.use('/feedback', feedbackRoutes);

app.get('/', (req, res) => res.json({ status: 'DocGuard backend running' }));
app.get('/health', async (_req, res) => { try { await db.query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }); } catch (_error) { res.status(503).json({ status: 'degraded', database: 'unavailable' }); } });

app.use((err, _req, res, _next) => {
  if (err && (err.name === 'MulterError' || /Unsupported file type/.test(err.message || ''))) {
    return res.status(400).json({ error: err.message || 'Upload rejected' });
  }
  console.error('Unhandled request error:', err && err.message);
  return res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;

// Initialize Azure storage on startup
const db = require('./config/db');

const startServer = async () => {
  try {
    // Verify DB connection first
    await db.query('SELECT 1');

    // Initialize Azure storage (will fail gracefully if not configured)
    await initializeAzure();

    // Start periodic cleanup of expired access rules
    accessCleanupService.startPeriodicCleanup();

    app.listen(PORT, () => {
      console.log(`✅ Backend running on port ${PORT}`);
      console.log('📁 Storage: Local (Azure available if configured)');
      console.log('🧹 Access cleanup service: Running (hourly)');
    });
  } catch (error) {
    console.error('Failed to start server:', error.message || error);
    if (error.code === 'ETIMEDOUT' || error.code === 'ECONNREFUSED') {
      console.error('Database connection failed. Check MySQL service and DB settings in .env (DB_HOST, DB_USER, DB_PASS, DB_NAME).');
    }
    process.exit(1);
  }
};

startServer();
