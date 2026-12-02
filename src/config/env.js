require('dotenv').config();
const { z } = require('zod');

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DB_SSL: bool.default('false'),
  DB_AUTO_SYNC: bool.default('false'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be 32+ characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().default(30),

  OTP_HMAC_SECRET: z.string().min(32, 'OTP_HMAC_SECRET must be 32+ characters'),
  OTP_TTL_MINUTES: z.coerce.number().default(10),
  OTP_MAX_ATTEMPTS: z.coerce.number().default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().default(60),

  BCRYPT_ROUNDS: z.coerce.number().min(4).default(12),
  MAX_LOGIN_ATTEMPTS: z.coerce.number().default(5),
  LOCK_MINUTES: z.coerce.number().default(15),

  APP_NAME: z.string().default('Ghorbari'),
  MAIL_FROM: z.string().default('Ghorbari <no-reply@ghorbari.local>'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_SECURE: bool.default('false'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
  console.error(`Invalid environment configuration:\n${lines.join('\n')}`);
  process.exit(1);
}

module.exports = parsed.data;
