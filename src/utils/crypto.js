const crypto = require('crypto');

exports.sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

exports.hmac = (secret, value) => crypto.createHmac('sha256', secret).update(value).digest('hex');

exports.safeEqual = (a, b) => {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
};

// 6-digit numeric code from a cryptographically secure source
exports.randomCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

exports.randomToken = (bytes = 48) => crypto.randomBytes(bytes).toString('base64url');
