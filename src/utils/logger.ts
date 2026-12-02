import { env } from '../config/env';

type LogLevel = 'info' | 'warn' | 'error' | 'debug';

function formatLog(level: LogLevel, message: string, meta?: Record<string, unknown>): string {
  const timestamp = new Date().toISOString();
  const payload = meta ? ` ${JSON.stringify(meta)}` : '';
  return `[${timestamp}] [${level.toUpperCase()}] ${message}${payload}`;
}

export const logger = {
  info(message: string, meta?: Record<string, unknown>): void {
    if (!env.isTest) {
      console.info(formatLog('info', message, meta));
    }
  },
  warn(message: string, meta?: Record<string, unknown>): void {
    if (!env.isTest) {
      console.warn(formatLog('warn', message, meta));
    }
  },
  error(message: string, meta?: Record<string, unknown>): void {
    if (!env.isTest) {
      console.error(formatLog('error', message, meta));
    }
  },
  debug(message: string, meta?: Record<string, unknown>): void {
    if (env.isDev) {
      console.info(formatLog('debug', message, meta));
    }
  },
};
