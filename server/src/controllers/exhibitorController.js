const Event = require('../models/Event');
const Exhibitor = require('../models/Exhibitor');
const asyncHandler = require('../utils/asyncHandler');
const { sendEmail } = require('../config/mailer');

const listExhibitors = asyncHandler(async (req, res) => {
  const filter = { event: req.params.id };
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  const isOwner = req.user && String(event.organizer) === String(req.user._id);
  if (!isOwner) filter.status = 'approved';
  const exhibitors = await Exhibitor.find(filter);
  res.json(exhibitors);
});

const applyExhibitor = asyncHandler(async (req, res) => {
  const { name, description, contactEmail } = req.body;
  if (!name || !contactEmail) return res.status(400).json({ message: 'name and contactEmail are required' });
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  const exhibitor = await Exhibitor.create({ event: event._id, name, description, contactEmail });
  res.status(201).json(exhibitor);
});

const updateExhibitorStatus = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (String(event.organizer) !== String(req.user._id)) return res.status(403).json({ message: 'Forbidden' });

  const { status, boothNumber } = req.body;
  const exhibitor = await Exhibitor.findOne({ _id: req.params.exhibitorId, event: event._id });
  if (!exhibitor) return res.status(404).json({ message: 'Exhibitor application not found' });
  if (status) {
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'status must be approved or rejected' });
    }
    exhibitor.status = status;
  }
  if (boothNumber !== undefined) exhibitor.boothNumber = boothNumber;
  await exhibitor.save();
  if (status) {
    await sendEmail({
      to: exhibitor.contactEmail,
      subject: `Exhibitor application ${status} - ${event.title}`,
      html: `<p>Your exhibitor application for "${event.title}" has been ${status}.</p>`,
    });
  }
  res.json(exhibitor);
});

module.exports = { listExhibitors, applyExhibitor, updateExhibitorStatus };
