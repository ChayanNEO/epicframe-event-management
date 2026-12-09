const express = require('express');
const { listAnnouncements, postAnnouncement } = require('../controllers/announcementController');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/:id/announcements', listAnnouncements);
router.post('/:id/announcements', protect, requireRole('organizer'), postAnnouncement);

module.exports = router;
