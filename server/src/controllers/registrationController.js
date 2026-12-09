const crypto = require('crypto');
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const asyncHandler = require('../utils/asyncHandler');
const notify = require('../utils/notify');
const { processPayment, PaymentError } = require('../utils/dummyGateway');
const { attachQr, isValidSignature, ticketSignature } = require('../utils/ticketQr');

// Ticket JSON for its owner, with the path the QR code points at.
const ownTicketJson = (registration) => ({
  ...registration.toJSON(),
  verifyPath:
    registration.status === 'pending' ? null : `/verify/${registration._id}?sig=${ticketSignature(registration._id)}`,
});

// An unpaid order holds its seats for this long, so two people can't pay for the last seat.
const HOLD_MINUTES = 15;
const holdCutoff = () => new Date(Date.now() - HOLD_MINUTES * 60 * 1000);

// Seats of a ticket type currently held by other people's unpaid orders.
async function heldSeats(eventId, ticketType, excludeId) {
  const match = {
    event: new mongoose.Types.ObjectId(String(eventId)),
    ticketType,
    status: 'pending',
    createdAt: { $gte: holdCutoff() },
  };
  if (excludeId) match._id = { $ne: excludeId };
  const [row] = await Registration.aggregate([{ $match: match }, { $group: { _id: null, n: { $sum: '$quantity' } } }]);
  return row?.n || 0;
}

// POST /api/events/:id/register - attendee starts checkout: creates an unpaid order.
// The ticket (and its QR code) is only issued once the order is paid.
const registerForEvent = asyncHandler(async (req, res) => {
  const { ticketType } = req.body;
  const quantity = Number(req.body.quantity ?? 1);
  if (!ticketType) return res.status(400).json({ message: 'ticketType is required' });
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    return res.status(400).json({ message: 'quantity must be between 1 and 20' });
  }

  const event = await Event.findById(req.params.id);
  if (!event || event.status !== 'published') {
    return res.status(404).json({ message: 'Event not found' });
  }

  const type = event.ticketTypes.find((t) => t.name === ticketType);
  if (!type) return res.status(400).json({ message: 'Unknown ticket type' });

  // Starting checkout again replaces this attendee's earlier unpaid order for the event.
  await Registration.deleteMany({ event: event._id, attendee: req.user._id, status: 'pending' });

  const available = type.quantity - type.sold - (await heldSeats(event._id, ticketType));
  if (quantity > available) {
    return res.status(409).json({ message: 'Not enough tickets remaining for this type' });
  }

  const registration = await Registration.create({
    event: event._id,
    attendee: req.user._id,
    ticketType,
    quantity,
    totalPrice: type.price * quantity,
    status: 'pending',
  });

  res.status(201).json({
    ...registration.toJSON(),
    unitPrice: type.price,
    holdExpiresAt: new Date(registration.createdAt.getTime() + HOLD_MINUTES * 60 * 1000),
    event: { _id: event._id, title: event.title, date: event.date, time: event.time, venue: event.venue },
  });
});

async function findOwnRegistration(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ message: 'Order not found' });
    return null;
  }
  const registration = await Registration.findOne({ _id: req.params.id, attendee: req.user._id });
  if (!registration) res.status(404).json({ message: 'Order not found' });
  return registration;
}

// POST /api/registrations/:id/pay - pay for an order through the dummy gateway.
const payForRegistration = asyncHandler(async (req, res) => {
  const registration = await findOwnRegistration(req, res);
  if (!registration) return;
  if (registration.status !== 'pending') {
    return res.status(409).json({ message: 'This order has already been processed' });
  }

  const event = await Event.findById(registration.event);
  const type = event?.ticketTypes.find((t) => t.name === registration.ticketType);
  if (!event || event.status !== 'published' || !type) {
    return res.status(409).json({ message: 'This event is no longer available' });
  }

  // If the hold ran out, the seats may have gone to someone else in the meantime.
  const held = await heldSeats(event._id, registration.ticketType, registration._id);
  if (type.sold + held + registration.quantity > type.quantity) {
    return res.status(409).json({ message: 'Sorry, these tickets sold out while you were paying' });
  }

  let payment;
  try {
    payment = processPayment({ amount: registration.totalPrice, ...req.body });
  } catch (err) {
    if (err instanceof PaymentError) return res.status(err.status).json({ message: err.message });
    throw err;
  }

  type.sold += registration.quantity;
  await event.save();

  registration.status = 'confirmed';
  registration.payment = payment;
  await attachQr(req, registration);
  await registration.save();

  await notify({
    userId: req.user._id,
    email: req.user.email,
    eventId: event._id,
    type: 'registration_confirmed',
    message: `Payment received — you're registered for "${event.title}" (${registration.ticketType} x${registration.quantity}).`,
    emailSubject: `Your ticket for ${event.title}`,
  }).catch(() => {});

  await registration.populate('event', 'title date time venue bannerImage category status');
  res.json(ownTicketJson(registration));
});

// Cancelling a paid ticket refunds the amount paid minus this fee.
const CANCELLATION_FEE_PERCENT = 5;
const roundRupees = (n) => Math.round(n * 100) / 100;

