const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendEmail } = require('../config/mailer');

// Notification types whose email the user can switch off in Settings.
const PREFERENCE_FOR_TYPE = {
  schedule_change: 'scheduleChanges',
  announcement: 'announcements',
  support_ticket: 'support',
  chat_reply: 'support',
};

async function wantsEmail(userId, type) {
  const pref = PREFERENCE_FOR_TYPE[type];
  if (!pref || !userId) return true;
  const user = await User.findById(userId).select('emailPreferences').lean();
  return user?.emailPreferences?.[pref] !== false;
}

// Creates an in-app notification and (best-effort) sends an email alongside it.
async function notify({ userId, email, eventId, type, message, emailSubject }) {
  await Notification.create({ user: userId, event: eventId, type, message });
  if (email && (await wantsEmail(userId, type))) {
    await sendEmail({ to: email, subject: emailSubject || message, html: `<p>${message}</p>` });
  }
}

module.exports = notify;
