const express = require('express');
const { eventAnalytics } = require('../controllers/analyticsController');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/:eventId', protect, requireRole('organizer'), eventAnalytics);

module.exports = router;
