const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Sponsor = require('../models/Sponsor');
const Exhibitor = require('../models/Exhibitor');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/analytics/:eventId - organizer-only aggregated stats for one event.
const eventAnalytics = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.eventId);
  if (!event) return res.status(404).json({ message: 'Event not found' });
  if (String(event.organizer) !== String(req.user._id)) return res.status(403).json({ message: 'Forbidden' });

  const registrations = await Registration.find({ event: event._id, status: 'confirmed' });

  const totalRegistrations = registrations.reduce((sum, r) => sum + r.quantity, 0);
  const totalRevenue = registrations.reduce((sum, r) => sum + r.totalPrice, 0);

  const byTicketType = {};
  for (const r of registrations) {
    byTicketType[r.ticketType] = byTicketType[r.ticketType] || { quantity: 0, revenue: 0 };
    byTicketType[r.ticketType].quantity += r.quantity;
    byTicketType[r.ticketType].revenue += r.totalPrice;
  }

  const byDay = {};
  for (const r of registrations) {
    const day = r.createdAt.toISOString().slice(0, 10);
    byDay[day] = (byDay[day] || 0) + r.quantity;
  }
  const registrationsOverTime = Object.entries(byDay)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, count]) => ({ date, count }));

  const [sponsorCount, exhibitorCount] = await Promise.all([
    Sponsor.countDocuments({ event: event._id, status: 'approved' }),
    Exhibitor.countDocuments({ event: event._id, status: 'approved' }),
  ]);

  res.json({
    totalRegistrations,
    totalRevenue,
    byTicketType,
    registrationsOverTime,
    sponsorCount,
    exhibitorCount,
    capacity: event.ticketTypes.reduce((sum, t) => sum + t.quantity, 0),
  });
});

module.exports = { eventAnalytics };
