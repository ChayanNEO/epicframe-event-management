const express = require('express');
const rateLimit = require('express-rate-limit');
const { verifyTicket } = require('../controllers/registrationController');

const router = express.Router();

// Public: scanning a ticket's QR code lands here (via the /verify page).
router.get('/verify/:id', rateLimit({ windowMs: 60 * 1000, max: 60 }), verifyTicket);

module.exports = router;
