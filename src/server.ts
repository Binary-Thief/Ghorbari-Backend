import http from 'http';
import app from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env } from './config/env';
import { seedDemoData } from './services/seed.service';
import { logger } from './utils/logger';

let server: http.Server | null = null;

async function start(): Promise<void> {
  await connectDatabase();

  if (env.useInMemoryDb) {
    await seedDemoData();
  }

  server = app.listen(env.PORT, () => {
    logger.info(`${env.APP_NAME} API running on port ${env.PORT} (${env.NODE_ENV})`);
    if (!env.isProd) {
      logger.info(`Swagger docs available at http://localhost:${env.PORT}/api-docs`);
    }
  });
}

async function shutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  if (server) {
    await new Promise<void>((resolve) => {
      server?.close(() => resolve());
    });
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

start().catch((err) => {
  logger.error('Failed to start server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
