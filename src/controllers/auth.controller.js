// Controllers are thin: read the request, call a service, send the response.
// Business rules live in services; data rules live in models.
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const auth = require('../services/auth.service');

const meta = (req) => ({ ip: req.ip, userAgent: req.get('user-agent') });

exports.register = asyncHandler(async (req, res) => {
  const user = await auth.register(req.body);
  created(res, { user }, 'Account created. We sent a verification code to your email.');
});

exports.verifyEmail = asyncHandler(async (req, res) => {
  const { user, tokens } = await auth.verifyEmail(req.body, meta(req));
  ok(res, { user, ...tokens }, 'Email verified');
});

exports.resendVerification = asyncHandler(async (req, res) => {
  await auth.resendVerification(req.body);
  ok(res, null, 'If this account needs verification, a new code was sent.');
});

exports.login = asyncHandler(async (req, res) => {
  const { user, tokens } = await auth.login(req.body, meta(req));
  ok(res, { user, ...tokens }, 'Logged in');
});

exports.refresh = asyncHandler(async (req, res) => {
  const tokens = await auth.refresh(req.body.refreshToken, meta(req));
  ok(res, tokens, 'Token refreshed');
});

exports.logout = asyncHandler(async (req, res) => {
  await auth.logout(req.body.refreshToken);
  ok(res, null, 'Logged out');
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  await auth.forgotPassword(req.body);
  ok(res, null, 'If an account exists for this email, a reset code was sent.');
});

exports.resetPassword = asyncHandler(async (req, res) => {
  await auth.resetPassword(req.body);
  ok(res, null, 'Password updated. Please log in with your new password.');
});

exports.me = asyncHandler(async (req, res) => ok(res, { user: req.user }));

exports.sendPhoneOtp = asyncHandler(async (req, res) => {
  await auth.sendPhoneOtp(req.user);
  ok(res, null, 'A code was sent to your phone.');
});

exports.verifyPhone = asyncHandler(async (req, res) => {
  const user = await auth.verifyPhone(req.user, req.body.code);
  ok(res, { user }, 'Phone verified');
});
