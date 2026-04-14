const prisma = require('../lib/prisma');
const { hashPassword } = require('../utils/password');
const { AppError } = require('../errors/AppError');

async function resetStudentPassword({ studentId, newPassword }) {
  const sid = Number(studentId);
  if (!Number.isInteger(sid) || sid < 1) {
    throw new AppError('studentId không hợp lệ', 400);
  }
  const pw = String(newPassword || '');
  if (pw.length < 8) {
    throw new AppError('Mật khẩu tối thiểu 8 ký tự', 400);
  }

  const student = await prisma.student.findUnique({
    where: { id: sid },
    include: { user: { include: { role: true } } },
  });
  if (!student) {
    throw new AppError('Không tìm thấy học sinh', 404);
  }
  if (student.user.role.name !== 'STUDENT') {
    throw new AppError('Không phải tài khoản học sinh', 400);
  }

  const hash = await hashPassword(pw);
  await prisma.user.update({
    where: { id: student.userId },
    data: { password: hash },
  });
  return { ok: true };
}

async function setStudentAccountActive({ studentId, isActive }) {
  const sid = Number(studentId);
  if (!Number.isInteger(sid) || sid < 1) {
    throw new AppError('studentId không hợp lệ', 400);
  }
  if (typeof isActive !== 'boolean') {
    throw new AppError('isActive phải là true/false', 400);
  }

  const student = await prisma.student.findUnique({
    where: { id: sid },
    include: { user: { include: { role: true } } },
  });
  if (!student) {
    throw new AppError('Không tìm thấy học sinh', 404);
  }
  if (student.user.role.name !== 'STUDENT') {
    throw new AppError('Không phải tài khoản học sinh', 400);
  }

  await prisma.user.update({
    where: { id: student.userId },
    data: { isActive },
  });
  return { ok: true, isActive };
}

module.exports = { resetStudentPassword, setStudentAccountActive };
