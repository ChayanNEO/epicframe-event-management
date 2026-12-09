const mongoose = require('mongoose');

const ticketTypeSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 0 },
  sold: { type: Number, default: 0 },
});

const agendaItemSchema = new mongoose.Schema({
  sessionTitle: { type: String, required: true },
  speaker: { type: String },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
});

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      enum: ['birthday', 'anniversary', 'virtual', 'hybrid', 'wedding', 'concert', 'other'],
      default: 'other',
    },
    otherCategoryDetail: { type: String, default: '' },
    date: { type: Date, required: true },
    time: { type: String, required: true },
    venue: { type: String, required: true },
    bannerImage: { type: String, default: '' },
    status: {
      type: String,
      enum: ['draft', 'published', 'completed', 'cancelled'],
      default: 'draft',
    },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ticketTypes: { type: [ticketTypeSchema], default: [] },
    agenda: { type: [agendaItemSchema], default: [] },
  },
  { timestamps: true }
);

eventSchema.index({ title: 'text', description: 'text', venue: 'text' });

module.exports = mongoose.model('Event', eventSchema);
