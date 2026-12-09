const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['attendee', 'organizer', 'admin'], default: 'attendee' },
    isActive: { type: Boolean, default: true },
    // Profile photo as a small JPEG/PNG/WebP data URL (resized in the browser before upload). '' = none.
    avatar: { type: String, default: '' },
    // Which optional emails the user wants. In-app notifications are always created;
    // ticket confirmations/cancellations are always emailed.
    emailPreferences: {
      scheduleChanges: { type: Boolean, default: true },
      announcements: { type: Boolean, default: true },
      support: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
