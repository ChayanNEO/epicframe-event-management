const Upload = require('../models/Upload');

// Persists a multer memory-storage file and returns the public path for it.
async function saveUpload(file) {
  if (!file) return null;
  const doc = await Upload.create({ data: file.buffer, contentType: file.mimetype, size: file.size });
  return `/uploads/${doc._id}`;
}

module.exports = saveUpload;
