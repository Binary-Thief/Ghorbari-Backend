import request from 'supertest';
import app from '../src/app';
import * as emailService from '../src/services/email.service';
import * as smsService from '../src/services/sms.service';
import { clearTestDb, startTestDb, stopTestDb } from './helpers/db';

describe('Auth & User Profile API (no role-based gating)', () => {
  let lastEmailCode = '';
  let lastSmsCode = '';

  beforeAll(async () => {
    await startTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    lastEmailCode = '';
    lastSmsCode = '';

    jest.spyOn(emailService, 'sendVerificationEmail').mockImplementation(async (_to, _name, code) => {
      lastEmailCode = code;
    });
    jest.spyOn(emailService, 'sendPasswordResetEmail').mockImplementation(async (_to, _name, code) => {
      lastEmailCode = code;
    });
    jest.spyOn(smsService, 'sendSmsOtp').mockImplementation(async (_phone, code) => {
      lastSmsCode = code;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('registers, verifies email, logs in with email or phone, and accesses /users/me without roles', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Rafat Hasan',
      email: 'rafat@example.com',
      phone: '01712345678',
      password: 'Password123',
    });

    expect(reg.status).toBe(201);
    expect(reg.body.success).toBe(true);
    expect(reg.body.data.user.role).toBeUndefined();
    expect(reg.body.data.user.passwordHash).toBeUndefined();
    expect(lastEmailCode).toMatch(/^\d{6}$/);

    // Login before verification should fail with EMAIL_NOT_VERIFIED
    const unverifiedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'rafat@example.com',
      password: 'Password123',
    });
    expect(unverifiedLogin.status).toBe(403);
    expect(unverifiedLogin.body.code).toBe('EMAIL_NOT_VERIFIED');

    // Verify email -> receives tokens
    const verify = await request(app).post('/api/v1/auth/verify-email').send({
      email: 'rafat@example.com',
      code: lastEmailCode,
    });
    expect(verify.status).toBe(200);
    expect(verify.body.data.accessToken).toBeTruthy();
    expect(verify.body.data.refreshToken).toBeTruthy();
    expect(verify.body.data.user.isEmailVerified).toBe(true);

    // Login using Bangladeshi local phone format
    const phoneLogin = await request(app).post('/api/v1/auth/login').send({
      identifier: '01712345678',
      password: 'Password123',
    });
    expect(phoneLogin.status).toBe(200);
    const accessToken = phoneLogin.body.data.accessToken as string;

    // Fetch & update profile (including language switch to bn)
    const meRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('rafat@example.com');

    const patchRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ fullName: 'Rafat Updated', language: 'bn' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.user.fullName).toBe('Rafat Updated');
    expect(patchRes.body.data.user.language).toBe('bn');

    // Phone OTP flow
    const sendPhone = await request(app)
      .post('/api/v1/auth/phone/send-otp')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(sendPhone.status).toBe(200);
    expect(lastSmsCode).toMatch(/^\d{6}$/);

    const verifyPhone = await request(app)
      .post('/api/v1/auth/phone/verify')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ code: lastSmsCode });
    expect(verifyPhone.status).toBe(200);
    expect(verifyPhone.body.data.user.isPhoneVerified).toBe(true);
  });

  it('rotates refresh tokens and revokes family on reuse', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Token User',
      email: 'token@example.com',
      password: 'Password123',
    });

    const verify = await request(app).post('/api/v1/auth/verify-email').send({
      email: 'token@example.com',
      code: lastEmailCode,
    });
    const firstRefresh = verify.body.data.refreshToken as string;

    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(refreshed.status).toBe(200);
    const secondRefresh = refreshed.body.data.refreshToken as string;
    expect(secondRefresh).not.toBe(firstRefresh);

    // Reusing old token revokes the entire session family
    const reuseAttempt = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: firstRefresh });
    expect(reuseAttempt.status).toBe(401);
    expect(reuseAttempt.body.code).toBe('REFRESH_TOKEN_REUSED');

    const secondAttempt = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: secondRefresh });
    expect(secondAttempt.status).toBe(401);
  });

  it('locks account after repeated wrong passwords and supports password reset', async () => {
    await request(app).post('/api/v1/auth/register').send({
      fullName: 'Lock User',
      email: 'lock@example.com',
      password: 'Password123',
    });
    await request(app).post('/api/v1/auth/verify-email').send({
      email: 'lock@example.com',
      code: lastEmailCode,
    });

    for (let i = 0; i < 3; i += 1) {
      const fail = await request(app).post('/api/v1/auth/login').send({
        email: 'lock@example.com',
        password: 'WrongPassword1',
      });
      expect(fail.status).toBe(401);
    }

    const locked = await request(app).post('/api/v1/auth/login').send({
      email: 'lock@example.com',
      password: 'Password123',
    });
    expect(locked.status).toBe(423);
    expect(locked.body.code).toBe('ACCOUNT_LOCKED');

    // Forgot & reset password unlocks account
    const forgot = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'lock@example.com' });
    expect(forgot.status).toBe(200);

    const reset = await request(app).post('/api/v1/auth/reset-password').send({
      email: 'lock@example.com',
      code: lastEmailCode,
      newPassword: 'NewPassword456',
    });
    expect(reset.status).toBe(200);

    const loginAfterReset = await request(app).post('/api/v1/auth/login').send({
      email: 'lock@example.com',
      password: 'NewPassword456',
    });
    expect(loginAfterReset.status).toBe(200);
  });
});
