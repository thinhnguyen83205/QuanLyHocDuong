const { AppError } = require('../errors/AppError');

function sendError(res, req, status, message, code = 'INTERNAL_ERROR') {
  return res.status(status).json({
    success: false,
    data: null,
    message,
    code,
    requestId: req.id || null,
    path: req.originalUrl,
  });
}

/**
 * Central error handler — place after all routes.
 * @type {import('express').ErrorRequestHandler}
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return sendError(res, req, err.statusCode, err.message, 'APP_ERROR');
  }

  if (err.code === 'P2002') {
    const target = err.meta?.target;
    const t = Array.isArray(target) ? target.join(',') : String(target || '');
    if (t.includes('Attendance_studentId_date_key') || (t.includes('studentId') && t.includes('date'))) {
      return sendError(res, req, 409, 'Điểm danh đã tồn tại, không thể sửa bản ghi này.', 'UNIQUE_CONSTRAINT');
    }
    if (t.includes('cccd')) {
      return sendError(res, req, 400, 'Số CCCD đã tồn tại', 'UNIQUE_CONSTRAINT');
    }
    if (t.includes('email')) {
      return sendError(res, req, 400, 'Email đã tồn tại', 'UNIQUE_CONSTRAINT');
    }
    if (t.includes('ParentStudent') && t.includes('parentId') && t.includes('studentId')) {
      return sendError(res, req, 400, 'Học sinh đã được liên kết với phụ huynh này', 'UNIQUE_CONSTRAINT');
    }
    if (t.includes('name') && t.includes('year') && String(t).toLowerCase().includes('semester')) {
      return sendError(res, req, 409, 'Học kỳ (HK1/HK2) với năm này đã tồn tại.', 'UNIQUE_CONSTRAINT');
    }
    return sendError(res, req, 400, 'Dữ liệu trùng ràng buộc duy nhất', 'UNIQUE_CONSTRAINT');
  }

  const status = err.statusCode ?? err.status ?? 500;
  const message = err.message || 'Lỗi server';

  if (status >= 500) {
    console.error(
      JSON.stringify({
        level: 'error',
        type: 'unhandled_error',
        requestId: req.id || null,
        message,
        stack: err?.stack || null,
      }),
    );
  }

  const code = status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR';
  return sendError(res, req, status, message, code);
}

module.exports = { errorHandler };
