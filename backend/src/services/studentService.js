const prisma = require('../lib/prisma');
const { hashPassword } = require('../utils/password');
const { genderToVi, viToGender, avatarUrl } = require('../utils/schoolMappers');
const { AppError } = require('../errors/AppError');

const DEFAULT_STUDENT_PASSWORD = 'student123';

function formatStudent(s) {
  return {
    id: s.id,
    name: s.name,
    dateOfBirth: s.dob.toISOString().slice(0, 10),
    gender: genderToVi(s.gender),
    address: s.address || '',
    phone: s.phone || '',
    email: s.user?.email || '',
    className: s.class?.name || '',
    parentName: s.parentName || '',
    parentPhone: s.parentPhone || '',
    avatar: avatarUrl(s.name),
  };
}

function parseId(id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) {
    throw new AppError('ID học sinh không hợp lệ', 400);
  }
  return n;
}

async function listStudents() {
  const rows = await prisma.student.findMany({
    include: { user: true, class: true },
    orderBy: { id: 'asc' },
  });
  return rows.map(formatStudent);
}

async function getStudentById(id) {
  const sid = parseId(id);
  const s = await prisma.student.findUnique({
    where: { id: sid },
    include: { user: true, class: true },
  });
  return s ? formatStudent(s) : null;
}

async function createStudent(body) {
  const role = await prisma.role.findUnique({ where: { name: 'STUDENT' } });
  if (!role) {
    throw new AppError('Role STUDENT missing — run seed', 500);
  }

  const cls = await prisma.class.findFirst({ where: { name: body.className } });
  if (!cls) {
    throw new AppError('Lớp không tồn tại', 400);
  }

  const email = String(body.email || '').trim().toLowerCase();
  if (!email) {
    throw new AppError('Email bắt buộc', 400);
  }

  const pwd = hashPassword(body.password || DEFAULT_STUDENT_PASSWORD);
  const dob = new Date(body.dateOfBirth);
  if (Number.isNaN(dob.getTime())) {
    throw new AppError('Ngày sinh không hợp lệ', 400);
  }

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        password: pwd,
        roleId: role.id,
      },
    });
    const student = await tx.student.create({
      data: {
        userId: user.id,
        name: String(body.name || '').trim(),
        dob,
        gender: viToGender(body.gender || 'Nam'),
        address: body.address || null,
        phone: body.phone || null,
        parentName: body.parentName || null,
        parentPhone: body.parentPhone || null,
        classId: cls.id,
      },
      include: { user: true, class: true },
    });
    return formatStudent(student);
  });
}

async function updateStudent(id, body) {
  const sid = parseId(id);
  const existing = await prisma.student.findUnique({
    where: { id: sid },
    include: { user: true, class: true },
  });
  if (!existing) {
    return null;
  }

  let classId = existing.classId;
  if (body.className) {
    const cls = await prisma.class.findFirst({ where: { name: body.className } });
    if (!cls) {
      throw new AppError('Lớp không tồn tại', 400);
    }
    classId = cls.id;
  }

  await prisma.$transaction(async (tx) => {
    if (body.email) {
      await tx.user.update({
        where: { id: existing.userId },
        data: { email: String(body.email).trim().toLowerCase() },
      });
    }
    await tx.student.update({
      where: { id: sid },
      data: {
        ...(body.name != null && { name: String(body.name).trim() }),
        ...(body.dateOfBirth != null && { dob: new Date(body.dateOfBirth) }),
        ...(body.gender != null && { gender: viToGender(body.gender) }),
        ...(body.address !== undefined && { address: body.address || null }),
        ...(body.phone !== undefined && { phone: body.phone || null }),
        ...(body.parentName !== undefined && { parentName: body.parentName || null }),
        ...(body.parentPhone !== undefined && { parentPhone: body.parentPhone || null }),
        ...(classId != null && { classId }),
      },
    });
  });

  return getStudentById(sid);
}

async function deleteStudent(id) {
  const sid = parseId(id);
  const s = await prisma.student.findUnique({ where: { id: sid } });
  if (!s) {
    return false;
  }
  await prisma.user.delete({ where: { id: s.userId } });
  return true;
}

module.exports = {
  listStudents,
  createStudent,
  updateStudent,
  deleteStudent,
};
