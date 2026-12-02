const { Op } = require('sequelize');
const env = require('../config/env');
const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const { hashPassword, comparePassword, fakeCompare } = require('../utils/password');
const { normalizeBdPhone } = require('../utils/phone');
const otp = require('./otp.service');
const tokens = require('./token.service');
const email = require('./email.service');
const sms = require('./sms.service');

const isCooldown = (e) => e instanceof ApiError && e.code === 'OTP_COOLDOWN';

async function findByIdentifier(identifier) {
  const id = identifier.trim();
  if (id.includes('@')) return User.findOne({ where: { email: id.toLowerCase() } });
  const phone = normalizeBdPhone(id);
  return phone ? User.findOne({ where: { phone } }) : null;
}

// ---------- Register ----------
exports.register = async ({ fullName, email: mail, phone, password, role }) => {
  const existing = await User.findOne({ where: { [Op.or]: [{ email: mail }, { phone }] } });
  if (existing) {
    throw existing.email === mail
      ? ApiError.conflict('An account with this email already exists', 'EMAIL_TAKEN')
      : ApiError.conflict('An account with this phone number already exists', 'PHONE_TAKEN');
  }

  let user;
  try {
    user = await User.create({ fullName, email: mail, phone, role, passwordHash: await hashPassword(password) });
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      throw ApiError.conflict('An account with these details already exists', 'ALREADY_EXISTS');
    }
    throw err;
  }

  try {
    const code = await otp.generate(user.id, 'verify_email');
    await email.sendVerificationEmail(user, code);
  } catch (err) {
    // Account exists; the user can press "resend code". Do not fail registration.
    console.error('Could not send verification email:', err.message);
  }
  return user;
};

// ---------- Verify email (then log the user in) ----------
exports.verifyEmail = async ({ email: mail, code }, meta) => {
  const user = await User.findOne({ where: { email: mail } });
  if (!user) throw ApiError.badRequest('Invalid or expired code', 'INVALID_CODE');
  if (user.status !== 'active') throw ApiError.forbidden('Account is suspended', 'ACCOUNT_SUSPENDED');

  await otp.verify(user.id, 'verify_email', code);
  await user.update({ isEmailVerified: true, lastLoginAt: new Date() });
  return { user, tokens: await tokens.issueTokenPair(user, meta) };
};

// Always succeeds from the outside, so nobody can test which emails are registered.
exports.resendVerification = async ({ email: mail }) => {
  const user = await User.findOne({ where: { email: mail } });
  if (!user || user.isEmailVerified || user.status !== 'active') return;
  try {
    await email.sendVerificationEmail(user, await otp.generate(user.id, 'verify_email'));
  } catch (err) {
    if (!isCooldown(err)) console.error('Resend failed:', err.message);
  }
};

// ---------- Login ----------
exports.login = async ({ identifier, password }, meta) => {
  const user = await findByIdentifier(identifier);
  const invalid = () => ApiError.unauthorized('Invalid email/phone or password', 'INVALID_CREDENTIALS');

  if (!user) {
    await fakeCompare(password);
    throw invalid();
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const mins = Math.ceil((user.lockedUntil - new Date()) / 60000);
    throw ApiError.tooMany(`Too many failed attempts. Try again in ${mins} minute(s).`, 'ACCOUNT_LOCKED');
  }

  if (!(await comparePassword(password, user.passwordHash))) {
    const attempts = user.failedLoginAttempts + 1;
    const lock = attempts >= env.MAX_LOGIN_ATTEMPTS;
    await user.update({
      failedLoginAttempts: lock ? 0 : attempts,
      lockedUntil: lock ? new Date(Date.now() + env.LOCK_MINUTES * 60000) : null,
    });
    throw invalid();
  }

  if (user.status !== 'active') throw ApiError.forbidden('Account is suspended', 'ACCOUNT_SUSPENDED');
  if (!user.isEmailVerified) {
    throw ApiError.forbidden('Please verify your email first', 'EMAIL_NOT_VERIFIED');
  }

  await user.update({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() });
  return { user, tokens: await tokens.issueTokenPair(user, meta) };
};

// ---------- Refresh / Logout ----------
exports.refresh = async (rawToken, meta) => {
  const { userId, refreshToken } = await tokens.rotateRefreshToken(rawToken, meta);
  const user = await User.findByPk(userId);
  if (!user || user.status !== 'active') throw ApiError.unauthorized('Account unavailable', 'UNAUTHORIZED');
  return { accessToken: tokens.signAccessToken(user), refreshToken };
};

exports.logout = (rawToken) => tokens.revokeRefreshToken(rawToken);

// ---------- Forgot / Reset password ----------
exports.forgotPassword = async ({ email: mail }) => {
  const user = await User.findOne({ where: { email: mail } });
  if (!user || user.status !== 'active') return; // same response either way
  try {
    await email.sendPasswordResetEmail(user, await otp.generate(user.id, 'reset_password'));
  } catch (err) {
    if (!isCooldown(err)) console.error('Password reset email failed:', err.message);
  }
};

exports.resetPassword = async ({ email: mail, code, newPassword }) => {
  const user = await User.findOne({ where: { email: mail } });
  if (!user) throw ApiError.badRequest('Invalid or expired code', 'INVALID_CODE');

  await otp.verify(user.id, 'reset_password', code);
  await user.update({
    passwordHash: await hashPassword(newPassword),
    passwordChangedAt: new Date(),
    isEmailVerified: true, // they just proved they own the inbox
    failedLoginAttempts: 0,
    lockedUntil: null,
  });
  await tokens.revokeAllForUser(user.id); // log out every device
};

// ---------- Phone verification (logged-in users) ----------
exports.sendPhoneOtp = async (user) => {
  if (user.isPhoneVerified) throw ApiError.badRequest('Phone is already verified', 'ALREADY_VERIFIED');
  await sms.sendOtp(user.phone, await otp.generate(user.id, 'verify_phone'));
};

exports.verifyPhone = async (user, code) => {
  await otp.verify(user.id, 'verify_phone', code);
  await user.update({ isPhoneVerified: true });
  return user;
};
