const mongoose = require('mongoose');

// One conversation in the website's chat widget.
//   mode "ai"    → the AI assistant answers
//   mode "human" → handed off to the site admins; they reply from the admin Live chats page
const transcriptSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant', 'admin', 'system'], required: true },
    text: { type: String, required: true, maxlength: 8000 },
    // "human" marks messages exchanged while handed off, so the AI can catch up afterwards.
    via: { type: String, enum: ['ai', 'human'], default: 'ai' },
    authorName: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const chatSessionSchema = new mongoose.Schema(
  {
    // sha256 of the random token the visitor's browser holds; the token itself is never stored.
    tokenHash: { type: String, required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    contactEmail: { type: String, default: '', trim: true, lowercase: true },
    mode: { type: String, enum: ['ai', 'human'], default: 'ai' },
    transcript: { type: [transcriptSchema], default: [] },
    // Claude conversation history (full content blocks, passed back unchanged each turn).
    apiMessages: { type: [mongoose.Schema.Types.Mixed], default: [] },
    aiTurns: { type: Number, default: 0 },
    aiSyncedAt: { type: Date },
    escalation: {
      reference: { type: String },
      summary: { type: String, maxlength: 1500 },
      category: { type: String },
      urgency: { type: String, enum: ['low', 'normal', 'high'] },
      source: { type: String, enum: ['ai', 'visitor'] }, // AI tool call or the "Talk to a human" button
      escalatedAt: { type: Date },
      resolvedAt: { type: Date },
      unreadForAdmin: { type: Number, default: 0 },
    },
    lastActivityAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

chatSessionSchema.index({ 'escalation.escalatedAt': -1 });

module.exports = mongoose.model('ChatSession', chatSessionSchema);
