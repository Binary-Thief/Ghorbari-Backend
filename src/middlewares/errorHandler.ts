import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new ApiError(404, 'Route not found', 'NOT_FOUND'));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded file exceeds the 10 MB size limit'
        : err.code === 'LIMIT_FILE_COUNT'
          ? 'Maximum of 8 images allowed per listing'
          : err.message;
    return res.status(400).json({
      success: false,
      message,
      code: 'UPLOAD_ERROR',
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      success: false,
      message: 'Invalid resource identifier',
      code: 'INVALID_ID',
    });
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    return res.status(409).json({
      success: false,
      message: 'A record with this unique value already exists',
      code: 'DUPLICATE_KEY',
    });
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON payload',
      code: 'INVALID_JSON',
    });
  }

  const errorObj = err instanceof Error ? err : new Error(String(err));
  logger.error('Unhandled server error', {
    message: errorObj.message,
    stack: env.isProd ? undefined : errorObj.stack,
  });

  return res.status(500).json({
    success: false,
    message: env.isProd ? 'Internal server error' : errorObj.message,
    code: 'INTERNAL_ERROR',
  });
}
