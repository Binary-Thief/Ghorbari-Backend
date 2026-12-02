const request = require('supertest');

jest.mock('../src/services/email.service');
jest.mock('../src/services/sms.service');

const app = require('../src/app');
const { sequelize, User, RefreshToken } = require('../src/models');
const email = require('../src/services/email.service');
const sms = require('../src/services/sms.service');

const api = (path) => `/api/v1/auth${path}`;
const lastCode = (fn) => fn.mock.calls.at(-1)[1];

const person = {
  fullName: 'Rahim Uddin',
  email: 'rahim@example.com',
  phone: '01712345678',
  password: 'Secret123',
  role: 'buyer',
};

async function registerAndVerify(data = person) {
  await request(app).post(api('/register')).send(data).expect(201);
  const res = await request(app)
    .post(api('/verify-email'))
    .send({ email: data.email, code: lastCode(email.sendVerificationEmail) })
    .expect(200);
  return res.body.data;
}

beforeAll(() => sequelize.sync({ force: true }));
beforeEach(async () => {
  jest.clearAllMocks();
  await RefreshToken.destroy({ where: {} });
  await User.destroy({ where: {} });
});
afterAll(() => sequelize.close());

describe('registration', () => {
  test('creates a user, hashes the password, sends a code', async () => {
    const res = await request(app).post(api('/register')).send(person).expect(201);
    expect(res.body.data.user.email).toBe('rahim@example.com');
    expect(res.body.data.user.phone).toBe('+8801712345678'); // normalized
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.isEmailVerified).toBe(false);

    const stored = await User.findOne({ where: { email: person.email } });
    expect(stored.passwordHash).not.toBe(person.password);
    expect(stored.passwordHash.startsWith('$2')).toBe(true); // bcrypt
    expect(email.sendVerificationEmail).toHaveBeenCalledTimes(1);
    expect(lastCode(email.sendVerificationEmail)).toMatch(/^\d{6}$/);
  });

  test('rejects duplicate email and phone', async () => {
    await request(app).post(api('/register')).send(person).expect(201);
    const dupEmail = await request(app).post(api('/register')).send({ ...person, phone: '01812345678' }).expect(409);
    expect(dupEmail.body.code).toBe('EMAIL_TAKEN');
    const dupPhone = await request(app).post(api('/register')).send({ ...person, email: 'x@example.com' }).expect(409);
    expect(dupPhone.body.code).toBe('PHONE_TAKEN');
  });

  test('validates input and blocks admin self-registration', async () => {
    const bad = await request(app)
      .post(api('/register'))
      .send({ fullName: 'A', email: 'nope', phone: '123', password: 'short' })
      .expect(422);
    expect(bad.body.errors.map((e) => e.field).sort()).toEqual(['email', 'fullName', 'password', 'phone']);
    await request(app).post(api('/register')).send({ ...person, role: 'admin' }).expect(422);
  });
});

describe('email verification and login', () => {
  test('cannot log in before verifying', async () => {
    await request(app).post(api('/register')).send(person).expect(201);
    const res = await request(app).post(api('/login')).send({ identifier: person.email, password: person.password }).expect(403);
    expect(res.body.code).toBe('EMAIL_NOT_VERIFIED');
  });

  test('wrong code fails, right code verifies and returns tokens', async () => {
    await request(app).post(api('/register')).send(person).expect(201);
    const code = lastCode(email.sendVerificationEmail);
    const wrong = code === '000000' ? '111111' : '000000';
    await request(app).post(api('/verify-email')).send({ email: person.email, code: wrong }).expect(400);
    const res = await request(app).post(api('/verify-email')).send({ email: person.email, code }).expect(200);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
    expect(res.body.data.user.isEmailVerified).toBe(true);
    // a used code cannot be used again
    await request(app).post(api('/verify-email')).send({ email: person.email, code }).expect(400);
  });

  test('code is blocked after too many wrong attempts', async () => {
    await request(app).post(api('/register')).send(person).expect(201);
    const code = lastCode(email.sendVerificationEmail);
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      await request(app).post(api('/verify-email')).send({ email: person.email, code: wrong }).expect(400);
    }
    const res = await request(app).post(api('/verify-email')).send({ email: person.email, code }).expect(429);
    expect(res.body.code).toBe('OTP_ATTEMPTS_EXCEEDED');
  });

  test('resend issues a new code and the old one stops working', async () => {
    await request(app).post(api('/register')).send(person).expect(201);
    const oldCode = lastCode(email.sendVerificationEmail);
    await request(app).post(api('/resend-verification')).send({ email: person.email }).expect(200);
    const newCode = lastCode(email.sendVerificationEmail);
    expect(email.sendVerificationEmail).toHaveBeenCalledTimes(2);
    if (oldCode !== newCode) {
      await request(app).post(api('/verify-email')).send({ email: person.email, code: oldCode }).expect(400);
    }
    await request(app).post(api('/verify-email')).send({ email: person.email, code: newCode }).expect(200);
  });

  test('login works with email or phone, wrong password fails generically', async () => {
    await registerAndVerify();
    await request(app).post(api('/login')).send({ identifier: 'RAHIM@example.com', password: person.password }).expect(200);
    await request(app).post(api('/login')).send({ identifier: '+8801712345678', password: person.password }).expect(200);
    const bad = await request(app).post(api('/login')).send({ identifier: person.email, password: 'Wrong123' }).expect(401);
    const ghost = await request(app).post(api('/login')).send({ identifier: 'ghost@example.com', password: 'Wrong123' }).expect(401);
    expect(bad.body.message).toBe(ghost.body.message);
  });

  test('account locks after repeated wrong passwords', async () => {
    await registerAndVerify();
    for (let i = 0; i < 5; i++) {
      await request(app).post(api('/login')).send({ identifier: person.email, password: 'Wrong123' }).expect(401);
    }
    const res = await request(app).post(api('/login')).send({ identifier: person.email, password: person.password }).expect(429);
    expect(res.body.code).toBe('ACCOUNT_LOCKED');
  });
});

