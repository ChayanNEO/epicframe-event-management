const express = require('express');
const {
  listEvents,
  listMyEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  publishEvent,
} = require('../controllers/eventController');
const { registerForEvent, eventRegistrations } = require('../controllers/registrationController');
const { addAgendaItem, updateAgendaItem, deleteAgendaItem } = require('../controllers/agendaController');
const { protect, optionalAuth, requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.get('/', listEvents);
router.get('/mine', protect, requireRole('organizer'), listMyEvents);
router.get('/:id', optionalAuth, getEvent);

router.post('/', protect, requireRole('organizer'), upload.single('banner'), createEvent);
router.put('/:id', protect, requireRole('organizer'), upload.single('banner'), updateEvent);
router.delete('/:id', protect, requireRole('organizer'), deleteEvent);
router.patch('/:id/publish', protect, requireRole('organizer'), publishEvent);

router.post('/:id/register', protect, requireRole('attendee'), registerForEvent);
router.get('/:id/registrations', protect, requireRole('organizer'), eventRegistrations);

router.post('/:id/agenda', protect, requireRole('organizer'), addAgendaItem);
router.put('/:id/agenda/:itemId', protect, requireRole('organizer'), updateAgendaItem);
router.delete('/:id/agenda/:itemId', protect, requireRole('organizer'), deleteAgendaItem);

module.exports = router;
