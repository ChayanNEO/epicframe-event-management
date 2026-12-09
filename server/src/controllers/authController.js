const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const SupportTicket = require('../models/SupportTicket');
const generateToken = require('../utils/generateToken');
const asyncHandler = require('../utils/asyncHandler');

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'name, email and password are required' });
  }
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: role === 'organizer' ? 'organizer' : 'attendee',
  });
  const token = generateToken(user._id);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'email and password are required' });
  }
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  if (!user.passwordHash) {
    return res.status(400).json({ message: 'This account has no password set. Contact an administrator.' });
  }
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  if (!user.isActive) {
    return res.status(403).json({ message: 'This account has been deactivated. Contact an administrator.' });
  }
  const token = generateToken(user._id);
  res.json({ token, user: sanitizeUser(user) });
});

// Numbers shown on the profile page.
const profileStats = asyncHandler(async (req, res) => {
  const uid = req.user._id;
  const openTickets = { status: 'open' };
  if (req.user.role === 'organizer') {
    const events = await Event.find({ organizer: uid }).select('status');
    const ids = events.map((e) => e._id);
    const [registrations, tickets] = await Promise.all([
      Registration.countDocuments({ event: { $in: ids }, status: 'confirmed' }),
      SupportTicket.countDocuments({ organizer: uid, ...openTickets }),
    ]);
    return res.json({
      events: events.length,
      published: events.filter((e) => e.status === 'published').length,
      registrations,
      openTickets: tickets,
    });
  }
  const [registrations, upcoming, tickets] = await Promise.all([
    Registration.countDocuments({ attendee: uid, status: 'confirmed' }),
    Registration.find({ attendee: uid, status: 'confirmed' })
      .populate({ path: 'event', select: 'date', match: { date: { $gte: new Date() } } })
      .then((regs) => regs.filter((r) => r.event).length),
    SupportTicket.countDocuments({ attendee: uid, status: { $ne: 'resolved' } }),
  ]);
  return res.json({ registrations, upcoming, openTickets: tickets });
});

const me = asyncHandler(async (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

module.exports = { register, login, me, profileStats };
