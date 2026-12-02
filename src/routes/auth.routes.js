const router = require('express').Router();
const c = require('../controllers/auth.controller');
const v = require('../validators/auth.validator');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authenticate');
const { authLimiter, otpLimiter } = require('../middlewares/rateLimiter');

router.post('/register', authLimiter, validate(v.register), c.register);
router.post('/verify-email', authLimiter, validate(v.verifyEmail), c.verifyEmail);
router.post('/resend-verification', otpLimiter, validate(v.emailOnly), c.resendVerification);
router.post('/login', authLimiter, validate(v.login), c.login);
router.post('/refresh', authLimiter, validate(v.refreshToken), c.refresh);
router.post('/logout', validate(v.refreshToken), c.logout);
router.post('/forgot-password', otpLimiter, validate(v.emailOnly), c.forgotPassword);
router.post('/reset-password', authLimiter, validate(v.resetPassword), c.resetPassword);

// Needs a logged-in user
router.get('/me', authenticate, c.me);
router.post('/phone/send-otp', authenticate, otpLimiter, c.sendPhoneOtp);
router.post('/phone/verify', authenticate, authLimiter, validate(v.codeOnly), c.verifyPhone);

module.exports = router;
