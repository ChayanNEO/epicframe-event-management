const QRCode = require('qrcode');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const asyncHandler = require('../utils/asyncHandler');
const notify = require('../utils/notify');

// POST /api/events/:id/register - attendee registers + "buys" tickets (mock checkout, no real payment).
const registerForEvent = asyncHandler(async (req, res) => {
  const { ticketType, quantity = 1 } = req.body;
  if (!ticketType) return res.status(400).json({ message: 'ticketType is required' });
  if (quantity < 1) return res.status(400).json({ message: 'quantity must be at least 1' });

  const event = await Event.findById(req.params.id);
  if (!event || event.status !== 'published') {
    return res.status(404).json({ message: 'Event not found' });
  }

  const type = event.ticketTypes.find((t) => t.name === ticketType);
  if (!type) return res.status(400).json({ message: 'Unknown ticket type' });
  if (type.sold + quantity > type.quantity) {
    return res.status(409).json({ message: 'Not enough tickets remaining for this type' });
  }

  type.sold += Number(quantity);
  await event.save();

  const totalPrice = type.price * quantity;
  const registration = await Registration.create({
    event: event._id,
    attendee: req.user._id,
    ticketType,
    quantity,
    totalPrice,
  });

  const qrPayload = JSON.stringify({ registrationId: registration._id, eventId: event._id });
  registration.qrCode = await QRCode.toDataURL(qrPayload);
  await registration.save();

  await notify({
    userId: req.user._id,
    email: req.user.email,
    eventId: event._id,
    type: 'registration_confirmed',
    message: `You're registered for "${event.title}" (${ticketType} x${quantity}).`,
    emailSubject: `Registration confirmed: ${event.title}`,
  });

  res.status(201).json(registration);
});

// GET /api/registrations/me - the logged-in attendee's tickets
const myRegistrations = asyncHandler(async (req, res) => {
  const registrations = await Registration.find({ attendee: req.user._id })
    .populate('event', 'title date time venue bannerImage status')
    .sort({ createdAt: -1 });
  res.json(registrations);
});

// GET /api/events/:id/registrations - organizer view of who's registered for their event
const eventRegistrations = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (String(event.organizer) !== String(req.user._id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const registrations = await Registration.find({ event: event._id }).populate('attendee', 'name email');
  res.json(registrations);
});

module.exports = { registerForEvent, myRegistrations, eventRegistrations };
