// Vercel serverless entry: the whole Express API runs as one function.
// vercel.json rewrites /api/* and /uploads/* here; everything else is the React build.
const app = require('../server/src/app');
const connectDB = require('../server/src/config/db');

module.exports = async (req, res) => {
  try {
    await connectDB();
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ message: 'Database unavailable, please try again shortly.' }));
  }
  return app(req, res);
};
