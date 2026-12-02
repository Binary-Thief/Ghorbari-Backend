const { User } = require('../models');
const { verifyAccessToken } = require('../services/token.service');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

exports.authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized('Missing access token', 'NO_TOKEN');

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    throw ApiError.unauthorized(
      err.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token',
      err.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN'
    );
  }

  const user = await User.findByPk(payload.sub);
  if (!user || user.status !== 'active') throw ApiError.unauthorized('Account unavailable', 'UNAUTHORIZED');

  // Tokens made before a password change are no longer accepted
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime() - 1000) {
    throw ApiError.unauthorized('Password changed. Please log in again.', 'INVALID_TOKEN');
  }

  req.user = user;
  next();
});

// authorize('admin') or authorize('owner', 'agent')
exports.authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(ApiError.forbidden('You do not have access to this'));
