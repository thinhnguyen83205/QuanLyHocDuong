/**
 * Chuẩn hóa mọi JSON từ API: { success, data, message, pagination?, code?, requestId?, path? }
 * Gắn router đầu tiên trên /api/v1 (và alias /api).
 */
function envelopeJsonMiddleware(_req, res, next) {
  const origJson = res.json.bind(res);
  res.json = function envelopeWrap(body) {
    const status = res.statusCode || 200;

    if (body === undefined) {
      return origJson({ success: true, data: null, message: null });
    }
    if (body === null || typeof body !== 'object' || Buffer.isBuffer(body)) {
      return origJson(body);
    }

    if ('success' in body && (body.success === true || body.success === false)) {
      const messageFromError =
        body.error != null ? (typeof body.error === 'string' ? body.error : String(body.error)) : null;
      const message =
        body.message != null && body.message !== ''
          ? body.message
          : messageFromError;
      const out = {
        success: body.success,
        data: Object.prototype.hasOwnProperty.call(body, 'data') ? body.data : null,
        message,
      };
      if (body.pagination) out.pagination = body.pagination;
      if (body.success === false && body.code) out.code = body.code;
      if (body.requestId != null) out.requestId = body.requestId;
      if (body.path != null) out.path = body.path;
      return origJson(out);
    }

    const isErrorShape = body.error != null;
    if (isErrorShape && status >= 400) {
      return origJson({
        success: false,
        data: null,
        message: typeof body.error === 'string' ? body.error : String(body.error),
        code: body.code || (status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
      });
    }

    if (isErrorShape && status < 400) {
      return origJson({
        success: false,
        data: null,
        message: typeof body.error === 'string' ? body.error : String(body.error),
        code: body.code || 'REQUEST_ERROR',
      });
    }

    return origJson({
      success: true,
      data: body,
      message: null,
    });
  };
  next();
}

module.exports = { envelopeJsonMiddleware };
