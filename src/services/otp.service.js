const { Op } = require('sequelize');
const env = require('../config/env');
const { VerificationCode } = require('../models');
const { hmac, safeEqual, randomCode } = require('../utils/crypto');
const ApiError = require('../utils/ApiError');

const hashCode = (userId, purpose, code) =>
  hmac(env.OTP_HMAC_SECRET, `${userId}:${purpose}:${code}`);

// Creates a new code and returns the plain value (to be sent by email/SMS).
exports.generate = async (userId, purpose) => {
  const latest = await VerificationCode.findOne({
    where: { userId, purpose },
    order: [['createdAt', 'DESC']],
  });
  if (latest && Date.now() - latest.createdAt.getTime() < env.OTP_RESEND_COOLDOWN_SECONDS * 1000) {
    const wait = Math.ceil(
      (env.OTP_RESEND_COOLDOWN_SECONDS * 1000 - (Date.now() - latest.createdAt.getTime())) / 1000
    );
    throw ApiError.tooMany(`Please wait ${wait} seconds before requesting a new code`, 'OTP_COOLDOWN');
  }

  // Only the newest code is valid
  await VerificationCode.update(
    { consumedAt: new Date() },
    { where: { userId, purpose, consumedAt: { [Op.is]: null } } }
  );

  const code = randomCode();
  await VerificationCode.create({
    userId,
    purpose,
    codeHash: hashCode(userId, purpose, code),
    expiresAt: new Date(Date.now() + env.OTP_TTL_MINUTES * 60 * 1000),
  });
  return code;
};

// Throws if the code is wrong, expired, used, or tried too many times.
exports.verify = async (userId, purpose, code) => {
  const record = await VerificationCode.findOne({
    where: { userId, purpose, consumedAt: { [Op.is]: null }, expiresAt: { [Op.gt]: new Date() } },
    order: [['createdAt', 'DESC']],
  });
  const invalid = () => ApiError.badRequest('Invalid or expired code', 'INVALID_CODE');
  if (!record) throw invalid();

  if (record.attempts >= env.OTP_MAX_ATTEMPTS) {
    throw ApiError.tooMany('Too many wrong attempts. Request a new code.', 'OTP_ATTEMPTS_EXCEEDED');
  }

  if (!safeEqual(record.codeHash, hashCode(userId, purpose, code))) {
    await record.increment('attempts');
    throw invalid();
  }
  await record.update({ consumedAt: new Date() });
};
