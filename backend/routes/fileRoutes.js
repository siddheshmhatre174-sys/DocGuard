const express = require('express');
const router = express.Router();
const fileController = require('../controllers/fileController');
const upload = require('../middleware/upload');
const { authenticateToken } = require('../middleware/authMiddleware');
const { checkAccess } = require('../controllers/accessController');
const { createSensitiveRateLimiter } = require('../middleware/securityMiddleware');
const sensitiveRateLimiter = createSensitiveRateLimiter({ windowMs: 60000, maxRequests: 120 });

router.post('/upload', authenticateToken, sensitiveRateLimiter, upload.single('file'), fileController.uploadFile);
router.get('/my-files', authenticateToken, sensitiveRateLimiter, fileController.listUserFiles);
router.get('/download/:id', authenticateToken, sensitiveRateLimiter, checkAccess, fileController.downloadFile);
router.post('/download/:id', authenticateToken, sensitiveRateLimiter, checkAccess, fileController.downloadFileWithPasskey);
router.post('/view/:id', authenticateToken, sensitiveRateLimiter, checkAccess, fileController.viewFile);
router.delete('/:id', authenticateToken, sensitiveRateLimiter, fileController.deleteFile);

module.exports = router;
