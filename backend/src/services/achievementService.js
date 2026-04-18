const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');

const ALLOWED_TYPES = new Set(['ACADEMIC', 'COMPETITION', 'SPORT', 'BEHAVIOR']);
const ALLOWED_LEVELS = new Set(['SCHOOL', 'DISTRICT', 'PROVINCE', 'NATIONAL']);

function parseId(raw, name) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new AppError(`${name} không hợp lệ`, 400);
  return n;
}

function parseYear(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 2000 || n > 2099) throw new AppError('year không hợp lệ', 400);
  return n;
}

function parseType(raw) {
  const v = String(raw || '').trim().toUpperCase();
  if (!ALLOWED_TYPES.has(v)) throw new AppError('type không hợp lệ', 400);
  return v;
}

function parseLevel(raw) {
  const v = String(raw || '').trim().toUpperCase();
  if (!ALLOWED_LEVELS.has(v)) throw new AppError('level không hợp lệ', 400);
  return v;
}

function parseIssuedDate(raw) {
  if (raw == null || String(raw).trim() === '') return null;
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) throw new AppError('issuedDate không hợp lệ', 400);
  return d;
}

function toDto(a) {
  return {
    id: a.id,
    studentId: a.studentId,
    studentName: a.student?.name || null,
    title: a.title,
    type: a.type,
    level: a.level,
    reward: a.reward,
    year: a.year,
    description: a.description,
    organization: a.organization,
    issuedDate: a.issuedDate ? a.issuedDate.toISOString().slice(0, 10) : null,
    createdBy: a.createdById,
    createdByName: a.createdBy?.email || null,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
  };
}

async function resolveStudentIdForViewer(currentUser, queryStudentId) {
  if (currentUser.role === 'STUDENT') {
    const me = await prisma.student.findUnique({
      where: { userId: Number(currentUser.id) },
      select: { id: true },
    });
    if (!me) throw new AppError('Không tìm thấy hồ sơ học sinh', 404);
    return me.id;
  }
  if (queryStudentId == null || String(queryStudentId).trim() === '') return null;
  return parseId(queryStudentId, 'studentId');
}

async function createAchievement(body, actorUserId) {
  const studentId = parseId(body.studentId, 'studentId');
  const title = String(body.title || '').trim();
  if (!title) throw new AppError('title là bắt buộc', 400);

  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true } });
  if (!student) throw new AppError('Không tìm thấy học sinh', 404);

  const created = await prisma.achievement.create({
    data: {
      studentId,
      title,
      type: parseType(body.type),
      level: parseLevel(body.level),
      reward: body.reward != null ? String(body.reward).trim() || null : null,
      year: parseYear(body.year),
      description: body.description != null ? String(body.description).trim() || null : null,
      organization: body.organization != null ? String(body.organization).trim() || null : null,
      issuedDate: parseIssuedDate(body.issuedDate),
      createdById: parseId(actorUserId, 'createdBy'),
    },
    include: {
      student: { select: { name: true } },
      createdBy: { select: { email: true } },
    },
  });
  return toDto(created);
}

async function listAchievements(filters, currentUser) {
  if (filters.year == null || String(filters.year).trim() === '') {
    throw new AppError('Phải truyền query year', 400);
  }
  const year = parseYear(filters.year);
  const studentId = await resolveStudentIdForViewer(currentUser, filters.studentId);

  const rows = await prisma.achievement.findMany({
    where: {
      year,
      deletedAt: null,
      ...(studentId ? { studentId } : {}),
    },
    include: {
      student: { select: { name: true } },
      createdBy: { select: { email: true } },
    },
    orderBy: [{ issuedDate: 'desc' }, { id: 'desc' }],
  });
  return rows.map(toDto);
}

async function updateAchievement(id, body) {
  const aid = parseId(id, 'achievementId');
  const existing = await prisma.achievement.findUnique({ where: { id: aid } });
  if (!existing || existing.deletedAt) throw new AppError('Không tìm thấy thành tích', 404);

  const data = {};
  if (body.title !== undefined) {
    const title = String(body.title || '').trim();
    if (!title) throw new AppError('title không được rỗng', 400);
    data.title = title;
  }
  if (body.type !== undefined) data.type = parseType(body.type);
  if (body.level !== undefined) data.level = parseLevel(body.level);
  if (body.reward !== undefined) data.reward = body.reward == null ? null : String(body.reward).trim() || null;
  if (body.year !== undefined) data.year = parseYear(body.year);
  if (body.description !== undefined) data.description = body.description == null ? null : String(body.description).trim() || null;
  if (body.organization !== undefined) data.organization = body.organization == null ? null : String(body.organization).trim() || null;
  if (body.issuedDate !== undefined) data.issuedDate = parseIssuedDate(body.issuedDate);

  const row = await prisma.achievement.update({
    where: { id: aid },
    data,
    include: {
      student: { select: { name: true } },
      createdBy: { select: { email: true } },
    },
  });
  return toDto(row);
}

async function softDeleteAchievement(id, actorUserId) {
  const aid = parseId(id, 'achievementId');
  const existing = await prisma.achievement.findUnique({ where: { id: aid }, select: { id: true, deletedAt: true } });
  if (!existing || existing.deletedAt) throw new AppError('Không tìm thấy thành tích', 404);

  await prisma.achievement.update({
    where: { id: aid },
    data: {
      deletedAt: new Date(),
      deletedById: parseId(actorUserId, 'deletedBy'),
    },
  });
  return { ok: true };
}

module.exports = {
  createAchievement,
  listAchievements,
  updateAchievement,
  softDeleteAchievement,
};
