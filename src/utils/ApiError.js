class ApiError extends Error {
  constructor(status, message, code = 'ERROR', errors = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.isOperational = true;
  }
  static badRequest(msg, code = 'BAD_REQUEST') { return new ApiError(400, msg, code); }
  static unauthorized(msg = 'Unauthorized', code = 'UNAUTHORIZED') { return new ApiError(401, msg, code); }
  static forbidden(msg = 'Forbidden', code = 'FORBIDDEN') { return new ApiError(403, msg, code); }
  static conflict(msg, code = 'CONFLICT') { return new ApiError(409, msg, code); }
  static tooMany(msg, code = 'TOO_MANY_REQUESTS') { return new ApiError(429, msg, code); }
}
module.exports = ApiError;
