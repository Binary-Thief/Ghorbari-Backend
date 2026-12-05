import { env } from '../config/env';
import { type IUserDocument, User } from '../models/User.model';
import { ApiError } from '../utils/ApiError';
import { dummyPasswordCheck, hashPassword, verifyPassword } from '../utils/password';
import { normalizePhone } from '../utils/phone';
import { sendPasswordResetEmail, sendVerificationEmail } from './email.service';
import { createOtp, verifyOtp } from './otp.service';
import { sendSmsOtp } from './sms.service';
import {
  issueTokenPair,
  revokeAllUserSessions,
  revokeRefreshToken,
  rotateRefreshToken,
  type SessionMeta,
  signAccessToken,
  type TokenPair,
} from './token.service';

export interface AuthSessionResponse {
  user: Record<string, unknown>;
  token: TokenPair;
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

function buildAuthResponse(user: IUserDocument, tokens: TokenPair): AuthSessionResponse {
  return {
    user: user.toSafeJSON(),
    token: tokens,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
  };
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<{ user: Record<string, unknown>; verificationSent: boolean }> {
  const email = input.email.trim().toLowerCase();
  const normalizedPhone = input.phone ? normalizePhone(input.phone) : undefined;

  if (input.phone && !normalizedPhone) {
    throw new ApiError(400, 'Please enter a valid phone number', 'INVALID_PHONE');
  }

  const existingEmail = await User.findOne({ email });
  if (existingEmail) {
    throw new ApiError(409, 'An account with this email already exists', 'EMAIL_TAKEN');
  }

  if (normalizedPhone) {
    const existingPhone = await User.findOne({ phone: normalizedPhone });
    if (existingPhone) {
      throw new ApiError(409, 'An account with this phone number already exists', 'PHONE_TAKEN');
    }
  }

  const passwordHash = await hashPassword(input.password);
  const user = await User.create({
    fullName: input.fullName.trim(),
    email,
    ...(normalizedPhone ? { phone: normalizedPhone } : {}),
    passwordHash,
    authProvider: 'local',
    isEmailVerified: false,
  });

  const { code, expiresAt } = await createOtp(user._id, 'email_verification', user.email, false);
  await sendVerificationEmail(user.email, user.fullName, code, expiresAt);

  return {
    user: user.toSafeJSON(),
    verificationSent: true,
  };
}

export async function verifyEmail(
  emailInput: string,
  code: string,
  meta: SessionMeta = {},
): Promise<AuthSessionResponse> {
  const email = emailInput.trim().toLowerCase();
  const user = await User.findOne({ email });

  if (!user) {
    throw new ApiError(400, 'Verification code is invalid or expired', 'INVALID_CODE');
  }

  await verifyOtp(user._id, 'email_verification', code);

  user.isEmailVerified = true;
  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await issueTokenPair(user, meta);
  return buildAuthResponse(user, tokens);
}

export async function resendVerificationEmail(emailInput: string): Promise<void> {
  const email = emailInput.trim().toLowerCase();
  const user = await User.findOne({ email });
  if (!user || user.isEmailVerified) {
    return;
  }

  const { code, expiresAt } = await createOtp(user._id, 'email_verification', user.email, true);
  await sendVerificationEmail(user.email, user.fullName, code, expiresAt);
}

export async function loginUser(
  identifierInput: string,
  password: string,
  meta: SessionMeta = {},
): Promise<AuthSessionResponse> {
  const trimmed = identifierInput.trim();
  const isEmail = trimmed.includes('@');
  const normalizedPhone = isEmail ? null : normalizePhone(trimmed);

  const user = isEmail
    ? await User.findOne({ email: trimmed.toLowerCase() })
    : normalizedPhone
      ? await User.findOne({ phone: normalizedPhone })
      : null;

  if (!user || !user.passwordHash) {
    await dummyPasswordCheck(password);
    throw new ApiError(401, 'Invalid email/phone or password', 'INVALID_CREDENTIALS');
  }

  if (user.status !== 'active') {
    throw new ApiError(403, 'Account is suspended', 'ACCOUNT_SUSPENDED');
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    throw new ApiError(
      423,
      'Account temporarily locked due to too many failed attempts. Please try again later.',
      'ACCOUNT_LOCKED',
    );
  }

  const matches = await verifyPassword(password, user.passwordHash);
  if (!matches) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= env.MAX_LOGIN_ATTEMPTS) {
      user.lockedUntil = new Date(Date.now() + env.LOCK_MINUTES * 60 * 1000);
      user.failedLoginAttempts = 0;
    }
    await user.save();
    throw new ApiError(401, 'Invalid email/phone or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isEmailVerified) {
    throw new ApiError(
      403,
      'Please verify your email address before logging in',
      'EMAIL_NOT_VERIFIED',
    );
  }

  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await issueTokenPair(user, meta);
  return buildAuthResponse(user, tokens);
}

interface GoogleTokenInfo {
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  picture?: string;
  aud?: string;
}

export async function googleSignIn(
  idToken: string,
  meta: SessionMeta = {},
): Promise<AuthSessionResponse> {
  const url = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new ApiError(401, 'Invalid Google ID token', 'INVALID_GOOGLE_TOKEN');
  }

