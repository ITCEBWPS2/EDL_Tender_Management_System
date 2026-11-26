const rateLimit = require('express-rate-limit');
// Rate limit window (in milliseconds) – reduced to 30 seconds
const AUTH_RATE_LIMIT_WINDOW_MS = 30 * 1000;

const authLimiter = rateLimit({
  windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
  max: 5, // 5 failed attempts per window
  skipSuccessfulRequests: true, // Only count failed login attempts
  keyGenerator: (req) => {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const identifier = (req.body && req.body.email) ? String(req.body.email).trim().toLowerCase() : '';
    return identifier ? `${ip}:${identifier}` : ip;
  },
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  handler: (req, res /*, next, options */) => {
    const resetTime = req.rateLimit?.resetTime;
    let secondsLeft = 30;
    if (resetTime instanceof Date) {
      secondsLeft = Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000));
    }
    return res.status(429).json({
      message: `Too many failed login attempts. Please wait ${secondsLeft} second${secondsLeft === 1 ? '' : 's'} and try again.`
    });
  }
});


const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  message: {
    message: 'Too many password change attempts from this IP, please try again after 15 minutes.'
  }
});

/** 5 forgot-password requests per 15 minutes per IP */
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  message: {
    message: 'Too many password-reset requests. Please wait 15 minutes and try again.'
  }
});

/** 5 update-password failed attempts per 15 minutes per IP and email */
const updatePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const email = (req.body && req.body.email) ? String(req.body.email).trim().toLowerCase() : '';
    return email ? `${ip}:${email}` : ip;
  },
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  message: {
    message: 'Too many failed password update attempts. Please wait 15 minutes and try again.'
  }
});

module.exports = { authLimiter, changePasswordLimiter, forgotPasswordLimiter, updatePasswordLimiter };


