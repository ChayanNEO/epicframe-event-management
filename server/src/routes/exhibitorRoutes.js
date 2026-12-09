const express = require('express');
const { listExhibitors, applyExhibitor, updateExhibitorStatus } = require('../controllers/exhibitorController');
const { protect, optionalAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/:id/exhibitors', optionalAuth, listExhibitors);
router.post('/:id/exhibitors', applyExhibitor);
router.patch('/:id/exhibitors/:exhibitorId', protect, requireRole('organizer'), updateExhibitorStatus);

module.exports = router;
