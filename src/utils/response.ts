import type { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
}

export function sendSuccess<T>(
  res: Response,
  data: T | null = null,
  message = 'OK',
  statusCode = 200,
  meta?: PaginationMeta,
): Response {
  const body: Record<string, unknown> = {
    success: true,
    message,
    data,
  };
  if (meta) {
    body.meta = meta;
  }
  return res.status(statusCode).json(body);
}
