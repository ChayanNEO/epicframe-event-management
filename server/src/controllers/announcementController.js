const Event = require('../models/Event');
const Announcement = require('../models/Announcement');
const Registration = require('../models/Registration');
const asyncHandler = require('../utils/asyncHandler');
const notify = require('../utils/notify');

const listAnnouncements = asyncHandler(async (req, res) => {
  const announcements = await Announcement.find({ event: req.params.id })
    .populate('author', 'name')
    .sort({ createdAt: -1 });
  res.json(announcements);
});

const postAnnouncement = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (String(event.organizer) !== String(req.user._id)) return res.status(403).json({ message: 'Forbidden' });

  const { message } = req.body;
  if (!message) return res.status(400).json({ message: 'message is required' });

  const announcement = await Announcement.create({ event: event._id, author: req.user._id, message });

  const registrations = await Registration.find({ event: event._id, status: 'confirmed' }).populate(
    'attendee',
    'email'
  );
  await Promise.all(
    registrations.map((r) =>
      notify({
        userId: r.attendee._id,
        email: r.attendee.email,
        eventId: event._id,
        type: 'announcement',
        message: `New announcement for "${event.title}": ${message}`,
        emailSubject: `Announcement: ${event.title}`,
      })
    )
  );

  res.status(201).json(announcement);
});

module.exports = { listAnnouncements, postAnnouncement };
