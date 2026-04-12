const prisma = require('../lib/prisma');
const { hashPassword } = require('../utils/password');

/**
 * Đăng nhập — khớp demo frontend (email + password SHA-256 trong DB).
 */
async function login(req, res) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email và mật khẩu bắt buộc' });
    }
    const em = String(email).trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: em },
      include: { role: true },
    });
    if (!user || user.password !== hashPassword(password)) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không đúng' });
    }

    const [teacher, student] = await Promise.all([
      prisma.teacher.findUnique({ where: { userId: user.id } }),
      prisma.student.findUnique({ where: { userId: user.id } }),
    ]);
    const name = teacher?.name || student?.name || user.email.split('@')[0];

    res.json({
      ok: true,
      email: user.email,
      role: user.role.name,
      name,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Lỗi đăng nhập' });
  }
}

module.exports = { login };
