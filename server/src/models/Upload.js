const mongoose = require('mongoose');

// Uploaded images are stored in MongoDB rather than on disk, because serverless hosts
// (Vercel) have a read-only, throwaway filesystem. Served from GET /uploads/:id.
const uploadSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Upload', uploadSchema);
