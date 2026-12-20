const express = require('express');
const router = express.Router();
const accessController = require('../controllers/accessController');
const otpController = require('../controllers/otpController');
const { authenticateToken } = require('../middleware/authMiddleware');

router.post('/grant', authenticateToken, accessController.grantAccess);
router.get('/shared', authenticateToken, accessController.getSharedFiles);
router.post('/request', authenticateToken, accessController.createAccessRequest);
router.get('/requests/pending', authenticateToken, accessController.getPendingRequests);
router.post('/requests/respond', authenticateToken, accessController.respondToRequest);

// Validation endpoint - must be called before OTP request
router.post('/validate/:id', authenticateToken, accessController.validateAccessForOtp);
// OTP endpoints for file access
router.post('/otp/request/:id', authenticateToken, otpController.requestOtp);
router.post('/otp/verify/:id', authenticateToken, otpController.verifyOtp);

// Location-based access audit routes
router.get('/history/:id', authenticateToken, accessController.getLocationAccessHistory);
router.get('/denied/:id', authenticateToken, accessController.getDeniedAttempts);
router.get('/location/current', authenticateToken, accessController.getCurrentUserLocation);

// Access management routes (for document owner)
router.get('/manage/owned-shared', authenticateToken, accessController.getOwnedSharedFiles);
router.get('/manage/rules/:id', authenticateToken, accessController.getFileAccessRules);
router.delete('/manage/revoke/:ruleId', authenticateToken, accessController.revokeAccess);
router.put('/manage/update/:ruleId', authenticateToken, accessController.updateAccess);

module.exports = router;
