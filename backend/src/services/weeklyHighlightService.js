const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');

/**
 * Tuần ISO dạng YYYY-Www (ww 01–53).
 * @param {Date} [date]
 * @returns {string}
 */
function getIsoYearWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const year = d.getUTCFullYear();
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${year}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * @param {unknown} raw
 * @returns {string | null}
 */
function parseYearWeek(raw) {
  const s = String(raw ?? '').trim();
  if (!/^(\d{4})-W(\d{2})$/.test(s)) return null;
  return s;
}

/**
 * @param {import('../middleware/auth').UserLike} user
 * @param {number} classId
 */
async function assertCanEditClassWeekly(user, classId) {
  const cid = Number(classId);
  if (!Number.isInteger(cid) || cid < 1) {
    throw new AppError('ID lớp không hợp lệ', 400);
  }
  if (user.role === 'ADMIN' || user.role === 'BGH') return;

  if (user.role !== 'TEACHER') {
    throw new AppError('Chỉ GVCN hoặc quản trị/BGH cập nhật điểm & thành tích tuần', 403);
  }

  const teacher = await prisma.teacher.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!teacher) {
    throw new AppError('Không tìm thấy hồ sơ giáo viên', 403);
  }

  const cls = await prisma.class.findUnique({
    where: { id: cid },
    select: { teacherId: true },
  });
  if (!cls) {
    throw new AppError('Không tìm thấy lớp', 404);
  }
  if (cls.teacherId !== teacher.id) {
    throw new AppError('Chỉ giáo viên chủ nhiệm lớp này được cập nhật', 403);
  }
}

/**
 * @param {string|number} classId
 * @param {unknown} yearWeekRaw
 */
async function getClassWeekSheet(classId, yearWeekRaw) {
  const cid = Number(classId);
  if (!Number.isInteger(cid) || cid < 1) {
    throw new AppError('ID lớp không hợp lệ', 400);
  }
  const yw = parseYearWeek(yearWeekRaw) || getIsoYearWeek();

  const cls = await prisma.class.findUnique({
    where: { id: cid },
    include: {
      students: { orderBy: { name: 'asc' }, select: { id: true, name: true } },
    },
  });
  if (!cls) return null;

  const ids = cls.students.map((s) => s.id);
  if (ids.length === 0) {
    return { yearWeek: yw, students: [] };
  }

  const highlights = await prisma.studentWeeklyHighlight.findMany({
    where: { studentId: { in: ids }, yearWeek: yw },
  });
  const byId = new Map(highlights.map((h) => [h.studentId, h]));

  return {
    yearWeek: yw,
    students: cls.students.map((s) => {
      const h = byId.get(s.id);
      return {
        id: s.id,
        name: s.name,
        scoreSummary: h?.scoreSummary ?? '',
        achievementSummary: h?.achievementSummary ?? '',
      };
    }),
  };
}

/**
 * @param {string|number} classId
 * @param {import('../middleware/auth').UserLike} user
 * @param {Record<string, unknown>} body
 */
async function putClassWeekSheet(classId, user, body) {
  await assertCanEditClassWeekly(user, classId);
  const cid = Number(classId);
  const yw = parseYearWeek(body?.yearWeek) || getIsoYearWeek();
  const entries = Array.isArray(body?.entries) ? body.entries : [];

  const cls = await prisma.class.findUnique({
    where: { id: cid },
    include: { students: { select: { id: true } } },
  });
  if (!cls) {
    throw new AppError('Không tìm thấy lớp', 404);
  }
  const allowed = new Set(cls.students.map((s) => s.id));

  for (const e of entries) {
    const sid = Number(e?.studentId);
    if (!Number.isInteger(sid) || !allowed.has(sid)) continue;

    const score = e.scoreSummary != null ? String(e.scoreSummary).trim() : '';
    const ach = e.achievementSummary != null ? String(e.achievementSummary).trim() : '';

    if (!score && !ach) {
      await prisma.studentWeeklyHighlight.deleteMany({
        where: { studentId: sid, yearWeek: yw },
      });
      continue;
    }

    await prisma.studentWeeklyHighlight.upsert({
      where: {
        studentId_yearWeek: { studentId: sid, yearWeek: yw },
      },
      create: {
        studentId: sid,
        yearWeek: yw,
        scoreSummary: score || null,
        achievementSummary: ach || null,
        updatedByUserId: user.id,
      },
      update: {
        scoreSummary: score || null,
        achievementSummary: ach || null,
        updatedByUserId: user.id,
      },
    });
  }

  return getClassWeekSheet(cid, yw);
}

/**
 * @param {unknown} yearWeekRaw
 */
async function listDashboardHighlights(yearWeekRaw) {
  const yw = parseYearWeek(yearWeekRaw) || getIsoYearWeek();
  const rows = await prisma.studentWeeklyHighlight.findMany({
    where: { yearWeek: yw },
    orderBy: { updatedAt: 'desc' },
    take: 40,
    include: {
      student: { include: { class: true } },
    },
  });

  const nonempty = rows.filter(
    (r) =>
      r.student &&
      ((r.scoreSummary && r.scoreSummary.trim()) || (r.achievementSummary && r.achievementSummary.trim())),
  );

  return nonempty.slice(0, 16).map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: r.student.name,
    className: r.student.class?.name || '—',
    scoreSummary: r.scoreSummary || '',
    achievementSummary: r.achievementSummary || '',
    yearWeek: r.yearWeek,
    updatedAt: r.updatedAt.toISOString(),
  }));
}

module.exports = {
  getIsoYearWeek,
  parseYearWeek,
  getClassWeekSheet,
  putClassWeekSheet,
  listDashboardHighlights,
};
