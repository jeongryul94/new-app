function sendSuccess(res, data, statusCode = 200) {
  res.status(statusCode).json({ success: true, data });
}

function sendError(res, code, message, statusCode = 400) {
  res.status(statusCode).json({
    success: false,
    error: { code, message },
  });
}

function notImplemented(res) {
  sendError(res, 'NOT_IMPLEMENTED', 'This endpoint is not implemented yet.', 501);
}

module.exports = { sendSuccess, sendError, notImplemented };
