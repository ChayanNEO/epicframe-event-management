const express = require('express');
const {
  register,
  login,
  me,
  profileStats,
  updateProfile,
  changePassword,
  updatePreferences,
  deactivateAccount,
  updateAvatar,
  removeAvatar,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const router = express.Router();

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 50 });

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.get('/me', protect, me);
router.get('/me/stats', protect, profileStats);
router.patch('/me', protect, updateProfile);
router.patch('/me/password', protect, authLimiter, changePassword);
router.patch('/me/preferences', protect, updatePreferences);
router.delete('/me', protect, authLimiter, deactivateAccount);
router.put('/me/avatar', protect, updateAvatar);
router.delete('/me/avatar', protect, removeAvatar);

module.exports = router;