function refundQuote(registration) {
  const paidAmount = registration.payment?.amount ?? registration.totalPrice ?? 0;
  const fee = roundRupees((paidAmount * CANCELLATION_FEE_PERCENT) / 100);
  return { paidAmount, feePercent: CANCELLATION_FEE_PERCENT, fee, amount: roundRupees(paidAmount - fee) };
}

async function cancellableRegistration(req, res) {
  const registration = await findOwnRegistration(req, res);
  if (!registration) return null;
  if (registration.status !== 'confirmed') {
    res.status(409).json({ message: 'Only active tickets can be cancelled' });
    return null;
  }
  if (registration.checkedIn) {
    res.status(409).json({ message: 'This ticket has already been used for entry' });
    return null;
  }
  const event = await Event.findById(registration.event);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  if (event && new Date(event.date) < startOfToday) {
    res.status(409).json({ message: 'Tickets for past events can’t be cancelled' });
    return null;
  }
  return { registration, event };
}

// GET /api/registrations/:id/refund-quote - what cancelling would refund
const getRefundQuote = asyncHandler(async (req, res) => {
  const found = await cancellableRegistration(req, res);
  if (!found) return;
  res.json({ ...refundQuote(found.registration), destination: found.registration.payment?.display || '' });
});

// POST /api/registrations/:id/cancel - attendee cancels a paid ticket and is refunded
const cancelRegistration = asyncHandler(async (req, res) => {
  const found = await cancellableRegistration(req, res);
  if (!found) return;
  const { registration, event } = found;

  // Give the seats back so someone else can book them.
  const type = event?.ticketTypes.find((t) => t.name === registration.ticketType);
  if (type) {
    type.sold = Math.max(0, type.sold - registration.quantity);
    await event.save();
  }

  const quote = refundQuote(registration);
  registration.status = 'cancelled';
  registration.cancelledAt = new Date();
  registration.refund = {
    ...quote,
    refundId: quote.amount > 0 ? `rfnd_${crypto.randomBytes(7).toString('hex').toUpperCase()}` : '',
    destination: registration.payment?.method === 'free' ? '' : registration.payment?.display || '',
    refundedAt: new Date(),
  };
  await registration.save();

  const title = event?.title || 'your event';
  await notify({
    userId: req.user._id,
    email: req.user.email,
    eventId: registration.event,
    type: 'ticket_cancelled',
    message:
      quote.amount > 0
        ? `Your ticket for "${title}" was cancelled. ₹${quote.amount} will be refunded to ${registration.refund.destination} (₹${quote.fee} cancellation fee).`
        : `Your ticket for "${title}" was cancelled.`,
    emailSubject: `Ticket cancelled: ${title}`,
  }).catch(() => {});

  await registration.populate('event', 'title date time venue bannerImage category status');
  res.json(ownTicketJson(registration));
});

// DELETE /api/registrations/:id - abandon an unpaid order (frees its seats right away).
const cancelPendingRegistration = asyncHandler(async (req, res) => {
  const registration = await findOwnRegistration(req, res);
  if (!registration) return;
  if (registration.status !== 'pending') {
    return res.status(409).json({ message: 'Only unpaid orders can be cancelled here' });
  }
  await registration.deleteOne();
  res.json({ message: 'Order cancelled' });
});

// GET /api/registrations/me - the logged-in attendee's tickets (paid ones only), newest first
const myRegistrations = asyncHandler(async (req, res) => {
  const registrations = await Registration.find({ attendee: req.user._id, status: { $ne: 'pending' } })
    .populate('event', 'title date time venue bannerImage category status')
    .sort({ createdAt: -1 });

  // Tickets issued before verification links existed get a scannable QR on first view.
  await Promise.all(
    registrations
      .filter((r) => r.status === 'confirmed' && r.qrVersion !== 2)
      .map(async (r) => {
        await attachQr(req, r);
        await Registration.updateOne({ _id: r._id }, { qrCode: r.qrCode, qrVersion: 2 });
      })
  );

  res.json(registrations.map(ownTicketJson));
});

// GET /api/tickets/verify/:id?sig=... - public: what a scanned QR code shows.
const verifyTicket = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id) || !isValidSignature(id, req.query.sig)) {
    return res.status(404).json({ valid: false, message: 'This ticket could not be verified' });
  }
  const registration = await Registration.findById(id)
    .populate('event', 'title date time venue category bannerImage')
    .populate('attendee', 'name');
  if (!registration || registration.status === 'pending') {
    return res.status(404).json({ valid: false, message: 'This ticket could not be verified' });
  }

  res.json({
    valid: registration.status === 'confirmed',
    status: registration.status,
    ticketCode: registration.ticketCode,
    attendeeName: registration.attendee?.name || 'Attendee',
    ticketType: registration.ticketType,
    quantity: registration.quantity,
    checkedIn: registration.checkedIn,
    bookedAt: registration.createdAt,
    event: registration.event,
  });
});

// GET /api/events/:id/registrations - organizer view of who's registered for their event
const eventRegistrations = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (String(event.organizer) !== String(req.user._id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  const registrations = await Registration.find({ event: event._id, status: { $ne: 'pending' } }).populate(
    'attendee',
    'name email'
  );
  res.json(registrations);
});

module.exports = {
  registerForEvent,
  payForRegistration,
  cancelPendingRegistration,
  getRefundQuote,
  cancelRegistration,
  myRegistrations,
  verifyTicket,
  eventRegistrations,
};
