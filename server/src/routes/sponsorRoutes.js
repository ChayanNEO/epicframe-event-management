const express = require('express');
const { listSponsors, applySponsor, updateSponsorStatus } = require('../controllers/sponsorController');
const { protect, optionalAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/:id/sponsors', optionalAuth, listSponsors);
router.post('/:id/sponsors', applySponsor);
router.patch('/:id/sponsors/:sponsorId', protect, requireRole('organizer'), updateSponsorStatus);

module.exports = router;
