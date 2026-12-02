import crypto from 'crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type mongoose from 'mongoose';
import { env } from '../config/env';
import { RefreshToken } from '../models/RefreshToken.model';
import type { IUserDocument } from '../models/User.model';
import { ApiError } from '../utils/ApiError';
import { randomToken, sha256 } from '../utils/crypto';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  iat?: number;
  exp?: number;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

export interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

export function signAccessToken(user: IUserDocument): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign({ sub: user.id, email: user.email }, env.JWT_ACCESS_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new ApiError(401, 'Access token expired', 'TOKEN_EXPIRED');
    }
    throw new ApiError(401, 'Invalid access token', 'INVALID_TOKEN');
  }
}

export async function issueTokenPair(
  user: IUserDocument,
  meta: SessionMeta = {},
  familyId?: string,
): Promise<TokenPair> {
  const accessToken = signAccessToken(user);
  const rawRefresh = randomToken(48);
  const tokenHash = sha256(rawRefresh);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    familyId: familyId ?? crypto.randomUUID(),
    userAgent: meta.userAgent ?? '',
    ipAddress: meta.ipAddress ?? '',
    expiresAt,
  });

  return {
    accessToken,
    refreshToken: rawRefresh,
    refreshTokenExpiresAt: expiresAt.toISOString(),
  };
}

export async function rotateRefreshToken(
  rawRefreshToken: string,
  meta: SessionMeta = {},
): Promise<{ userId: mongoose.Types.ObjectId; tokens: TokenPair }> {
  const tokenHash = sha256(rawRefreshToken);
  const existing = await RefreshToken.findOne({ tokenHash });

  if (!existing) {
    throw new ApiError(401, 'Invalid refresh token', 'INVALID_REFRESH_TOKEN');
  }

  // Reuse detection: if a previously rotated/revoked token is presented again, revoke the whole family
  if (existing.revokedAt) {
    await RefreshToken.updateMany(
      { userId: existing.userId, familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    throw new ApiError(
      401,
      'Refresh token reuse detected. Please login again.',
      'REFRESH_TOKEN_REUSED',
    );
  }

  if (existing.expiresAt.getTime() < Date.now()) {
    existing.revokedAt = new Date();
    await existing.save();
    throw new ApiError(401, 'Refresh token expired', 'REFRESH_TOKEN_EXPIRED');
  }

  const rawNext = randomToken(48);
  const nextHash = sha256(rawNext);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);

  existing.revokedAt = new Date();
  existing.replacedByTokenHash = nextHash;
  await existing.save();

  await RefreshToken.create({
    userId: existing.userId,
    tokenHash: nextHash,
    familyId: existing.familyId,
    userAgent: meta.userAgent ?? '',
    ipAddress: meta.ipAddress ?? '',
    expiresAt,
  });

  return {
    userId: existing.userId,
    tokens: {
      accessToken: '',
      refreshToken: rawNext,
      refreshTokenExpiresAt: expiresAt.toISOString(),
    },
  };
}

export async function revokeRefreshToken(rawRefreshToken: string): Promise<void> {
  const tokenHash = sha256(rawRefreshToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

export async function revokeAllUserSessions(userId: mongoose.Types.ObjectId): Promise<void> {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}
