const ApiError = require('../utils/ApiError');

// validate(schema) checks req.body (or another part of the request) and replaces it
// with the cleaned data: trimmed, lowercased, phone normalized.
module.exports = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    // One message per field (the first problem), easy to show under each input
    const seen = new Set();
    const errors = [];
    for (const i of result.error.issues) {
      const field = i.path.join('.');
      if (!seen.has(field)) { seen.add(field); errors.push({ field, message: i.message }); }
    }
    return next(new ApiError(422, 'Validation failed', 'VALIDATION_ERROR', errors));
  }
  req[source] = result.data;
  next();
};
