const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const make = (windowMinutes, limit, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    message: { success: false, message, code: 'RATE_LIMITED' },
  });

exports.globalLimiter = make(15, 300, 'Too many requests. Please slow down.');
exports.authLimiter = make(15, 30, 'Too many attempts. Please try again later.');
// Anything that sends an email or SMS costs money, so it is stricter
exports.otpLimiter = make(60, 10, 'Too many code requests. Please try again later.');
