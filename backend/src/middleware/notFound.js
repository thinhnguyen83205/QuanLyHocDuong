/** @type {import('express').RequestHandler} */
function notFound(req, res) {
  res.status(404).json({
    success: false,
    data: null,
    message: 'Không tìm thấy tài nguyên',
    code: 'NOT_FOUND',
    requestId: req.id || null,
    path: req.originalUrl,
  });
}

module.exports = { notFound };
