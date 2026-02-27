const express = require('express');
const cors = require('cors');
const { UPLOAD_DIR } = require('./config');
require('./db');
const authRoutes = require('./routes/authRoutes');
const resourceRoutes = require('./routes/resourceRoutes');
const metaRoutes = require('./routes/metaRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use((req, res, next) => {
    const startedAt = Date.now();
    const timestamp = new Date().toISOString();
    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'] || 'unknown';

    console.log(`[${timestamp}] START ${req.method} ${req.originalUrl} - IP: ${ip} - UA: ${userAgent}`);

    res.on('finish', () => {
      const duration = Date.now() - startedAt;
      const contentLength = res.get('Content-Length') || '0';
      console.log(
        `[${timestamp}] DONE  ${req.method} ${req.originalUrl} -> STATUS: ${res.statusCode} - SIZE: ${contentLength}b - TIME: ${duration}ms`
      );
    });
    next();
  });

  app.use('/uploads', express.static(UPLOAD_DIR));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/resources', resourceRoutes);
  app.use('/api/v1', metaRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp
};
