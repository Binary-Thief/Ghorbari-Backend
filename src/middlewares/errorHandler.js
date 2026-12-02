const env = require('../config/env');
const ApiError = require('../utils/ApiError');

exports.notFound = (req, res, next) => next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));

// eslint-disable-next-line no-unused-vars
exports.errorHandler = (err, req, res, next) => {
  if (err.type === 'entity.parse.failed') err = new ApiError(400, 'Invalid JSON body', 'INVALID_JSON');
  if (err.type === 'entity.too.large') err = new ApiError(413, 'Request body too large', 'PAYLOAD_TOO_LARGE');

  if (err instanceof ApiError) {
    return res.status(err.status).json({
      success: false,
      message: err.message,
      code: err.code,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (env.NODE_ENV !== 'test') console.error(err);
  res.status(500).json({
    success: false,
    message: 'Something went wrong on our side',
    code: 'INTERNAL_ERROR',
    ...(env.NODE_ENV === 'development' ? { debug: err.message } : {}),
  });
};