describe('sessions', () => {
  test('/me needs a valid access token', async () => {
    const { accessToken } = await registerAndVerify();
    await request(app).get(api('/me')).expect(401);
    await request(app).get(api('/me')).set('Authorization', 'Bearer garbage').expect(401);
    const res = await request(app).get(api('/me')).set('Authorization', `Bearer ${accessToken}`).expect(200);
    expect(res.body.data.user.email).toBe(person.email);
  });

  test('refresh rotates tokens and detects reuse', async () => {
    const { refreshToken } = await registerAndVerify();
    const first = await request(app).post(api('/refresh')).send({ refreshToken }).expect(200);
    expect(first.body.data.refreshToken).not.toBe(refreshToken);

    // old token used again = possible theft: everything is revoked
    const reuse = await request(app).post(api('/refresh')).send({ refreshToken }).expect(401);
    expect(reuse.body.code).toBe('REFRESH_TOKEN_REUSED');
    await request(app).post(api('/refresh')).send({ refreshToken: first.body.data.refreshToken }).expect(401);
  });

  test('logout revokes the refresh token', async () => {
    const { refreshToken } = await registerAndVerify();
    await request(app).post(api('/logout')).send({ refreshToken }).expect(200);
    await request(app).post(api('/refresh')).send({ refreshToken }).expect(401);
  });
});

describe('forgot and reset password', () => {
  test('full flow: code, new password, old sessions die', async () => {
    const { refreshToken, accessToken } = await registerAndVerify();

    await request(app).post(api('/forgot-password')).send({ email: person.email }).expect(200);
    const code = lastCode(email.sendPasswordResetEmail);

    await request(app).post(api('/reset-password')).send({ email: person.email, code: '999999' === code ? '888888' : '999999', newPassword: 'NewSecret456' }).expect(400);
    await request(app).post(api('/reset-password')).send({ email: person.email, code, newPassword: 'weak' }).expect(422);
    await request(app).post(api('/reset-password')).send({ email: person.email, code, newPassword: 'NewSecret456' }).expect(200);

    await request(app).post(api('/login')).send({ identifier: person.email, password: person.password }).expect(401);
    await request(app).post(api('/login')).send({ identifier: person.email, password: 'NewSecret456' }).expect(200);
    await request(app).post(api('/refresh')).send({ refreshToken }).expect(401); // old session revoked
    expect(accessToken).toBeTruthy();
  });

  test('does not reveal whether an email exists', async () => {
    const known = await request(app).post(api('/register')).send(person);
    const a = await request(app).post(api('/forgot-password')).send({ email: person.email }).expect(200);
    const b = await request(app).post(api('/forgot-password')).send({ email: 'nobody@example.com' }).expect(200);
    expect(a.body).toEqual(b.body);
    expect(known.status).toBe(201);
    expect(email.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
  });
});

describe('phone verification', () => {
  test('logged in user verifies phone with an SMS code', async () => {
    const { accessToken } = await registerAndVerify();
    const auth = { Authorization: `Bearer ${accessToken}` };
    await request(app).post(api('/phone/send-otp')).set(auth).expect(200);
    expect(sms.sendOtp).toHaveBeenCalledWith('+8801712345678', expect.stringMatching(/^\d{6}$/));
    const code = sms.sendOtp.mock.calls.at(-1)[1];
    const res = await request(app).post(api('/phone/verify')).set(auth).send({ code }).expect(200);
    expect(res.body.data.user.isPhoneVerified).toBe(true);
    await request(app).post(api('/phone/send-otp')).set(auth).expect(400); // already verified
  });
});

test('unknown route returns JSON 404', async () => {
  const res = await request(app).get('/api/v1/nope').expect(404);
  expect(res.body.success).toBe(false);
});
