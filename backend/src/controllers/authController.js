const prisma = require('../lib/prisma');
const { hashPassword, verifyPassword, needsRehash } = require('../utils/password');
const { signAuthToken, verifyAuthToken } = require('../utils/jwt');
const { normalizeStudentCode } = require('../utils/codes');
const refreshTokenService = require('../services/refreshTokenService');
const { writeAuditLog } = require('../services/auditLogService');
const { logger } = require('../lib/logger');

/**
 * @param {import('@prisma/client').User & { role: { name: string } }} user
 * @param {import('express').Response} res
 * @param {{ student?: import('@prisma/client').Student | null, teacher?: import('@prisma/client').Teacher | null, parent?: import('@prisma/client').Parent | null, updateLastLogin?: boolean }} [opts]
 */
async function issueAuthSession(user, res, opts = {}) {
  const updateLastLogin = opts.updateLastLogin !== false;
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { mustChangePassword: true, isActive: true, accountStatus: true },
  });
  if (dbUser?.isActive === false || dbUser?.accountStatus === 'BANNED') {
    return res.status(403).json({ error: 'Tài khoản đã bị khóa. Liên hệ quản trị.' });
  }
  if (dbUser?.accountStatus === 'DELETED') {
    return res.status(403).json({ error: 'Tài khoản đã bị xóa.' });
  }

  let teacher = opts.teacher;
  let student = opts.student;
  let parent = opts.parent;
  if (!teacher && !student && parent === undefined) {
    [teacher, student, parent] = await Promise.all([
      prisma.teacher.findUnique({ where: { userId: user.id } }),
      prisma.student.findUnique({ where: { userId: user.id } }),
      prisma.parent.findUnique({ where: { userId: user.id } }),
    ]);
  } else if (parent === undefined) {
    parent = await prisma.parent.findUnique({ where: { userId: user.id } });
  }

  const name =
    teacher?.name || student?.name || parent?.fullName || (user.email ? user.email.split('@')[0] : 'Người dùng');

  if (updateLastLogin) {
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
  }

  const roleName = user.role?.name || user.role;
  const mustChangePassword = dbUser?.mustChangePassword === true;
  const jwtExtra =
    student
      ? { studentCode: student.studentCode, mustChangePassword, accountStatus: dbUser?.accountStatus || 'ACTIVE' }
      : { mustChangePassword, accountStatus: dbUser?.accountStatus || 'ACTIVE' };

  const accessToken = signAuthToken({ id: user.id, email: user.email, role: roleName }, jwtExtra);

  let refreshToken = null;
  try {
    const row = await refreshTokenService.createRefreshToken(user.id);
    refreshToken = row.raw;
  } catch (e) {
    logger.warn('refresh_token_create_failed', {
      userId: user.id,
      message: String(e?.message || e),
    });
    /* Vẫn trả access token để đăng nhập được khi DB chưa migrate bảng RefreshToken */
  }

  res.json({
    ok: true,
    userId: user.id,
    email: user.email,
    role: roleName,
    name,
    studentCode: student?.studentCode ?? null,
    mustChangePassword,
    token: accessToken,
    accessToken,
    ...(refreshToken ? { refreshToken } : {}),
  });
}

/**
 * @param {import('@prisma/client').User & { role: { name: string } }} user
 * @param {import('express').Response} res
 * @param {{ student?: import('@prisma/client').Student & { user?: unknown }, teacher?: import('@prisma/client').Teacher }} [opts]
 */
async function finalizeLogin(user, res, opts = {}) {
  return issueAuthSession(user, res, {
    student: opts.student,
    teacher: opts.teacher,
    parent: opts.parent,
    updateLastLogin: true,
  });
}

/**
 * Đăng nhập:
 * - Học sinh: email trường hoặc mã trên QR điểm danh + mật khẩu.
 * - Admin / Giáo viên: email + password (học sinh không dùng tab nhân sự để đăng nhập email HS).
 */
