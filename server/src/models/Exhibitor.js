const mongoose = require('mongoose');

const exhibitorSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    name: { type: String, required: true },
    boothNumber: { type: String, default: '' },
    description: { type: String, default: '' },
    contactEmail: { type: String, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Exhibitor', exhibitorSchema);
