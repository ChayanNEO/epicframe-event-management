const multer = require('multer');

function fileFilter(req, file, cb) {
  if (/^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only image uploads are allowed'));
  }
}

// Kept in memory, then saved to MongoDB (see utils/saveUpload). 4 MB stays under
// Vercel's 4.5 MB request body limit.
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: 4 * 1024 * 1024 },
});

module.exports = upload;
