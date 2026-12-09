// Vercel serverless entry: the whole Express API runs as one function.
// vercel.json rewrites /api/* and /uploads/* here; everything else is the React build.
const app = require('../server/src/app');
const connectDB = require('../server/src/config/db');

// Vercel adds the rewritten path as a ?path= query parameter; drop it so req.query
// only holds what the client actually sent.
function stripRewriteParam(req) {
  const url = new URL(req.url, 'http://localhost');
  if (!url.searchParams.has('path')) return;
  url.searchParams.delete('path');
  req.url = url.pathname + url.search;
}

module.exports = async (req, res) => {
  stripRewriteParam(req);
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
