import mongoose from 'mongoose';
import { env } from './env';
import { logger } from '../utils/logger';

let memoryServer: { getUri(): string; stop(): Promise<boolean> } | null = null;
let connectPromise: Promise<typeof mongoose> | null = null;

export async function connectDatabase(uri: string = env.MONGODB_URI): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (connectPromise) {
    await connectPromise;
    return;
  }

  mongoose.set('strictQuery', true);

  let targetUri = uri;

  if (env.useInMemoryDb) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    targetUri = memoryServer.getUri();
    logger.warn(
      'Running with in-memory MongoDB (USE_IN_MEMORY_DB=true). Data resets on restart. Set MONGODB_URI to MongoDB Atlas and USE_IN_MEMORY_DB=false for persistent storage.',
    );
  }

  connectPromise = mongoose.connect(targetUri, {
    autoIndex: !env.isProd,
    serverSelectionTimeoutMS: 10000,
  });

  try {
    await connectPromise;
    logger.info('Connected to MongoDB');
  } finally {
    connectPromise = null;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