async function login(req, res) {
  try {
    const { email, password, studentCode, teacherCode, identifier } = req.body || {};
    if (!password) {
      return res.status(400).json({ error: 'Mật khẩu bắt buộc' });
    }

    const studentLoginRaw = String(studentCode ?? '').trim();
    if (studentLoginRaw) {
      let student;
      let user;
      if (studentLoginRaw.includes('@')) {
        user = await prisma.user.findUnique({
          where: { email: studentLoginRaw.toLowerCase() },
          include: { role: true, student: true },
        });
        if (!user || user.role.name !== 'STUDENT' || !user.student) {
          return res.status(401).json({ error: 'Email trường hoặc mật khẩu không đúng' });
        }
        student = user.student;
      } else {
        const code = normalizeStudentCode(studentLoginRaw);
        student = await prisma.student.findUnique({
          where: { studentCode: code },
          include: { user: { include: { role: true } } },
        });
        if (!student) {
          return res.status(401).json({ error: 'Mã điểm danh hoặc mật khẩu không đúng' });
        }
        user = student.user;
        if (user.role.name !== 'STUDENT') {
          return res.status(403).json({ error: 'Tài khoản không hợp lệ' });
        }
      }
      const ok = await verifyPassword(password, user.password);
      if (!ok) {
        return res.status(401).json({
          error: studentLoginRaw.includes('@')
            ? 'Email trường hoặc mật khẩu không đúng'
            : 'Mã điểm danh hoặc mật khẩu không đúng',
        });
      }
      if (needsRehash(user.password)) {
        const newHash = await hashPassword(password);
        await prisma.user.update({ where: { id: user.id }, data: { password: newHash } });
        user.password = newHash;
      }
      return finalizeLogin(user, res, { student });
    }

    const staffIdentifierRaw =
      identifier != null && String(identifier).trim() !== ''
        ? String(identifier).trim()
        : teacherCode != null && String(teacherCode).trim() !== ''
          ? String(teacherCode).trim()
          : email != null
            ? String(email).trim()
            : '';
    if (!staffIdentifierRaw) {
      return res
        .status(400)
        .json({ error: 'Nhập email hoặc mã giáo viên (quản trị, GV, phụ huynh), hoặc email/mã điểm danh học sinh + mật khẩu' });
    }

    const maybeEmail = staffIdentifierRaw.includes('@');
    const user = maybeEmail
      ? await prisma.user.findUnique({
          where: { email: staffIdentifierRaw.toLowerCase() },
          include: { role: true },
        })
      : null;
    let teacher = null;
    if (!user) {
      teacher = await prisma.teacher.findFirst({
        where: { teacherCode: { equals: staffIdentifierRaw, mode: 'insensitive' } },
        include: { user: { include: { role: true } } },
      });
    }
    const loginUser = user || teacher?.user || null;
    if (!loginUser) {
      return res.status(401).json({ error: 'Email/mã giáo viên hoặc mật khẩu không đúng' });
    }
    if (loginUser.role.name === 'STUDENT') {
      return res.status(403).json({
        error: 'Học sinh đăng nhập ở tab Học sinh — dùng email trường hoặc mã trên QR điểm danh.',
        code: 'STUDENT_USE_STUDENT_CODE',
      });
    }

    const ok = await verifyPassword(password, loginUser.password);
    if (!ok) {
      return res.status(401).json({ error: 'Email/mã giáo viên hoặc mật khẩu không đúng' });
    }
    if (needsRehash(loginUser.password)) {
      const newHash = await hashPassword(password);
      await prisma.user.update({ where: { id: loginUser.id }, data: { password: newHash } });
      loginUser.password = newHash;
    }
    return finalizeLogin(loginUser, res, { teacher: teacher || undefined });
  } catch (e) {
    logger.error('login failed', e);
    res.status(500).json({ error: 'Lỗi đăng nhập' });
  }
}

/**
 * POST /auth/refresh — body { refreshToken }
 */
async function refresh(req, res) {
  try {
    const raw = req.body?.refreshToken;
    if (!raw || typeof raw !== 'string') {
      return res.status(400).json({ error: 'Thiếu refreshToken' });
    }
    const user = await refreshTokenService.consumeRefreshTokenAndLoadUser(raw);
    if (!user) {
      return res.status(401).json({ error: 'Refresh token không hợp lệ hoặc đã hết hạn' });
    }
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { isActive: true, accountStatus: true },
    });
    if (dbUser?.isActive === false || dbUser?.accountStatus === 'BANNED' || dbUser?.accountStatus === 'DELETED') {
      return res.status(403).json({ error: 'Tài khoản không còn hợp lệ' });
    }
    return issueAuthSession(user, res, { updateLastLogin: false });
  } catch (e) {
    logger.error('refresh failed', e);
    res.status(500).json({ error: 'Không làm mới phiên được' });
  }
}

/**
 * POST /auth/logout — body { refreshToken } hoặc Bearer access hợp lệ để thu hồi mọi refresh của user
 */
async function logout(req, res) {
  try {
    const raw = req.body?.refreshToken;
    if (raw && typeof raw === 'string') {
      await refreshTokenService.revokeByRaw(raw.trim());
      return res.json({ ok: true });
    }
    const authHeader = req.headers.authorization;
    if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const t = authHeader.slice(7).trim();
      if (t) {
        try {
          const payload = verifyAuthToken(t);
          const uid = Number(payload.sub);
          if (uid) await refreshTokenService.revokeAllForUser(uid);
          return res.json({ ok: true });
        } catch {
          return res.status(401).json({ error: 'Access token không hợp lệ' });
        }
      }
    }
    return res.status(400).json({ error: 'Gửi refreshToken trong body hoặc Authorization Bearer' });
  } catch (e) {
    logger.error('logout failed', e);
    res.status(500).json({ error: 'Đăng xuất thất bại' });
  }
}

/**
 * GET /auth/me
 */
async function getMe(req, res) {
  try {
    const u = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { role: true, student: true, teacher: true, parent: true },
    });
    if (!u) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản' });
    }
    const name =
      u.teacher?.name || u.student?.name || u.parent?.fullName || (u.email ? u.email.split('@')[0] : 'Người dùng');
    res.json({
      userId: u.id,
      email: u.email,
      role: u.role.name,
      name,
      studentCode: u.student?.studentCode ?? null,
      mustChangePassword: u.mustChangePassword,
      accountStatus: u.accountStatus,
    });
  } catch (e) {
    logger.error('getMe failed', e);
    res.status(500).json({ error: 'Không tải được hồ sơ' });
  }
}

/**
 * Đổi mật khẩu (Bearer). Xóa cờ mustChangePassword sau khi đổi thành công; thu hồi mọi refresh token.
 */
async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ error: 'Mật khẩu mới cần tối thiểu 8 ký tự' });
    }
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản' });
    }
    const ok = await verifyPassword(String(currentPassword), user.password);
    if (!ok) {
      return res.status(401).json({ error: 'Mật khẩu hiện tại không đúng' });
    }
    const hash = await hashPassword(String(newPassword));
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hash, mustChangePassword: false },
    });
    await refreshTokenService.revokeAllForUser(user.id);
    await writeAuditLog({
      userId: user.id,
      action: 'CHANGE_PASSWORD',
      entity: 'User',
      entityId: user.id,
      req,
    });
    res.json({ ok: true });
  } catch (e) {
    logger.error('changePassword failed', e);
    res.status(500).json({ error: 'Không đổi được mật khẩu' });
  }
}

module.exports = { login, changePassword, refresh, logout, getMe };
