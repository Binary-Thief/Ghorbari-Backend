// The "View" of this API: one consistent JSON shape for every response.
exports.ok = (res, data = null, message = 'OK', status = 200) =>
  res.status(status).json({ success: true, message, data });

exports.created = (res, data = null, message = 'Created') => exports.ok(res, data, message, 201);
