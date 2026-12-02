// Lets controllers be async without try/catch. Errors go to errorHandler.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
