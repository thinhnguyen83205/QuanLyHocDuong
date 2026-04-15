const { AppError } = require('../errors/AppError');

/**
 * Central error handler — place after all routes.
 * @type {import('express').ErrorRequestHandler}
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err.code === 'P2002') {
    const target = err.meta?.target;
    const t = Array.isArray(target) ? target.join(',') : String(target || '');
    if (t.includes('cccd')) {
      return res.status(400).json({ error: 'Số CCCD đã tồn tại' });
    }
    if (t.includes('email')) {
      return res.status(400).json({ error: 'Email đã tồn tại' });
    }
    return res.status(400).json({ error: 'Dữ liệu trùng ràng buộc duy nhất' });
  }

  const status = err.statusCode ?? err.status ?? 500;
  const message = err.message || 'Lỗi server';

  if (status >= 500) {
    console.error(err);
  }

  return res.status(status).json({ error: message });
}

module.exports = { errorHandler };
