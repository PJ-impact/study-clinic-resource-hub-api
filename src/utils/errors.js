function createError(statusCode, code, message, details) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  err.details = details || null;
  return err;
}

function sendError(res, err) {
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message =
    statusCode === 500 ? 'Internal server error' : err.message || 'Error';

  res.status(statusCode).json({
    error: {
      code,
      message,
      details: err.details || null
    }
  });
}

module.exports = {
  createError,
  sendError
};

