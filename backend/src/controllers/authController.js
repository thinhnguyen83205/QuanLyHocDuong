const prisma = require('../lib/prisma');
const { hashPassword, verifyPassword, needsRehash } = require('../utils/password');
const { signAuthToken } = require('../utils/jwt');
const { normalizeStudentCode } = require('../utils/codes');

/**
 * @param {import('@prisma/client').User & { role: { name: string } }} user
 * @param {import('express').Response} res
 * @param {{ student?: import('@prisma/client').Student & { user?: unknown }, teacher?: import('@prisma/client').Teacher }} [opts]
 */
async function finalizeLogin(user, res, opts = {}) {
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
  if (!teacher && !student) {
    [teacher, student] = await Promise.all([
      prisma.teacher.findUnique({ where: { userId: user.id } }),
      prisma.student.findUnique({ where: { userId: user.id } }),
    ]);
  }

  const name = teacher?.name || student?.name || (user.email ? user.email.split('@')[0] : 'Người dùng');

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const roleName = user.role?.name || user.role;
  const mustChangePassword = dbUser?.mustChangePassword === true;
  const jwtExtra =
    student
      ? { studentCode: student.studentCode, mustChangePassword, accountStatus: dbUser?.accountStatus || 'ACTIVE' }
      : { mustChangePassword, accountStatus: dbUser?.accountStatus || 'ACTIVE' };

  res.json({
    ok: true,
    userId: user.id,
    email: user.email,
    role: roleName,
    name,
    studentCode: student?.studentCode ?? null,
    mustChangePassword,
    token: signAuthToken({ id: user.id, email: user.email, role: roleName }, jwtExtra),
  });
}

/**
 * Đăng nhập:
 * - Học sinh: studentCode + password (QR không dùng để đăng nhập).
 * - Admin / Giáo viên: email + password (học sinh không được dùng email để đăng nhập).
 */
async function login(req, res) {
  try {
    const { email, password, studentCode } = req.body || {};
    if (!password) {
      return res.status(400).json({ error: 'Mật khẩu bắt buộc' });
    }

    const codeRaw = studentCode != null ? String(studentCode).trim() : '';
    if (codeRaw) {
      const code = normalizeStudentCode(codeRaw);
      const student = await prisma.student.findUnique({
        where: { studentCode: code },
        include: { user: { include: { role: true } } },
      });
      if (!student) {
        return res.status(401).json({ error: 'Mã học sinh hoặc mật khẩu không đúng' });
      }
      const user = student.user;
      if (user.role.name !== 'STUDENT') {
        return res.status(403).json({ error: 'Tài khoản không hợp lệ' });
      }
      const ok = await verifyPassword(password, user.password);
      if (!ok) {
        return res.status(401).json({ error: 'Mã học sinh hoặc mật khẩu không đúng' });
      }
      if (needsRehash(user.password)) {
        const newHash = await hashPassword(password);
        await prisma.user.update({ where: { id: user.id }, data: { password: newHash } });
        user.password = newHash;
      }
      return finalizeLogin(user, res, { student });
    }

    if (!email) {
      return res.status(400).json({ error: 'Nhập email (quản trị / giáo viên) hoặc mã HS + mật khẩu' });
    }

    const em = String(email).trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: em },
      include: { role: true },
    });
    if (!user) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
    }
    if (user.role.name === 'STUDENT') {
      return res.status(403).json({
        error: 'Học sinh chỉ đăng nhập bằng mã HS và mật khẩu — không dùng email.',
        code: 'STUDENT_USE_STUDENT_CODE',
      });
    }

    const ok = await verifyPassword(password, user.password);
    if (!ok) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
    }
    if (needsRehash(user.password)) {
      const newHash = await hashPassword(password);
      await prisma.user.update({ where: { id: user.id }, data: { password: newHash } });
      user.password = newHash;
    }
    return finalizeLogin(user, res);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Lỗi đăng nhập' });
  }
}

/**
 * Đổi mật khẩu (Bearer). Xóa cờ mustChangePassword sau khi đổi thành công.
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
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Không đổi được mật khẩu' });
  }
}

module.exports = { login, finalizeLogin, changePassword };
