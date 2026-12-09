const mongoose = require('mongoose');

const sponsorSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    name: { type: String, required: true },
    logo: { type: String, default: '' },
    tier: { type: String, enum: ['Platinum', 'Gold', 'Silver'], default: 'Silver' },
    contactEmail: { type: String, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Sponsor', sponsorSchema);
