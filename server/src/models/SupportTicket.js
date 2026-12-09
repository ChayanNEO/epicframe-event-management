const mongoose = require('mongoose');

// A support conversation an attendee opens with the organizer of an event.
const messageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, enum: ['attendee', 'organizer'], required: true },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

const supportTicketSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    attendee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    category: {
      type: String,
      enum: ['general', 'tickets', 'payment', 'venue', 'technical', 'other'],
      default: 'general',
    },
    // open: waiting on the organizer · answered: waiting on the attendee · resolved: closed
    status: { type: String, enum: ['open', 'answered', 'resolved'], default: 'open' },
    messages: { type: [messageSchema], default: [] },
    lastActivityAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

supportTicketSchema.index({ organizer: 1, lastActivityAt: -1 });
supportTicketSchema.index({ attendee: 1, lastActivityAt: -1 });

module.exports = mongoose.model('SupportTicket', supportTicketSchema);
