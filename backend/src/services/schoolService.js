const prisma = require('../lib/prisma');
const { hashPassword } = require('../utils/password');
const { generateUniqueTeacherCode } = require('../utils/codes');
const {
  genderToVi,
  viToGender,
  avatarUrl,
  DAY_ENUM_TO_NUM,
  NUM_TO_DAY_ENUM,
  timesForPeriod,
  computeAverage,
} = require('../utils/schoolMappers');

const DEFAULT_TEACHER_PASSWORD = 'teacher123';

function formatTeacher(t) {
  return {
    id: t.id,
    teacherCode: t.teacherCode,
    name: t.name,
    email: t.email,
    phone: t.phone || '',
    subject: t.subjects?.[0]?.name || '—',
    dateOfBirth: t.dateOfBirth ? t.dateOfBirth.toISOString().slice(0, 10) : '',
    gender: t.gender ? genderToVi(t.gender) : '',
    address: t.address || '',
    qualifications: t.qualifications || '',
    assignedClasses: (t.homeroomClasses || []).map((c) => c.name),
    avatar: avatarUrl(t.name),
  };
}

function formatSubject(s) {
  return {
    id: s.id,
    name: s.name,
    code: s.code || '',
    description: s.description || '',
    credits: s.credits ?? 2,
    teacherCount: 1,
    color: s.color || 'blue',
    teacherId: s.teacherId,
    teacherName: s.teacher?.name || '',
  };
}

async function listTeachers() {
  const rows = await prisma.teacher.findMany({
    include: { subjects: true, homeroomClasses: true, user: true },
    orderBy: { id: 'asc' },
  });
  return rows.map(formatTeacher);
}

async function createTeacher(body) {
  const role = await prisma.role.findUnique({ where: { name: 'TEACHER' } });
  if (!role) throw Object.assign(new Error('Role TEACHER missing — run seed'), { status: 500 });

  const email = String(body.email || '').trim().toLowerCase();
  const pwd = await hashPassword(body.password || DEFAULT_TEACHER_PASSWORD);

  const teacher = await prisma.$transaction(async (tx) => {
    const teacherCode = await generateUniqueTeacherCode(tx);
    const user = await tx.user.create({
      data: {
        email,
        password: pwd,
        roleId: role.id,
      },
    });
    const t = await tx.teacher.create({
      data: {
        teacherCode,
        userId: user.id,
        name: String(body.name || '').trim(),
        email,
        phone: body.phone || null,
        dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
        gender: body.gender ? viToGender(body.gender) : null,
        address: body.address || null,
        qualifications: body.qualifications || null,
      },
    });
    await tx.subject.create({
      data: {
        name: String(body.subject || 'Môn').trim(),
        teacherId: t.id,
        code: '',
        description: '',
        credits: 2,
        color: 'blue',
      },
    });
    return t.id;
  });

  if (Array.isArray(body.assignedClasses) && body.assignedClasses.length) {
    await prisma.class.updateMany({
      where: { name: { in: body.assignedClasses } },
      data: { teacherId: teacher },
    });
  }

  const full = await prisma.teacher.findUnique({
    where: { id: teacher },
    include: { subjects: true, homeroomClasses: true, user: true },
  });
  return formatTeacher(full);
}

async function updateTeacher(id, body) {
  const tid = Number(id);
  const existing = await prisma.teacher.findUnique({
    where: { id: tid },
    include: { user: true },
  });
  if (!existing) return null;

  await prisma.$transaction(async (tx) => {
    if (body.email) {
      const em = String(body.email).trim().toLowerCase();
      await tx.user.update({ where: { id: existing.userId }, data: { email: em } });
      await tx.teacher.update({ where: { id: tid }, data: { email: em } });
    }
    await tx.teacher.update({
      where: { id: tid },
      data: {
        ...(body.name != null && { name: String(body.name).trim() }),
        ...(body.phone !== undefined && { phone: body.phone || null }),
        ...(body.dateOfBirth != null && { dateOfBirth: new Date(body.dateOfBirth) }),
        ...(body.gender != null && { gender: viToGender(body.gender) }),
        ...(body.address !== undefined && { address: body.address || null }),
        ...(body.qualifications !== undefined && { qualifications: body.qualifications || null }),
      },
    });
  });

  if (body.subject) {
    const sub = await prisma.subject.findFirst({ where: { teacherId: tid } });
    if (sub) {
      await prisma.subject.update({ where: { id: sub.id }, data: { name: String(body.subject).trim() } });
    }
  }

  if (Array.isArray(body.assignedClasses) && body.assignedClasses.length) {
    await prisma.class.updateMany({
      where: { name: { in: body.assignedClasses } },
      data: { teacherId: tid },
    });
  }

  const full = await prisma.teacher.findUnique({
    where: { id: tid },
    include: { subjects: true, homeroomClasses: true, user: true },
  });
  return formatTeacher(full);
}

