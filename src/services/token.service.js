const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { RefreshToken } = require('../models');
const { sha256, randomToken } = require('../utils/crypto');
const ApiError = require('../utils/ApiError');

const ISSUER = 'ghorbari-api';

exports.signAccessToken = (user) =>
  jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    subject: user.id,
    issuer: ISSUER,
    algorithm: 'HS256',
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
  });

exports.verifyAccessToken = (token) =>
  jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: ISSUER, algorithms: ['HS256'] });

async function createRefreshToken(userId, meta = {}) {
  const raw = randomToken();
  const record = await RefreshToken.create({
    userId,
    tokenHash: sha256(raw),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000),
    userAgent: (meta.userAgent || '').slice(0, 255) || null,
    ip: meta.ip || null,
  });
  return { raw, record };
}

exports.issueTokenPair = async (user, meta) => {
  const { raw } = await createRefreshToken(user.id, meta);
  return { accessToken: exports.signAccessToken(user), refreshToken: raw };
};

exports.revokeAllForUser = (userId) =>
  RefreshToken.update({ revokedAt: new Date() }, { where: { userId, revokedAt: null } });

// Refresh token rotation: every refresh gives a NEW token and kills the old one.
// If an old (already used) token shows up again, someone may have stolen it,
// so every session of that user is revoked.
exports.rotateRefreshToken = async (rawToken, meta) => {
  const record = await RefreshToken.findOne({ where: { tokenHash: sha256(rawToken) } });
  if (!record) throw ApiError.unauthorized('Invalid refresh token', 'INVALID_REFRESH_TOKEN');

  if (record.revokedAt) {
    await exports.revokeAllForUser(record.userId);
    throw ApiError.unauthorized('Refresh token was already used. Please log in again.', 'REFRESH_TOKEN_REUSED');
  }
  if (record.expiresAt < new Date()) {
    throw ApiError.unauthorized('Session expired. Please log in again.', 'REFRESH_TOKEN_EXPIRED');
  }

  const { raw, record: next } = await createRefreshToken(record.userId, meta);
  await record.update({ revokedAt: new Date(), replacedById: next.id });
  return { userId: record.userId, refreshToken: raw };
};

exports.revokeRefreshToken = async (rawToken) => {
  await RefreshToken.update(
    { revokedAt: new Date() },
    { where: { tokenHash: sha256(rawToken), revokedAt: null } }
  );
};