  const payload = (await response.json()) as GoogleTokenInfo;
  if (!payload.sub || !payload.email) {
    throw new ApiError(401, 'Incomplete Google account profile', 'INVALID_GOOGLE_TOKEN');
  }

  if (env.GOOGLE_CLIENT_ID && payload.aud !== env.GOOGLE_CLIENT_ID) {
    throw new ApiError(401, 'Google token audience mismatch', 'INVALID_GOOGLE_TOKEN');
  }

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });

  if (!user) {
    user = await User.create({
      fullName: payload.name?.trim() || email.split('@')[0],
      email,
      authProvider: 'google',
      googleId: payload.sub,
      profilePhoto: payload.picture || '',
      isEmailVerified: true,
      lastLoginAt: new Date(),
    });
  } else {
    if (user.status !== 'active') {
      throw new ApiError(403, 'Account is suspended', 'ACCOUNT_SUSPENDED');
    }
    if (!user.googleId) {
      user.googleId = payload.sub;
    }
    if (!user.profilePhoto && payload.picture) {
      user.profilePhoto = payload.picture;
    }
    user.isEmailVerified = true;
    user.lastLoginAt = new Date();
    await user.save();
  }

  const tokens = await issueTokenPair(user, meta);
  return buildAuthResponse(user, tokens);
}

export async function refreshSession(
  rawRefreshToken: string,
  meta: SessionMeta = {},
): Promise<AuthSessionResponse> {
  const { userId, tokens } = await rotateRefreshToken(rawRefreshToken, meta);
  const user = await User.findById(userId);
  if (!user || user.status !== 'active') {
    throw new ApiError(401, 'User session is no longer valid', 'UNAUTHORIZED');
  }

  tokens.accessToken = signAccessToken(user);
  return buildAuthResponse(user, tokens);
}

export async function logoutSession(rawRefreshToken: string): Promise<void> {
  await revokeRefreshToken(rawRefreshToken);
}

export async function forgotPassword(emailInput: string): Promise<void> {
  const email = emailInput.trim().toLowerCase();
  const user = await User.findOne({ email });
  if (!user) return;

  const { code, expiresAt } = await createOtp(user._id, 'password_reset', user.email, true);
  await sendPasswordResetEmail(user.email, user.fullName, code, expiresAt);
}

export async function resetPassword(
  emailInput: string,
  code: string,
  newPassword: string,
): Promise<void> {
  const email = emailInput.trim().toLowerCase();
  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(400, 'Reset code is invalid or expired', 'INVALID_CODE');
  }

  await verifyOtp(user._id, 'password_reset', code);

  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  await user.save();

  await revokeAllUserSessions(user._id);
}

export async function sendPhoneVerificationOtp(user: IUserDocument): Promise<void> {
  if (!user.phone) {
    throw new ApiError(400, 'Please add a phone number to your profile first', 'PHONE_MISSING');
  }
  if (user.isPhoneVerified) {
    throw new ApiError(400, 'Phone number is already verified', 'PHONE_ALREADY_VERIFIED');
  }

  const { code } = await createOtp(user._id, 'phone_verification', user.phone, true);
  await sendSmsOtp(user.phone, code);
}

export async function verifyPhoneOtp(user: IUserDocument, code: string): Promise<Record<string, unknown>> {
  if (!user.phone) {
    throw new ApiError(400, 'No phone number associated with this account', 'PHONE_MISSING');
  }

  await verifyOtp(user._id, 'phone_verification', code);
  user.isPhoneVerified = true;
  await user.save();

  return user.toSafeJSON();
}
