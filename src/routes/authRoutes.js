const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { get } = require('../db');
const { JWT_SECRET, TOKEN_EXPIRES_IN } = require('../config');
const { createError } = require('../utils/errors');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.post('/login', async (req, res, next) => {
  try {
    const { email, password, accessKey } = req.body || {};

    if (!email || !password) {
      throw createError(
        400,
        'VALIDATION_ERROR',
        'Email and password are required',
        { field: 'email' }
      );
    }

    const user = await get('SELECT * FROM users WHERE email = ?', [email]);

    if (!user) {
      throw createError(401, 'AUTH_ERROR', 'Invalid credentials');
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatches) {
      throw createError(401, 'AUTH_ERROR', 'Invalid credentials');
    }

    if (
      user.role === 'CONTRIBUTOR' &&
      typeof accessKey === 'string' &&
      accessKey.length > 0 &&
      accessKey !== user.access_key
    ) {
      throw createError(
        401,
        'AUTH_ERROR',
        'Invalid contributor access key',
        { field: 'accessKey' }
      );
    }

    const token = jwt.sign(
      {
        sub: user.id,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: TOKEN_EXPIRES_IN }
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  res.status(204).send();
});

router.get('/me', authenticate, (req, res) => {
  res.json({
    id: req.user.id,
    email: req.user.email,
    name: req.user.name,
    role: req.user.role,
    department: req.user.department
  });
});

module.exports = router;
