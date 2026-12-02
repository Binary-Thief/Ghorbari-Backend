import bcrypt from 'bcryptjs';
import { env } from '../config/env';

// Precomputed dummy hash to mitigate user-enumeration timing attacks on login
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing-equalization', 10);

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, env.BCRYPT_ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function dummyPasswordCheck(plain: string): Promise<void> {
  await bcrypt.compare(plain, DUMMY_HASH);
}
