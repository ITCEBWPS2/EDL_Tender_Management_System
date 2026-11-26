const express = require('express');
const router = express.Router();
const {
  login,
  verify,
  changePassword,
  logout,
  forgotPassword,
  validateResetToken,
  resetPassword,
  resetPasswordDirect,
  updatePassword
} = require('../controllers/authController');
const { validateLogin } = require('../validators/authValidator');
const {
  authLimiter,
  changePasswordLimiter,
  forgotPasswordLimiter,
  updatePasswordLimiter
} = require('../middleware/rateLimiter');
const { protect } = require('../middleware/auth');

/* Protected routes */
router.post('/login',           authLimiter,           validateLogin, login);
router.post('/logout',          protect,               logout);
router.get('/verify',           protect,               verify);
router.get('/me',               protect,               verify);
router.post('/change-password', protect, changePasswordLimiter, changePassword);

/* Public – forgot / reset / update password (NO auth, role, or permission middleware) */
router.post('/forgot-password',           forgotPasswordLimiter, forgotPassword);
router.get('/reset-password/validate',    validateResetToken);
router.post('/reset-password',            resetPassword);
router.post('/reset-password-direct',     resetPasswordDirect);
router.post('/update-password',           updatePasswordLimiter, updatePassword);

module.exports = router;

