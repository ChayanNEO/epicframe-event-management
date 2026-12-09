const express = require('express');
const {
  myRegistrations,
  payForRegistration,
  cancelPendingRegistration,
  getRefundQuote,
  cancelRegistration,
} = require('../controllers/registrationController');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/me', protect, myRegistrations);
router.post('/:id/pay', protect, requireRole('attendee'), payForRegistration);
router.delete('/:id', protect, requireRole('attendee'), cancelPendingRegistration);
router.get('/:id/refund-quote', protect, requireRole('attendee'), getRefundQuote);
router.post('/:id/cancel', protect, requireRole('attendee'), cancelRegistration);

module.exports = router;
