const jwt = require('jsonwebtoken');
const { get } = require('../db');
const { JWT_SECRET } = require('../config');
const { createError } = require('../utils/errors');

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length)
    : null;

  if (!token) {
    return next(
      createError(
        401,
        'UNAUTHORIZED',
        'Authentication token is required',
        { field: 'authorization' }
      )
    );
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await get(
      `
        SELECT id, email, name, role, department
        FROM users
        WHERE id = ?
      `,
      [payload.sub]
    );

    if (!user) {
      return next(
        createError(401, 'UNAUTHORIZED', 'User not found for token')
      );
    }

    req.user = user;
    req.tokenPayload = payload;
    return next();
  } catch (err) {
    return next(
      createError(401, 'UNAUTHORIZED', 'Invalid or expired token')
    );
  }
}

function requireContributor(req, res, next) {
  if (!req.user || req.user.role !== 'CONTRIBUTOR') {
    return next(
      createError(
        403,
        'FORBIDDEN',
        'Contributor access required'
      )
    );
  }

  return next();
}

module.exports = {
  authenticate,
  requireContributor
};
