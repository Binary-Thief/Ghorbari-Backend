process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'sqlite::memory:';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-test-access-secret-123';
process.env.OTP_HMAC_SECRET = 'test-otp-secret-test-otp-secret-12345';
process.env.BCRYPT_ROUNDS = '4';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '0';
