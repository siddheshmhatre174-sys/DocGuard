const express = require('express');
const router = express.Router();
const logController = require('../controllers/logController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

router.get('/all', authenticateToken, requireAdmin, logController.getAllLogs);
// user-specific log access removed for privacy: only admins can fetch logs via /all

module.exports = router;
