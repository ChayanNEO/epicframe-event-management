const path = require('path');

// Local settings: server/.env first, then the project-root .env.local (written by
// `vercel env pull`, e.g. ANTHROPIC_API_KEY). Values already set are never overridden.
require('dotenv').config();
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env.local') });
const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
