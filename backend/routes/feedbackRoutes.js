const express = require('express');
const router = express.Router();
const controller = require('../controllers/feedbackController');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

router.post('/', controller.createFeedback);
router.get('/', authenticateToken, requireAdmin, controller.getFeedback);
router.post('/:id/reply', authenticateToken, requireAdmin, controller.replyFeedback);
module.exports = router;
