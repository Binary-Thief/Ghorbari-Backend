import type { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

function getSessionMeta(req: Request) {
  return {
    userAgent: req.get('user-agent') ?? '',
    ipAddress: req.ip ?? '',
  };
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.registerUser(req.body);
  return sendSuccess(
    res,
    result,
    'Account created. Please check your email for the verification code.',
    201,
  );
});

export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.verifyEmail(req.body.email, req.body.code, getSessionMeta(req));
  return sendSuccess(res, result, 'Email verified successfully');
});

export const resendVerification = asyncHandler(async (req: Request, res: Response) => {
  await authService.resendVerificationEmail(req.body.email);
  return sendSuccess(
    res,
    null,
    'If an unverified account exists for this email, a new code has been sent.',
  );
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.loginUser(
    req.body.identifier,
    req.body.password,
    getSessionMeta(req),
  );
  return sendSuccess(res, result, 'Logged in successfully');
});

export const googleAuth = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.googleSignIn(req.body.idToken, getSessionMeta(req));
  return sendSuccess(res, result, 'Signed in with Google successfully');
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.refreshSession(req.body.refreshToken, getSessionMeta(req));
  return sendSuccess(res, result, 'Session refreshed');
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await authService.logoutSession(req.body.refreshToken);
  return sendSuccess(res, null, 'Logged out successfully');
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.forgotPassword(req.body.email);
  return sendSuccess(
    res,
    null,
    'If an account exists for this email, a password reset code has been sent.',
  );
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.resetPassword(req.body.email, req.body.code, req.body.newPassword);
  return sendSuccess(res, null, 'Password reset successfully. Please login with your new password.');
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  return sendSuccess(res, { user: req.user!.toSafeJSON() }, 'User profile retrieved');
});

export const sendPhoneOtp = asyncHandler(async (req: Request, res: Response) => {
  await authService.sendPhoneVerificationOtp(req.user!);
  return sendSuccess(res, null, 'Verification code sent to your phone');
});

export const verifyPhone = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.verifyPhoneOtp(req.user!, req.body.code);
  return sendSuccess(res, { user }, 'Phone number verified successfully');
});
