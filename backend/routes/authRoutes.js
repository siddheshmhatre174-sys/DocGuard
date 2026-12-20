const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');
const { createLoginRateLimiter } = require('../middleware/securityMiddleware');
const loginRateLimiter = createLoginRateLimiter({ windowMs: Number(process.env.LOGIN_RATE_WINDOW_MS) || 900000, maxAttempts: Number(process.env.LOGIN_RATE_MAX_ATTEMPTS) || 10 });

router.post('/register', authController.register);
router.post('/login', loginRateLimiter, authController.login);

router.get('/profile', authenticateToken, authController.getProfile);
router.put('/profile', authenticateToken, authController.updateProfile);

router.get('/users', authenticateToken, requireAdmin, authController.getAllUsers);
router.post('/users', authenticateToken, requireAdmin, authController.createUserByAdmin);
router.put('/users/:id', authenticateToken, requireAdmin, authController.updateUser);
router.delete('/users/:id', authenticateToken, requireAdmin, authController.deleteUser);

module.exports = router;
