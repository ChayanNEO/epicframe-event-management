const express = require('express');
const { createTicket, listTickets, getTicket, addMessage, updateStatus } = require('../controllers/supportController');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(protect, requireRole('attendee', 'organizer'));
router.get('/', listTickets);
router.post('/', requireRole('attendee'), createTicket);
router.get('/:id', getTicket);
router.post('/:id/messages', addMessage);
router.patch('/:id/status', updateStatus);

module.exports = router;
