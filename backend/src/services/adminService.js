const prisma = require('../lib/prisma');
const { hashPassword } = require('../utils/password');
const { AppError } = require('../errors/AppError');
const refreshTokenService = require('./refreshTokenService');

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
  await refreshTokenService.revokeAllForUser(student.userId);
  return { ok: true };
}

async function setStudentStatuses({ studentId, isActive, accountStatus, studyStatus }) {
  const sid = Number(studentId);
  if (!Number.isInteger(sid) || sid < 1) {
    throw new AppError('studentId không hợp lệ', 400);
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

  /** @type {Record<string, unknown>} */
  const userData = {};
  /** @type {Record<string, unknown>} */
  const studentData = {};

  let isActiveParsed;
  if (typeof isActive === 'boolean') {
    isActiveParsed = isActive;
  } else if (isActive === 'true' || isActive === '1' || isActive === 1) {
    isActiveParsed = true;
  } else if (isActive === 'false' || isActive === '0' || isActive === 0) {
    isActiveParsed = false;
  }

  if (accountStatus != null) {
    const st = String(accountStatus).toUpperCase();
    if (!['ACTIVE', 'BANNED', 'DELETED'].includes(st)) {
      throw new AppError('accountStatus không hợp lệ', 400);
    }
    userData.accountStatus = st;
    if (st === 'DELETED') {
      userData.isActive = false;
      userData.accountDeletedAt = new Date();
    }
    if (st === 'ACTIVE') {
      userData.accountDeletedAt = null;
      userData.isActive = isActiveParsed === false ? false : true;
    }
    if (st === 'BANNED') {
      userData.accountDeletedAt = null;
    }
  }

  if (isActiveParsed !== undefined && userData.isActive === undefined) {
    userData.isActive = isActiveParsed;
  }

  if (studyStatus != null) {
    const ss = String(studyStatus).toUpperCase();
    if (!['STUDYING', 'ON_LEAVE'].includes(ss)) {
      throw new AppError('studyStatus không hợp lệ', 400);
    }
    studentData.studyStatus = ss;
  }
  if (Object.keys(userData).length === 0 && Object.keys(studentData).length === 0) {
    throw new AppError('Không có thay đổi trạng thái', 400);
  }

  if (Object.keys(userData).length > 0) {
    await prisma.user.update({
      where: { id: student.userId },
      data: userData,
    });
  }
  if (Object.keys(studentData).length > 0) {
    await prisma.student.update({
      where: { id: sid },
      data: studentData,
    });
  }
  return { ok: true, ...userData, ...studentData };
}

module.exports = { resetStudentPassword, setStudentStatuses };
