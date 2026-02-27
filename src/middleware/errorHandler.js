const { sendError } = require('../utils/errors');

function notFound(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
      details: { path: req.originalUrl }
    }
  });
}

function errorHandler(err, req, res, next) {
  console.error(err);
  sendError(res, err);
}

module.exports = {
  notFound,
  errorHandler
};
