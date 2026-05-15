const { logger } = require('../lib/logger');

/** @type {import('express').RequestHandler} */
function requestLogger(req, res, next) {
  const startedAt = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - startedAt;
    logger.info('http_request', {
      requestId: req.id || null,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs,
      userId: req.user?.id ?? null,
      role: req.user?.role ?? null,
    });
  });
  next();
}

module.exports = { requestLogger };
