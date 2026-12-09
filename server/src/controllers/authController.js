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
  avatar: user.avatar || '',
  createdAt: user.createdAt,
  emailPreferences: {
    scheduleChanges: user.emailPreferences?.scheduleChanges !== false,
    announcements: user.emailPreferences?.announcements !== false,
    support: user.emailPreferences?.support !== false,
  },
});

const MIN_PASSWORD_LENGTH = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Loads the signed-in user with their password hash and checks `password` against it.
async function verifyPassword(userId, password) {
  const user = await User.findById(userId);
  if (!user || !password || !user.passwordHash) return { user, ok: false };
  return { user, ok: await bcrypt.compare(password, user.passwordHash) };
}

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

// PATCH /auth/me — name, and email (changing the email needs the current password).
const updateProfile = asyncHandler(async (req, res) => {
  const { name, email, currentPassword } = req.body;
  const user = await User.findById(req.user._id);

  if (name !== undefined) {
    if (!String(name).trim()) return res.status(400).json({ message: 'Name cannot be empty' });
    user.name = String(name).trim();
  }

  if (email !== undefined) {
    const next = String(email).trim().toLowerCase();
    if (next !== user.email) {
      if (!EMAIL_RE.test(next)) return res.status(400).json({ message: 'Enter a valid email address' });
      if (!currentPassword || !(await bcrypt.compare(currentPassword, user.passwordHash || ''))) {
        return res.status(401).json({ message: 'Your current password is needed to change your email' });
      }
      if (await User.exists({ email: next, _id: { $ne: user._id } })) {
        return res.status(409).json({ message: 'An account with this email already exists' });
      }
      user.email = next;
    }
  }

  await user.save();
  res.json({ user: sanitizeUser(user) });
});

// PATCH /auth/me/password
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || String(newPassword).length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters` });
  }
  const { user, ok } = await verifyPassword(req.user._id, currentPassword);
  if (!ok) return res.status(401).json({ message: 'Current password is incorrect' });
  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    return res.status(400).json({ message: 'New password must be different from the current one' });
  }
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
  res.json({ message: 'Password updated' });
});

// PATCH /auth/me/preferences
const updatePreferences = asyncHandler(async (req, res) => {
  const prefs = req.body.emailPreferences || {};
  const user = await User.findById(req.user._id);
  for (const key of ['scheduleChanges', 'announcements', 'support']) {
    if (typeof prefs[key] === 'boolean') user.set(`emailPreferences.${key}`, prefs[key]);
  }
  await user.save();
  res.json({ user: sanitizeUser(user) });
});

// DELETE /auth/me — deactivates the account (an admin can restore it). Needs the password.
const deactivateAccount = asyncHandler(async (req, res) => {
  if (req.user.role === 'admin') {
    return res.status(403).json({ message: 'Admin accounts cannot be deactivated from Settings' });
  }
  const { user, ok } = await verifyPassword(req.user._id, req.body.password);
  if (!ok) return res.status(401).json({ message: 'Password is incorrect' });
  user.isActive = false;
  await user.save();
  res.json({ message: 'Account deactivated' });
});

// Profile photos arrive as data URLs, already resized client-side to a small square.
const AVATAR_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const MAX_AVATAR_LENGTH = 90 * 1024; // characters of data URL (~65 KB image)

// PUT /auth/me/avatar
const updateAvatar = asyncHandler(async (req, res) => {
  const { avatar } = req.body;
  if (typeof avatar !== 'string' || !AVATAR_RE.test(avatar)) {
    return res.status(400).json({ message: 'Upload a JPG, PNG or WebP image' });
  }
  if (avatar.length > MAX_AVATAR_LENGTH) {
    return res.status(413).json({ message: 'That image is too large. Try a smaller photo.' });
  }
  const user = await User.findById(req.user._id);
  user.avatar = avatar;
  await user.save();
  res.json({ user: sanitizeUser(user) });
});

// DELETE /auth/me/avatar
const removeAvatar = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  user.avatar = '';
  await user.save();
  res.json({ user: sanitizeUser(user) });
});

module.exports = {
  register,
  login,
  me,
  profileStats,
  updateProfile,
  changePassword,
  updatePreferences,
  deactivateAccount,
  updateAvatar,
  removeAvatar,
};
