const mongoose = require('mongoose');
const SupportTicket = require('../models/SupportTicket');
const Event = require('../models/Event');
const notify = require('../utils/notify');
const asyncHandler = require('../utils/asyncHandler');

const POPULATE = [
  { path: 'event', select: 'title date venue category bannerImage' },
  { path: 'attendee', select: 'name email' },
  { path: 'organizer', select: 'name email' },
];

const isParticipant = (ticket, user) =>
  ticket.attendee._id.equals(user._id) || ticket.organizer._id.equals(user._id);

async function findTicketFor(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ message: 'Ticket not found' });
    return null;
  }
  const ticket = await SupportTicket.findById(req.params.id).populate(POPULATE);
  if (!ticket || !isParticipant(ticket, req.user)) {
    res.status(404).json({ message: 'Ticket not found' });
    return null;
  }
  return ticket;
}

// Attendee opens a ticket about an event.
const createTicket = asyncHandler(async (req, res) => {
  const { eventId, subject, category, message } = req.body;
  if (!eventId || !subject?.trim() || !message?.trim()) {
    return res.status(400).json({ message: 'eventId, subject and message are required' });
  }
  if (!mongoose.isValidObjectId(eventId)) return res.status(404).json({ message: 'Event not found' });
  const event = await Event.findById(eventId).populate('organizer', 'name email');
  if (!event || !event.organizer) return res.status(404).json({ message: 'Event not found' });

  const ticket = await SupportTicket.create({
    event: event._id,
    attendee: req.user._id,
    organizer: event.organizer._id,
    subject: subject.trim(),
    category,
    messages: [{ sender: req.user._id, senderRole: 'attendee', body: message.trim() }],
  });

  await notify({
    userId: event.organizer._id,
    email: event.organizer.email,
    eventId: event._id,
    type: 'support_ticket',
    message: `New support ticket from ${req.user.name} about "${event.title}": ${ticket.subject}`,
    emailSubject: `New support ticket: ${ticket.subject}`,
  }).catch(() => {});

  res.status(201).json(await ticket.populate(POPULATE));
});

// Lists the signed-in user's tickets: tickets they raised (attendee) or received (organizer).
const listTickets = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'organizer' ? { organizer: req.user._id } : { attendee: req.user._id };
  if (['open', 'answered', 'resolved'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.event && mongoose.isValidObjectId(req.query.event)) filter.event = req.query.event;

  const tickets = await SupportTicket.find(filter)
    .sort({ lastActivityAt: -1 })
    .limit(200)
    .populate(POPULATE)
    .select('-messages.body');
  res.json(
    tickets.map((t) => ({
      ...t.toObject(),
      messageCount: t.messages.length,
      lastSenderRole: t.messages[t.messages.length - 1]?.senderRole,
      messages: undefined,
    }))
  );
});

const getTicket = asyncHandler(async (req, res) => {
  const ticket = await findTicketFor(req, res);
  if (ticket) res.json(ticket);
});

const addMessage = asyncHandler(async (req, res) => {
  const body = req.body.message?.trim();
  if (!body) return res.status(400).json({ message: 'message is required' });
  const ticket = await findTicketFor(req, res);
  if (!ticket) return;

  const fromOrganizer = ticket.organizer._id.equals(req.user._id);
  ticket.messages.push({ sender: req.user._id, senderRole: fromOrganizer ? 'organizer' : 'attendee', body });
  // A reply reopens a resolved ticket and hands the turn to the other side.
  ticket.status = fromOrganizer ? 'answered' : 'open';
  ticket.lastActivityAt = new Date();
  await ticket.save();

  const recipient = fromOrganizer ? ticket.attendee : ticket.organizer;
  await notify({
    userId: recipient._id,
    email: recipient.email,
    eventId: ticket.event._id,
    type: 'support_ticket',
    message: `${req.user.name} replied to "${ticket.subject}"`,
    emailSubject: `New reply: ${ticket.subject}`,
  }).catch(() => {});

  res.json(ticket);
});

const updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['open', 'resolved'].includes(status)) {
    return res.status(400).json({ message: 'status must be open or resolved' });
  }
  const ticket = await findTicketFor(req, res);
  if (!ticket) return;
  ticket.status = status;
  ticket.lastActivityAt = new Date();
  await ticket.save();
  res.json(ticket);
});

module.exports = { createTicket, listTickets, getTicket, addMessage, updateStatus };
