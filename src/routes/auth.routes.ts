import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middlewares/authenticate';
import { authLimiter, otpLimiter } from '../middlewares/rateLimiter';
import { validate } from '../middlewares/validate';
import {
  codeOnlySchema,
  emailOnlySchema,
  googleSignInSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '../validators/auth.validator';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/verify-email', authLimiter, validate(verifyEmailSchema), authController.verifyEmail);
router.post(
  '/resend-verification',
  otpLimiter,
  validate(emailOnlySchema),
  authController.resendVerification,
);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/google', authLimiter, validate(googleSignInSchema), authController.googleAuth);
router.post('/refresh', authLimiter, validate(refreshTokenSchema), authController.refresh);
router.post('/logout', validate(refreshTokenSchema), authController.logout);
router.post('/forgot-password', otpLimiter, validate(emailOnlySchema), authController.forgotPassword);
router.post(
  '/reset-password',
  authLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword,
);

// Authenticated routes
router.get('/me', authenticate, authController.me);
router.post('/phone/send-otp', authenticate, otpLimiter, authController.sendPhoneOtp);
router.post('/phone/verify', authenticate, authLimiter, validate(codeOnlySchema), authController.verifyPhone);

export default router;
