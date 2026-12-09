const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
    type: {
      type: String,
      enum: ['registration_confirmed', 'schedule_change', 'sponsor_status', 'exhibitor_status', 'announcement', 'support_ticket', 'ticket_cancelled', 'chat_escalation', 'chat_reply'],
      required: true,
    },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);
