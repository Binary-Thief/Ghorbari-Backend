import type { NextFunction, Request, Response } from 'express';
import { User } from '../models/User.model';
import { verifyAccessToken } from '../services/token.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

async function resolveUserFromHeader(authHeader?: string) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const payload = verifyAccessToken(token);
  const user = await User.findById(payload.sub);
  if (!user) {
    throw new ApiError(401, 'User account not found', 'INVALID_TOKEN');
  }

  if (user.status !== 'active') {
    throw new ApiError(403, 'Account is suspended', 'ACCOUNT_SUSPENDED');
  }

  if (user.passwordChangedAt && payload.iat) {
    const changedAtSec = Math.floor(user.passwordChangedAt.getTime() / 1000);
    if (payload.iat < changedAtSec) {
      throw new ApiError(
        401,
        'Password was changed recently. Please login again.',
        'TOKEN_REVOKED',
      );
    }
  }

  return user;
}

export const authenticate = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const user = await resolveUserFromHeader(authHeader);
    if (!user) {
      throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    req.user = user;
    next();
  },
);

export const optionalAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const user = await resolveUserFromHeader(req.headers.authorization);
      if (user) {
        req.user = user;
      }
    } catch {
      // Public endpoints ignore invalid/expired optional tokens
    }
    next();
  },
);
