const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Notification = require('../models/Notification');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/admin/stats - platform-wide overview for the admin dashboard.
const getStats = asyncHandler(async (req, res) => {
  const users = await User.find().select('name email role isActive createdAt');

  const totalUsers = users.length;
  const activeUsers = users.filter((u) => u.isActive).length;
  const inactiveUsers = totalUsers - activeUsers;

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const newUsers = users.filter((u) => u.createdAt >= thirtyDaysAgo).length;

  const byRole = users.reduce((acc, u) => {
    acc[u.role] = (acc[u.role] || 0) + 1;
    return acc;
  }, {});

  const byDay = {};
  users.forEach((u) => {
    const day = u.createdAt.toISOString().slice(0, 10);
    byDay[day] = (byDay[day] || 0) + 1;
  });
  const signupsOverTime = Object.entries(byDay)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, count]) => ({ date, count }));

  const recentSignups = [...users]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 6)
    .map((u) => ({ name: u.name, email: u.email, role: u.role, createdAt: u.createdAt }));

  const organizerIds = users.filter((u) => u.role === 'organizer').map((u) => u._id);
  const eventsByOrganizer = await Event.aggregate([
    { $match: { organizer: { $in: organizerIds } } },
    { $group: { _id: '$organizer', count: { $sum: 1 } } },
  ]);
  const organizerMap = new Map(users.map((u) => [String(u._id), u]));
  const topOrganizers = eventsByOrganizer
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((o) => ({ name: organizerMap.get(String(o._id))?.name || 'Unknown', events: o.count }));

  const [totalEvents, totalRegistrations, revenueAgg] = await Promise.all([
    Event.countDocuments(),
    Registration.countDocuments({ status: 'confirmed' }),
    Registration.aggregate([
      { $match: { status: 'confirmed' } },
      { $group: { _id: null, sum: { $sum: '$totalPrice' } } },
    ]),
  ]);

  // Event pipeline across the whole platform: draft vs published, and what's coming up next.
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const [publishedEvents, draftEvents, upcomingEventCount, upcomingEventDocs] = await Promise.all([
    Event.countDocuments({ status: 'published' }),
    Event.countDocuments({ status: 'draft' }),
    Event.countDocuments({ date: { $gte: startOfToday }, status: { $ne: 'cancelled' } }),
    Event.find({ date: { $gte: startOfToday }, status: { $ne: 'cancelled' } })
      .sort({ date: 1 })
      .limit(4)
      .select('title date time venue status ticketTypes organizer')
      .populate('organizer', 'name'),
  ]);
  const upcomingEvents = upcomingEventDocs.map((e) => ({
    _id: e._id,
    title: e.title,
    date: e.date,
    time: e.time,
    venue: e.venue,
    status: e.status,
    organizer: e.organizer?.name || 'Unknown',
    sold: e.ticketTypes.reduce((s, t) => s + t.sold, 0),
    capacity: e.ticketTypes.reduce((s, t) => s + t.quantity, 0),
  }));

  res.json({
    totalUsers,
    publishedEvents,
    draftEvents,
    upcomingEventCount,
    upcomingEvents,
    activeUsers,
    inactiveUsers,
    newUsers,
    byRole,
    signupsOverTime,
    recentSignups,
    topOrganizers,
    totalEvents,
    totalRegistrations,
    totalRevenue: revenueAgg[0]?.sum || 0,
  });
});

// GET /api/admin/users - full user directory for the admin dashboard.
const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find().select('name email role isActive createdAt').sort({ createdAt: -1 });
  res.json(users);
});

// POST /api/admin/users - admin creates a user account directly (any role, incl. admin).
const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'name, email and password are required' });
  }
  if (!['attendee', 'organizer', 'admin'].includes(role)) {
    return res.status(400).json({ message: 'Invalid role' });
  }
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, passwordHash, role });
  res.status(201).json({
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  });
});

// DELETE /api/admin/users/:id - removes a user and cascades their events/registrations/notifications.
const deleteUser = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) {
    return res.status(400).json({ message: "You can't delete your own account" });
  }
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });

  const ownedEvents = await Event.find({ organizer: user._id }).select('_id');
  const eventIds = ownedEvents.map((e) => e._id);

  await Promise.all([
    Registration.deleteMany({ $or: [{ attendee: user._id }, { event: { $in: eventIds } }] }),
    Event.deleteMany({ _id: { $in: eventIds } }),
    Notification.deleteMany({ user: user._id }),
  ]);
  await user.deleteOne();

  res.json({ message: 'User deleted' });
});

// PATCH /api/admin/users/:id/role
const updateUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!['attendee', 'organizer', 'admin'].includes(role)) {
    return res.status(400).json({ message: 'Invalid role' });
  }
  if (String(req.params.id) === String(req.user._id)) {
    return res.status(400).json({ message: "You can't change your own role" });
  }
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  user.role = role;
  await user.save();
  res.json({ id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive });
});

// PATCH /api/admin/users/:id/status
const updateUserStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;
  if (typeof isActive !== 'boolean') {
    return res.status(400).json({ message: 'isActive must be a boolean' });
  }
  if (String(req.params.id) === String(req.user._id)) {
    return res.status(400).json({ message: "You can't deactivate your own account" });
  }
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  user.isActive = isActive;
  await user.save();
  res.json({ id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive });
});

module.exports = { getStats, listUsers, createUser, deleteUser, updateUserRole, updateUserStatus };
