const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');
const { genderToVi } = require('../utils/schoolMappers');

function gvcnName(teacher) {
  return teacher?.name?.trim() ? teacher.name : 'Chưa có';
}

function formatListRow(c) {
  const teacherLabel = gvcnName(c.teacher);
  return {
    id: c.id,
    name: c.name,
    grade: c.grade,
    teacher: teacherLabel,
    homeroomTeacher: teacherLabel,
    studentCount: c._count?.students ?? 0,
    capacity: c.capacity ?? 40,
    room: c.room || '',
    students: [],
  };
}

function mapStudentRow(s) {
  return {
    id: s.id,
    name: s.name,
    email: s.user?.email || '',
    gender: genderToVi(s.gender),
    dateOfBirth: s.dob.toISOString().slice(0, 10),
    phone: s.phone || '',
  };
}

/**
 * Danh sách lớp (chỉ lấy `studentCount` qua `_count` thay vì embed cả mảng học sinh).
 */
async function getAll() {
  const rows = await prisma.class.findMany({
    include: { teacher: true, _count: { select: { students: true } } },
    orderBy: { id: 'desc' },
  });
  return rows.map(formatListRow);
}

/**
 * Chi tiết lớp + danh sách học sinh (đồng bộ với `studentCount`).
 * @param {string|number} id
 * @param {{ id: number; role: string } | null | undefined} [user]
 */
async function getById(id, user = null) {
  const cid = Number(id);
  if (!Number.isInteger(cid) || cid < 1) {
    throw new AppError('ID lớp không hợp lệ', 400);
  }

  const cls = await prisma.class.findUnique({
    where: { id: cid },
    include: {
      teacher: true,
      students: {
        include: { user: true },
        orderBy: { name: 'asc' },
      },
    },
  });

  if (!cls) return null;

  const students = cls.students.map(mapStudentRow);
  const gvcn = gvcnName(cls.teacher);

  let canEditWeeklyHighlights = false;
  if (user && (user.role === 'ADMIN' || user.role === 'BGH')) {
    canEditWeeklyHighlights = true;
  } else if (user && user.role === 'TEACHER') {
    const t = await prisma.teacher.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    canEditWeeklyHighlights = Boolean(t && cls.teacherId === t.id);
  }

  return {
    class: {
      id: cls.id,
      name: cls.name,
      grade: cls.grade,
      teacher: gvcn,
      homeroomTeacher: gvcn,
      homeroomTeacherId: cls.teacherId,
      room: cls.room || '',
      capacity: cls.capacity ?? 40,
      studentCount: students.length,
      canEditWeeklyHighlights,
    },
    students,
    total: students.length,
  };
}

async function resolveTeacherId({ teacher, teacherId }) {
  if (teacherId != null && Number.isInteger(teacherId) && teacherId > 0) {
    const t = await prisma.teacher.findUnique({ where: { id: teacherId } });
    if (!t) throw new AppError('Không tìm thấy giáo viên (teacherId)', 400);
    return t.id;
  }
  if (teacher) {
    const t = await prisma.teacher.findFirst({ where: { name: teacher } });
    if (!t) throw new AppError('Không tìm thấy giáo viên chủ nhiệm', 400);
    return t.id;
  }
  return null;
}

async function create(parsed) {
  const teacherId = await resolveTeacherId(parsed);
  if (teacherId == null) throw new AppError('Cần chọn giáo viên chủ nhiệm', 400);

  const c = await prisma.class.create({
    data: {
      name: parsed.name,
      grade: parsed.grade,
      teacherId,
      capacity: parsed.capacity,
      room: parsed.room,
    },
    include: { teacher: true, _count: { select: { students: true } } },
  });
  return formatListRow(c);
}

/**
 * @param {string|number} id
 * @param {Record<string, unknown>} patch
 */
async function update(id, patch) {
  const cid = Number(id);
  const existing = await prisma.class.findUnique({ where: { id: cid } });
  if (!existing) return null;

  let teacherId = existing.teacherId;
  if (patch.teacherId !== undefined) {
    if (patch.teacherId === null) {
      teacherId = null;
    } else {
      const t = await prisma.teacher.findUnique({ where: { id: patch.teacherId } });
      if (!t) throw new AppError('Không tìm thấy giáo viên', 400);
      teacherId = t.id;
    }
  } else if (patch.teacher) {
    const t = await prisma.teacher.findFirst({ where: { name: String(patch.teacher).trim() } });
    if (!t) throw new AppError('Không tìm thấy giáo viên', 400);
    teacherId = t.id;
  }

  const c = await prisma.class.update({
    where: { id: cid },
    data: {
      ...(patch.name != null && { name: patch.name }),
      ...(patch.grade != null && { grade: patch.grade }),
      ...(patch.capacity != null && { capacity: patch.capacity }),
      ...(patch.room !== undefined && { room: patch.room }),
      teacherId,
    },
    include: { teacher: true, _count: { select: { students: true } } },
  });
  return formatListRow(c);
}

async function remove(id) {
  const cid = Number(id);
  try {
    await prisma.class.delete({ where: { id: cid } });
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  getAll,
  getById,
  create,
  update,
  remove,
};
