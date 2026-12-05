import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  USE_IN_MEMORY_DB: z.string().optional().default('false'),
  CORS_ORIGINS: z.string().default(''),
  APP_BASE_URL: z.string().url().default('http://localhost:4000'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  OTP_HMAC_SECRET: z.string().min(32, 'OTP_HMAC_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(90).default(30),

  OTP_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(0).max(600).default(60),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  MAX_LOGIN_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  LOCK_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),

  APP_NAME: z.string().default('Ghorbari'),
  MAIL_FROM: z.string().default('Ghorbari <no-reply@ghorbari.local>'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().optional().default(1025),
  SMTP_SECURE: z.string().optional().default('false'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),

  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),

  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  ENABLE_SWAGGER: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const raw = parsed.data;

if (
  raw.NODE_ENV === 'production' &&
  (raw.JWT_ACCESS_SECRET.includes('change-me') || raw.OTP_HMAC_SECRET.includes('change-me'))
) {
  console.error('Refusing to start in production with placeholder secrets.');
  process.exit(1);
}

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === 'production',
  isTest: raw.NODE_ENV === 'test',
  isDev: raw.NODE_ENV === 'development',
  useInMemoryDb: raw.NODE_ENV === 'development' && raw.USE_IN_MEMORY_DB === 'true',
  enableSwagger: raw.ENABLE_SWAGGER.trim().toLowerCase() !== 'false',
  smtpSecure: raw.SMTP_SECURE === 'true',
  corsOrigins: raw.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  hasCloudinary: Boolean(
    raw.CLOUDINARY_CLOUD_NAME.trim() &&
      raw.CLOUDINARY_API_KEY.trim() &&
      raw.CLOUDINARY_API_SECRET.trim(),
  ),
};
