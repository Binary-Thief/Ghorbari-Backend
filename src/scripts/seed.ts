import { connectDatabase, disconnectDatabase } from '../config/database';
import { seedDemoData } from '../services/seed.service';
import { logger } from '../utils/logger';

async function seed(): Promise<void> {
  await connectDatabase();
  await seedDemoData();
  await disconnectDatabase();
}

seed().catch((err) => {
  logger.error('Seed failed', { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
