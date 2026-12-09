const Notification = require('../models/Notification');
const { sendEmail } = require('../config/mailer');

// Creates an in-app notification and (best-effort) sends an email alongside it.
async function notify({ userId, email, eventId, type, message, emailSubject }) {
  await Notification.create({ user: userId, event: eventId, type, message });
  if (email) {
    await sendEmail({ to: email, subject: emailSubject || message, html: `<p>${message}</p>` });
  }
}

module.exports = notify;
