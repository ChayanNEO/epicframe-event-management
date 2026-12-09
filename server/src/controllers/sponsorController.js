const Event = require('../models/Event');
const Sponsor = require('../models/Sponsor');
const asyncHandler = require('../utils/asyncHandler');
const { sendEmail } = require('../config/mailer');

const listSponsors = asyncHandler(async (req, res) => {
  const filter = { event: req.params.id };
  // Public viewers only see approved sponsors; the organizer sees everything.
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  const isOwner = req.user && String(event.organizer) === String(req.user._id);
  if (!isOwner) filter.status = 'approved';
  const sponsors = await Sponsor.find(filter).sort({ tier: 1 });
  res.json(sponsors);
});

const applySponsor = asyncHandler(async (req, res) => {
  const { name, logo, tier, contactEmail } = req.body;
  if (!name || !contactEmail) return res.status(400).json({ message: 'name and contactEmail are required' });
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  const sponsor = await Sponsor.create({ event: event._id, name, logo, tier, contactEmail });
  res.status(201).json(sponsor);
});

const updateSponsorStatus = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (String(event.organizer) !== String(req.user._id)) return res.status(403).json({ message: 'Forbidden' });

  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'status must be approved or rejected' });
  }
  const sponsor = await Sponsor.findOne({ _id: req.params.sponsorId, event: event._id });
  if (!sponsor) return res.status(404).json({ message: 'Sponsor application not found' });
  sponsor.status = status;
  await sponsor.save();
  await sendEmail({
    to: sponsor.contactEmail,
    subject: `Sponsorship application ${status} - ${event.title}`,
    html: `<p>Your sponsorship application for "${event.title}" has been ${status}.</p>`,
  });
  res.json(sponsor);
});

module.exports = { listSponsors, applySponsor, updateSponsorStatus };