async function deleteTeacher(id) {
  const t = await prisma.teacher.findUnique({ where: { id: Number(id) } });
  if (!t) return false;
  await prisma.user.delete({ where: { id: t.userId } });
  return true;
}

async function listSubjects() {
  const rows = await prisma.subject.findMany({
    include: { teacher: true },
    orderBy: { id: 'asc' },
  });
  return rows.map(formatSubject);
}

async function createSubject(body) {
  const teacher = await prisma.teacher.findFirst();
  if (!teacher) throw Object.assign(new Error('Chưa có giáo viên — seed dữ liệu'), { status: 400 });

  const tId = body.teacherId
    ? Number(body.teacherId)
    : (await prisma.teacher.findFirst({ where: { name: body.teacherName } }))?.id || teacher.id;

  const s = await prisma.subject.create({
    data: {
      name: String(body.name || '').trim(),
      code: body.code || '',
      description: body.description || '',
      credits: body.credits != null ? Number(body.credits) : 2,
      color: body.color || 'blue',
      teacherId: tId,
    },
    include: { teacher: true },
  });
  return formatSubject(s);
}

async function updateSubject(id, body) {
  const sid = Number(id);
  const existing = await prisma.subject.findUnique({ where: { id: sid } });
  if (!existing) return null;

  const s = await prisma.subject.update({
    where: { id: sid },
    data: {
      ...(body.name != null && { name: String(body.name).trim() }),
      ...(body.code !== undefined && { code: body.code || '' }),
      ...(body.description !== undefined && { description: body.description || '' }),
      ...(body.credits != null && { credits: Number(body.credits) }),
      ...(body.color !== undefined && { color: body.color || 'blue' }),
      ...(body.teacherId != null && { teacherId: Number(body.teacherId) }),
    },
    include: { teacher: true },
  });
  return formatSubject(s);
}

async function deleteSubject(id) {
  try {
    await prisma.subject.delete({ where: { id: Number(id) } });
    return true;
  } catch {
    return false;
  }
}

async function listSchedule(filters = {}) {
  const cn = filters.className != null && String(filters.className).trim() !== '' ? String(filters.className) : null;
  const tn = filters.teacherName != null && String(filters.teacherName).trim() !== '' ? String(filters.teacherName) : null;
  const where = {};
  if (cn) where.class = { name: cn };
  if (tn) where.teacher = { name: tn };
  const rows = await prisma.schedule.findMany({
    where,
    include: { class: true, subject: true, teacher: true },
    orderBy: [{ dayOfWeek: 'asc' }, { period: 'asc' }],
  });
  return rows.map((r) => ({
    id: r.id,
    class: r.class.name,
    subject: r.subject.name,
    teacher: r.teacher.name,
    dayOfWeek: DAY_ENUM_TO_NUM[r.dayOfWeek],
    period: r.period,
    room: r.room || r.class.room || '',
  }));
}

