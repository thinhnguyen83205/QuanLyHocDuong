const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');
const { hashPassword } = require('../utils/password');

async function requireParentRole() {
  const role = await prisma.role.findUnique({ where: { name: 'PARENT' } });
  if (!role) {
    throw new AppError('Thiếu role PARENT — chạy migration / cập nhật DB.', 500);
  }
  return role;
}

/**
 * @param {number} userId
 */
async function getParentProfileByUserId(userId) {
  return prisma.parent.findUnique({
    where: { userId },
    include: {
      students: {
        include: {
          student: {
            include: { class: { select: { id: true, name: true, grade: true } } },
          },
        },
      },
    },
  });
}

function mapMyProfile(parent) {
  if (!parent) return null;
  return {
    id: parent.id,
    fullName: parent.fullName,
    phone: parent.phone,
    students: parent.students.map((ps) => ({
      linkId: ps.id,
      relation: ps.relation,
      isPrimary: ps.isPrimary,
      student: {
        id: ps.student.id,
        name: ps.student.name,
        studentCode: ps.student.studentCode,
        classId: ps.student.classId,
        className: ps.student.class?.name ?? null,
        grade: ps.student.class?.grade ?? null,
      },
    })),
  };
}

/**
 * Danh sách tài khoản phụ huynh (admin).
 */
async function listParents() {
  const rows = await prisma.parent.findMany({
    orderBy: { id: 'asc' },
    include: {
      user: { select: { id: true, email: true, isActive: true, accountStatus: true } },
      students: { select: { id: true } },
    },
  });
  return rows.map((p) => ({
    id: p.id,
    fullName: p.fullName,
    phone: p.phone,
    email: p.user.email,
    userId: p.user.id,
    isActive: p.user.isActive,
    accountStatus: p.user.accountStatus,
    linkedStudents: p.students.length,
  }));
}

/**
 * @param {{ email: string, password: string, fullName: string, phone: string, cccd?: string|null, job?: string|null }} body
 */
async function createParentAccount(body) {
  const email = String(body.email || '')
    .trim()
    .toLowerCase();
  if (!email || !email.includes('@')) {
    throw new AppError('Email không hợp lệ', 400);
  }
  const pwd = String(body.password || '');
  if (pwd.length < 8) {
    throw new AppError('Mật khẩu tối thiểu 8 ký tự', 400);
  }
  const fullName = String(body.fullName || '').trim();
  const phone = String(body.phone || '').trim();
  if (!fullName || !phone) {
    throw new AppError('Họ tên và số điện thoại là bắt buộc', 400);
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    include: { student: true, teacher: true, parent: true },
  });
  if (existing) {
    if (existing.student || existing.teacher || existing.parent) {
      throw new AppError('Email đã gắn hồ sơ khác (HS/GV/PH)', 400);
    }
    throw new AppError('Email đã tồn tại', 400);
  }

  const role = await requireParentRole();
  const hash = await hashPassword(pwd);

  const user = await prisma.user.create({
    data: {
      email,
      password: hash,
      roleId: role.id,
      mustChangePassword: false,
    },
  });

  const parent = await prisma.parent.create({
    data: {
      userId: user.id,
      fullName,
      phone,
      cccd: body.cccd != null && String(body.cccd).trim() !== '' ? String(body.cccd).trim() : null,
      job: body.job != null && String(body.job).trim() !== '' ? String(body.job).trim() : null,
    },
  });

  return { parentId: parent.id, userId: user.id, email: user.email };
}

/**
 * @param {number} parentId
 * @param {{ studentId: number, relation?: string|null, isPrimary?: boolean }} body
 */
async function linkStudentToParent(parentId, body) {
  const studentId = Number(body.studentId);
  if (!Number.isInteger(studentId) || studentId < 1) {
    throw new AppError('studentId không hợp lệ', 400);
  }
  const parent = await prisma.parent.findUnique({ where: { id: parentId } });
  if (!parent) {
    throw new AppError('Không tìm thấy phụ huynh', 404);
  }
  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) {
    throw new AppError('Không tìm thấy học sinh', 404);
  }
  await prisma.parentStudent.create({
    data: {
      parentId,
      studentId,
      relation: body.relation != null && String(body.relation).trim() !== '' ? String(body.relation).trim() : null,
      isPrimary: Boolean(body.isPrimary),
    },
  });
  return { ok: true };
}

module.exports = {
  getParentProfileByUserId,
  mapMyProfile,
  listParents,
  createParentAccount,
  linkStudentToParent,
  requireParentRole,
};
