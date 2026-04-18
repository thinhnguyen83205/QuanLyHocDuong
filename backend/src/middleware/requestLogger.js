/** @type {import('express').RequestHandler} */
function requestLogger(req, res, next) {
  const startedAt = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - startedAt;
    const userId = req.user?.id ?? null;
    const role = req.user?.role ?? null;
    const line = JSON.stringify({
      level: 'info',
      type: 'http_request',
      requestId: req.id || null,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs,
      userId,
      role,
    });
    console.log(line);
  });
  next();
}

module.exports = { requestLogger };
