const { verifyAuthToken } = require('../utils/jwt');

/**
 * Bắt buộc header `Authorization: Bearer <JWT>`.
 * Gắn req.user = { id, email, role }.
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Yêu cầu đăng nhập (Bearer token)' });
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Thiếu token' });
  }
  try {
    const payload = verifyAuthToken(token);
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      mustChangePassword: payload.mustChangePassword === true,
    };

    if (req.user.role === 'STUDENT' && req.user.mustChangePassword) {
      const url = (req.originalUrl || '').split('?')[0];
      const allowed =
        (req.method === 'POST' && url.endsWith('/auth/change-password')) ||
        (req.method === 'GET' && url.endsWith('/students/me')) ||
        (req.method === 'GET' && url.endsWith('/auth/me'));
      if (!allowed) {
        return res.status(403).json({
          error: 'Vui lòng đổi mật khẩu trước khi tiếp tục.',
          code: 'MUST_CHANGE_PASSWORD',
        });
      }
    }

    return next();
  } catch {
    return res.status(401).json({ error: 'Phiên đăng nhập hết hạn hoặc không hợp lệ' });
  }
}

/**
 * @param {...string} roles
 */
function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Chưa đăng nhập' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Bạn không có quyền thực hiện thao tác này.',
        code: 'FORBIDDEN_ROLE',
      });
    }
    return next();
  };
}

/** Chỉ TEACHER — dùng cho POST điểm danh (ADMIN xem được, không ghi được). */
function requireTeacher(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Chưa đăng nhập' });
  }
  if (req.user.role !== 'TEACHER') {
    return res.status(403).json({
      error: 'Chỉ giáo viên mới được điểm danh. Tài khoản quản trị chỉ được xem.',
      code: 'ATTENDANCE_TEACHER_ONLY',
    });
  }
  return next();
}

module.exports = { requireAuth, requireRoles, requireTeacher };