function formatTimeHHMM(value) {
  const d = new Date(value);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

async function listStudentTimetable(userId) {
  const student = await prisma.student.findUnique({
    where: { userId: Number(userId) },
    select: { classId: true },
  });
  if (!student) {
    throw Object.assign(new Error('Không tìm thấy hồ sơ học sinh'), { status: 404 });
  }
  if (!student.classId) {
    return [];
  }

  const rows = await prisma.schedule.findMany({
    where: { classId: student.classId },
    include: { subject: true, teacher: true, class: true },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });

  return rows.map((r) => ({
    id: r.id,
    subject: r.subject.name,
    teacher: r.teacher.name,
    classroom: r.room || r.class.room || '',
    dayOfWeek: DAY_ENUM_TO_NUM[r.dayOfWeek],
    startTime: formatTimeHHMM(r.startTime),
    endTime: formatTimeHHMM(r.endTime),
  }));
}

async function createSchedule(body) {
  const cls = await prisma.class.findFirst({ where: { name: body.className } });
  const subject = await prisma.subject.findFirst({ where: { name: body.subjectName } });
  const teacher = await prisma.teacher.findFirst({ where: { name: body.teacherName } });
  if (!cls || !subject || !teacher) {
    throw Object.assign(new Error('className / subjectName / teacherName không hợp lệ'), { status: 400 });
  }
  const dayEnum = NUM_TO_DAY_ENUM[Number(body.dayOfWeek)];
  if (!dayEnum) throw Object.assign(new Error('dayOfWeek 1–7'), { status: 400 });
  const period = Number(body.period) || 1;
  const { startTime, endTime } = timesForPeriod(period);

  const row = await prisma.schedule.create({
    data: {
      classId: cls.id,
      subjectId: subject.id,
      teacherId: teacher.id,
      dayOfWeek: dayEnum,
      period,
      room: body.room || null,
      startTime,
      endTime,
    },
    include: { class: true, subject: true, teacher: true },
  });
  return {
    id: row.id,
    class: row.class.name,
    subject: row.subject.name,
    teacher: row.teacher.name,
    dayOfWeek: DAY_ENUM_TO_NUM[row.dayOfWeek],
    period: row.period,
    room: row.room || row.class.room || '',
  };
}

async function listGrades() {
  const rows = await prisma.score.findMany({
    include: {
      student: { include: { class: true } },
      subject: true,
    },
    orderBy: [{ studentId: 'asc' }, { subjectId: 'asc' }],
  });
  return rows.map((r) => ({
    studentId: r.studentId,
    subjectId: r.subjectId,
    studentName: r.student.name,
    className: r.student.class?.name || '—',
    subject: r.subject.name,
    score15min: r.score15,
    scoreMid: r.scoreMid,
    scoreFinal: r.scoreFinal,
    average: r.average,
  }));
}

async function upsertScore(body) {
  const avg = computeAverage(body.score15min, body.scoreMid, body.scoreFinal);
  const student = await prisma.student.findUnique({ where: { id: Number(body.studentId) } });
  const subject = await prisma.subject.findUnique({ where: { id: Number(body.subjectId) } });
  if (!student || !subject) throw Object.assign(new Error('studentId/subjectId không hợp lệ'), { status: 400 });

  return prisma.score.upsert({
    where: {
      studentId_subjectId: { studentId: student.id, subjectId: subject.id },
    },
    create: {
      studentId: student.id,
      subjectId: subject.id,
      score15: body.score15min ?? null,
      scoreMid: body.scoreMid ?? null,
      scoreFinal: body.scoreFinal ?? null,
      average: avg,
    },
    update: {
      score15: body.score15min ?? null,
      scoreMid: body.scoreMid ?? null,
      scoreFinal: body.scoreFinal ?? null,
      average: avg,
    },
  });
}

async function dashboardStats() {
  const [students, teachers, classes, subjects] = await Promise.all([
    prisma.student.count(),
    prisma.teacher.count(),
    prisma.class.count(),
    prisma.subject.count(),
  ]);
  return { students, teachers, classes, subjects };
}

async function metaClassNames() {
  const rows = await prisma.class.findMany({ select: { name: true }, orderBy: { name: 'asc' } });
  return rows.map((r) => r.name);
}

module.exports = {
  listTeachers,
  createTeacher,
  updateTeacher,
  deleteTeacher,
  listSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  listSchedule,
  listStudentTimetable,
  createSchedule,
  listGrades,
  upsertScore,
  dashboardStats,
  metaClassNames,
};
