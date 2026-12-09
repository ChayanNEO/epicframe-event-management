const Event = require('../models/Event');
const Registration = require('../models/Registration');
const asyncHandler = require('../utils/asyncHandler');
const saveUpload = require('../utils/saveUpload');

// GET /api/events - public listing with search/filter. Only published events are visible
// unless the caller is the organizer viewing their own (handled by /mine instead).
const listEvents = asyncHandler(async (req, res) => {
  const { search, category, from, to } = req.query;
  const query = { status: 'published' };

  if (category) query.category = category;
  if (from || to) {
    query.date = {};
    if (from) query.date.$gte = new Date(from);
    if (to) query.date.$lte = new Date(to);
  }
  if (search) {
    query.$text = { $search: search };
  }

  const events = await Event.find(query).sort({ date: 1 }).populate('organizer', 'name');
  res.json(events);
});

// GET /api/events/mine - organizer's own events regardless of status
const listMyEvents = asyncHandler(async (req, res) => {
  const events = await Event.find({ organizer: req.user._id }).sort({ createdAt: -1 });
  res.json(events);
});

// GET /api/events/:id - public detail. Draft events only visible to their organizer.
const getEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id).populate('organizer', 'name email');
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (event.status === 'draft' && (!req.user || String(event.organizer._id) !== String(req.user._id))) {
    return res.status(404).json({ message: 'Event not found' });
  }
  res.json(event);
});

// multipart/form-data (used for the banner upload) stringifies every field, so array/object
// fields like ticketTypes arrive as JSON text instead of a real array — parse them back.
function parseTicketTypes(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

const createEvent = asyncHandler(async (req, res) => {
  const { title, description, category, otherCategoryDetail, date, time, venue, ticketTypes } = req.body;
  if (!title || !description || !date || !time || !venue) {
    return res.status(400).json({ message: 'title, description, date, time and venue are required' });
  }
  const event = await Event.create({
    title,
    description,
    category,
    otherCategoryDetail,
    date,
    time,
    venue,
    organizer: req.user._id,
    ticketTypes: parseTicketTypes(ticketTypes),
    bannerImage: (await saveUpload(req.file)) || '',
  });
  res.status(201).json(event);
});

const ensureOwner = (event, user) => String(event.organizer) === String(user._id);

const updateEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (!ensureOwner(event, req.user)) return res.status(403).json({ message: 'Forbidden' });

  const fields = ['title', 'description', 'category', 'otherCategoryDetail', 'date', 'time', 'venue', 'status'];
  fields.forEach((field) => {
    if (req.body[field] !== undefined) event[field] = req.body[field];
  });
  if (req.body.ticketTypes !== undefined) event.ticketTypes = parseTicketTypes(req.body.ticketTypes);
  if (req.file) event.bannerImage = await saveUpload(req.file);

  await event.save();
  res.json(event);
});

const deleteEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (!ensureOwner(event, req.user)) return res.status(403).json({ message: 'Forbidden' });

  await Registration.deleteMany({ event: event._id });
  await event.deleteOne();
  res.json({ message: 'Event deleted' });
});

const publishEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (!ensureOwner(event, req.user)) return res.status(403).json({ message: 'Forbidden' });

  event.status = event.status === 'published' ? 'draft' : 'published';
  await event.save();
  res.json(event);
});

module.exports = {
  listEvents,
  listMyEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  publishEvent,
  ensureOwner,
};
