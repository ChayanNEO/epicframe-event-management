const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  createSession,
  getSession,
  sendMessage,
  requestHuman,
  adminListSessions,
  adminGetSession,
  adminReply,
  adminResolve,
} = require('../controllers/chatController');
const { protect, optionalAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Each AI message costs money: keep anonymous traffic bounded.
const newChatLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
const messageLimiter = rateLimit({ windowMs: 60 * 1000, max: 12, standardHeaders: true, legacyHeaders: false });
const pollLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false });

// Admin (registered first so "admin" isn't read as a session id)
router.get('/admin/sessions', protect, requireRole('admin'), adminListSessions);
router.get('/admin/sessions/:id', protect, requireRole('admin'), adminGetSession);
router.post('/admin/sessions/:id/reply', protect, requireRole('admin'), adminReply);
router.post('/admin/sessions/:id/resolve', protect, requireRole('admin'), adminResolve);

// Visitors (logged in or not)
router.post('/sessions', newChatLimiter, optionalAuth, createSession);
router.get('/sessions/:id', pollLimiter, optionalAuth, getSession);
router.post('/sessions/:id/messages', messageLimiter, optionalAuth, sendMessage);
router.post('/sessions/:id/handoff', messageLimiter, optionalAuth, requestHuman);

module.exports = router;
