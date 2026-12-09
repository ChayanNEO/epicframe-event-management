const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const mongoose = require('mongoose');
const Upload = require('./models/Upload');

const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const sponsorRoutes = require('./routes/sponsorRoutes');
const exhibitorRoutes = require('./routes/exhibitorRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const adminRoutes = require('./routes/adminRoutes');
const supportRoutes = require('./routes/supportRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const chatRoutes = require('./routes/chatRoutes');

const app = express();

// Behind Vercel's (or any) proxy: lets the rate limiter see the real client IP.
app.set('trust proxy', 1);

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: process.env.CLIENT_URL || '*', credentials: true }));
app.use(express.json());
// Legacy files saved to disk during local development.
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
// Images stored in MongoDB (see utils/saveUpload).
app.get('/uploads/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
    const file = await Upload.findById(req.params.id);
    if (!file) return res.status(404).end();
    res.set('Content-Type', file.contentType);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(file.data);
  } catch (err) {
    return next(err);
  }
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/events', sponsorRoutes);
app.use('/api/events', exhibitorRoutes);
app.use('/api/events', announcementRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/tickets', ticketRoutes);
// NEO AI chat assistant: paused until CHAT_ASSISTANT_ENABLED=true (needs ANTHROPIC_API_KEY).
if (process.env.CHAT_ASSISTANT_ENABLED === 'true') app.use('/api/chat', chatRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
