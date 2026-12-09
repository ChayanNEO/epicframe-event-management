const mongoose = require('mongoose');

// Card numbers and CVVs are never stored: only what is needed to show the receipt.
const paymentSchema = new mongoose.Schema(
  {
    method: { type: String, enum: ['card', 'upi', 'netbanking', 'free'], required: true },
    amount: { type: Number, required: true, min: 0 },
    transactionId: { type: String, required: true },
    display: { type: String, default: '' }, // e.g. "Visa •••• 4242", "asha@okicici", "HDFC Bank"
    paidAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

// Set when an attendee cancels a paid ticket: refund = amount paid − cancellation fee.
const refundSchema = new mongoose.Schema(
  {
    paidAmount: { type: Number, required: true, min: 0 },
    feePercent: { type: Number, required: true, min: 0 },
    fee: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    refundId: { type: String, default: '' },
    destination: { type: String, default: '' }, // where the money goes, e.g. "Visa •••• 4242"
    refundedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const registrationSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    attendee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    ticketType: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    totalPrice: { type: Number, required: true, min: 0 },
    // pending: order created, waiting for payment (holds seats for a short while)
    status: { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'pending' },
    payment: { type: paymentSchema, default: undefined },
    refund: { type: refundSchema, default: undefined },
    cancelledAt: { type: Date },
    checkedIn: { type: Boolean, default: false },
    qrCode: { type: String, default: '' },
    // 2 = QR encodes a signed verification URL (older tickets held raw JSON).
    qrVersion: { type: Number, default: 1 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// Short, human-readable code printed on the ticket.
registrationSchema.virtual('ticketCode').get(function ticketCode() {
  const id = String(this._id).toUpperCase();
  return `EF-${id.slice(-8, -4)}-${id.slice(-4)}`;
});

registrationSchema.index({ event: 1, ticketType: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Registration', registrationSchema);
