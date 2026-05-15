const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');

function parseSemesterId(id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) throw new AppError('semesterId không hợp lệ', 400);
  return n;
}

function normalizeSemesterName(name) {
  const v = String(name || '').trim().toUpperCase();
  if (v !== 'HK1' && v !== 'HK2') throw new AppError('name phải là HK1 hoặc HK2', 400);
  return v;
}

function classify(avg) {
  if (avg == null || Number.isNaN(Number(avg))) return 'NEEDS_IMPROVEMENT';
  if (avg >= 9) return 'EXCELLENT';
  if (avg >= 8) return 'GOOD';
  if (avg >= 6.5) return 'AVERAGE';
  if (avg >= 5) return 'PASS';
  return 'NEEDS_IMPROVEMENT';
}

/** Khớp với SCORE_META phía schoolService — tránh bỏ sót điểm môn nếu trường category trong DB lệch. */
function isBehavioralScoreEntry(e) {
  if (e.category === 'BEHAVIORAL') return true;
  const st = e.scoreType;
  return st === 'ATTITUDE' || st === 'TEAMWORK' || st === 'PROBLEM_SOLVING';
}

function conductFromBehavior(avg) {
  if (avg == null) return null;
  if (avg >= 8) return 'Tốt';
  if (avg >= 6.5) return 'Khá';
  if (avg >= 5) return 'Trung bình';
  return 'Yếu';
}

function to1(n) {
  return Math.round(n * 10) / 10;
}

function achievementToSnapshot(a) {
  return {
    id: a.id,
    title: a.title,
    type: a.type,
    level: a.level,
    reward: a.reward,
    year: a.year,
    description: a.description,
    organization: a.organization,
    issuedDate: a.issuedDate ? a.issuedDate.toISOString().slice(0, 10) : null,
    createdAt: a.createdAt,
  };
}

const WEIGHT = {
  ORAL: 1,
  QUIZ_15M: 1,
  ASSIGNMENT: 1,
  DISCUSSION: 1,
  PRESENTATION: 1,
  MIDTERM: 2,
  FINAL: 3,
  RESEARCH: 1,
  EXPERIMENT: 1,
  REPORT: 1,
  PRODUCT: 1,
  FINAL_EXAM: 3,
};

function parseYear(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 2000 || n > 2099) throw new AppError('year không hợp lệ', 400);
  return n;
}

/** Năm gắn với bảng Semester: số 2025 hoặc chuỗi "2025-2026" (lấy năm bắt đầu). */
function parseSemesterYear(raw) {
  if (raw == null || String(raw).trim() === '') {
    throw new AppError('Thiếu năm học (year)', 400);
  }
  const s = String(raw).trim();
  const range = /^(\d{4})\s*[-–/]\s*(\d{4})\s*$/.exec(s);
  if (range) {
    const a = Number(range[1]);
    const b = Number(range[2]);
    if (!Number.isInteger(a) || !Number.isInteger(b)) throw new AppError('Năm học không hợp lệ', 400);
    if (b !== a + 1) {
      throw new AppError('Năm học phải liên tiếp (ví dụ 2025-2026)', 400);
    }
    return a;
  }
  const n = Number(s);
  if (!Number.isInteger(n) || n < 2000 || n > 2099) {
    throw new AppError('Nhập năm bắt đầu (2025) hoặc năm học đầy đủ (2025-2026)', 400);
  }
  return n;
}

async function createSemester(body) {
  const name = normalizeSemesterName(body?.name);
  const year = parseSemesterYear(body?.year);
  const dup = await prisma.semester.findFirst({
    where: { name, year },
    select: { id: true },
  });
  if (dup) {
    throw new AppError(
      `Học kỳ ${name} năm ${year} đã có trong hệ thống (mã #${dup.id}). Chọn học kỳ đó ở danh sách bên dưới, hoặc tạo HK còn lại / năm khác.`,
      409,
    );
  }
  return prisma.semester.create({
    data: { name, year, status: 'DRAFT' },
  });
}

async function listSemesters(filters = {}) {
  const where = {};
  if (filters.year != null && String(filters.year).trim() !== '') {
    where.year = parseSemesterYear(filters.year);
  }
  if (filters.name != null && String(filters.name).trim() !== '') {
    where.name = normalizeSemesterName(filters.name);
  }

  const rows = await prisma.semester.findMany({
    where,
    orderBy: [{ year: 'desc' }, { name: 'asc' }, { id: 'desc' }],
  });

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    year: r.year,
    status: r.status,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

async function activateSemester(rawId) {
  const id = parseSemesterId(rawId);
  const sem = await prisma.semester.findUnique({ where: { id } });
  if (!sem) throw new AppError('Không tìm thấy học kỳ', 404);
  if (sem.status !== 'DRAFT') {
    throw new AppError('Chỉ học kỳ DRAFT mới được mở nhập điểm (chuyển sang ACTIVE)', 409);
  }
  return prisma.semester.update({
    where: { id },
    data: { status: 'ACTIVE' },
  });
}

async function lockSemester(rawId) {
  const id = parseSemesterId(rawId);
  const sem = await prisma.semester.findUnique({ where: { id } });
  if (!sem) throw new AppError('Không tìm thấy học kỳ', 404);
  if (sem.status !== 'ACTIVE') {
    throw new AppError('Chỉ học kỳ đang ACTIVE mới được khóa (chuyển sang LOCKED)', 409);
  }
  return prisma.semester.update({
    where: { id },
    data: { status: 'LOCKED' },
  });
}

/**
 * Cùng công thức với tổng kết lưu DB — dùng cho preview và cho calculateAndSnapshotSemester.
 * @returns {Array<{ studentId: number, semesterId: number, avgScore: number, rankInClass: number, classification: string, conduct: string|null }>}
 */
function buildSemesterSnapshotsFromEntries(entries, semesterId) {
  const byStudentSubject = new Map();
  const behaviorByStudent = new Map();
  for (const e of entries) {
    if (isBehavioralScoreEntry(e)) {
      if (!behaviorByStudent.has(e.studentId)) behaviorByStudent.set(e.studentId, []);
      behaviorByStudent.get(e.studentId).push(Number(e.scoreValue));
      continue;
    }
    if (e.subjectId == null) continue;
    const key = `${e.studentId}:${e.subjectId}`;
    if (!byStudentSubject.has(key)) {
      byStudentSubject.set(key, { studentId: e.studentId, classId: e.student.classId, scores: [] });
    }
    byStudentSubject.get(key).scores.push(e);
  }

  const studentAgg = new Map();
  for (const v of byStudentSubject.values()) {
    let num = 0;
    let den = 0;
    for (const item of v.scores) {
      const w = WEIGHT[item.scoreType] || 1;
      num += Number(item.scoreValue) * w;
      den += w;
    }
    if (!den) continue;
    const avgSubject = to1(num / den);
    if (!studentAgg.has(v.studentId)) {
      studentAgg.set(v.studentId, {
        studentId: v.studentId,
        classId: v.classId || 0,
        subjectAverages: [],
      });
    }
    studentAgg.get(v.studentId).subjectAverages.push(avgSubject);
  }

  const perClass = new Map();
  for (const row of studentAgg.values()) {
    if (!row.subjectAverages.length) continue;
    const avg = to1(row.subjectAverages.reduce((a, b) => a + b, 0) / row.subjectAverages.length);
    const behaviorList = behaviorByStudent.get(row.studentId) || [];
    const behaviorAvg = behaviorList.length
      ? to1(behaviorList.reduce((a, b) => a + b, 0) / behaviorList.length)
      : null;
    const enriched = {
      studentId: row.studentId,
      classId: row.classId,
      avgScore: avg,
      conduct: conductFromBehavior(behaviorAvg),
      classification: classify(avg),
    };
    if (!perClass.has(row.classId)) perClass.set(row.classId, []);
    perClass.get(row.classId).push(enriched);
  }

  const withAcademic = new Set(studentAgg.keys());
  for (const sid of behaviorByStudent.keys()) {
    if (withAcademic.has(sid)) continue;
    const behaviorList = behaviorByStudent.get(sid) || [];
    const behaviorAvg = behaviorList.length
      ? to1(behaviorList.reduce((a, b) => a + b, 0) / behaviorList.length)
      : null;
    const first = entries.find((e) => e.studentId === sid);
    const cid = first?.student?.classId ?? 0;
    const enriched = {
      studentId: sid,
      classId: cid,
      avgScore: null,
      conduct: conductFromBehavior(behaviorAvg),
      classification: 'NEEDS_IMPROVEMENT',
    };
    if (!perClass.has(cid)) perClass.set(cid, []);
    perClass.get(cid).push(enriched);
  }

  const snapshots = [];
  for (const list of perClass.values()) {
    const academic = list.filter((x) => x.avgScore != null).sort((a, b) => b.avgScore - a.avgScore);
    const behaviorOnly = list.filter((x) => x.avgScore == null).sort((a, b) => a.studentId - b.studentId);

    let rank = 0;
    let prevScore = null;
    for (let i = 0; i < academic.length; i += 1) {
      const r = academic[i];
      if (prevScore === null || r.avgScore < prevScore) rank = i + 1;
      prevScore = r.avgScore;
      snapshots.push({
        studentId: r.studentId,
        semesterId,
        avgScore: r.avgScore,
        rankInClass: rank,
        classification: r.classification,
        conduct: r.conduct,
      });
    }
    const base = academic.length;
    for (let j = 0; j < behaviorOnly.length; j += 1) {
      const r = behaviorOnly[j];
      snapshots.push({
        studentId: r.studentId,
        semesterId,
        avgScore: null,
        rankInClass: base + j + 1,
        classification: r.classification,
        conduct: r.conduct,
      });
    }
  }
  return snapshots;
}

async function calculateAndSnapshotSemester(tx, semesterId) {
  const sem = await tx.semester.findUnique({ where: { id: semesterId } });
  if (!sem) throw new AppError('Không tìm thấy học kỳ', 404);

  const entries = await tx.scoreEntry.findMany({
    where: { semesterId },
    include: {
      student: {
        include: {
          class: { select: { id: true, name: true, grade: true } },
        },
      },
    },
    orderBy: [{ studentId: 'asc' }, { subjectId: 'asc' }],
  });

  const snapshots = buildSemesterSnapshotsFromEntries(entries, semesterId);

  if (snapshots.length > 0) {
    await tx.studentSemesterResult.createMany({
      data: snapshots.map((s) => ({
        studentId: s.studentId,
        semesterId: s.semesterId,
        avgScore: s.avgScore == null ? 0 : s.avgScore,
        rankInClass: s.rankInClass,
        classification: s.classification,
        conduct: s.conduct,
      })),
    });
  }
  return { count: snapshots.length };
}

/** Kết quả tổng hợp tính từ điểm chi tiết — chưa cần tổng kết lưu DB (xem trước khi khóa). */
async function previewSemesterResults(rawId) {
  const semesterId = parseSemesterId(rawId);
  const sem = await prisma.semester.findUnique({ where: { id: semesterId } });
  if (!sem) throw new AppError('Không tìm thấy học kỳ', 404);

  const entries = await prisma.scoreEntry.findMany({
    where: { semesterId },
    include: {
      student: {
        include: {
          class: { select: { id: true, name: true, grade: true } },
        },
      },
    },
    orderBy: [{ studentId: 'asc' }, { subjectId: 'asc' }],
  });

  const snapshots = buildSemesterSnapshotsFromEntries(entries, semesterId);
  const nameById = new Map();
  for (const e of entries) {
    if (!nameById.has(e.studentId)) {
      nameById.set(e.studentId, {
        name: e.student.name,
        className: e.student.class?.name || '—',
      });
    }
  }

  return snapshots.map((s, idx) => {
    const info = nameById.get(s.studentId);
    return {
      id: -(idx + 1),
      studentId: s.studentId,
      studentName: info?.name || '—',
      className: info?.className || '—',
      semesterId: s.semesterId,
      semesterName: sem.name,
      year: sem.year,
      avgScore: s.avgScore,
      rankInClass: s.rankInClass,
      classification: s.classification,
      conduct: s.conduct,
      isPreview: true,
      createdAt: null,
    };
  });
}

async function refreshYearSnapshots(tx, year) {
  const semesters = await tx.semester.findMany({
    where: { year, name: { in: ['HK1', 'HK2'] }, status: 'FINALIZED' },
    orderBy: { name: 'asc' },
  });
  if (semesters.length < 2) return { count: 0 };
  const hk1 = semesters.find((s) => s.name === 'HK1');
  const hk2 = semesters.find((s) => s.name === 'HK2');
  if (!hk1 || !hk2) return { count: 0 };

  const [res1, res2] = await Promise.all([
    tx.studentSemesterResult.findMany({
      where: { semesterId: hk1.id },
      orderBy: [{ studentId: 'asc' }, { createdAt: 'desc' }],
    }),
    tx.studentSemesterResult.findMany({
      where: { semesterId: hk2.id },
      orderBy: [{ studentId: 'asc' }, { createdAt: 'desc' }],
    }),
  ]);

  const latest1 = new Map();
  const latest2 = new Map();
  for (const r of res1) if (!latest1.has(r.studentId)) latest1.set(r.studentId, r);
  for (const r of res2) if (!latest2.has(r.studentId)) latest2.set(r.studentId, r);

  const studentIds = Array.from(latest1.keys()).filter((id) => latest2.has(id));
  if (!studentIds.length) return { count: 0 };

  const students = await tx.student.findMany({
    where: { id: { in: studentIds } },
    select: { id: true, class: { select: { grade: true } } },
  });
  const gradeMap = new Map(students.map((s) => [s.id, s.class?.grade || 0]));
  const achievements = await tx.achievement.findMany({
    where: {
      studentId: { in: studentIds },
      year,
      deletedAt: null,
    },
    orderBy: [{ issuedDate: 'desc' }, { id: 'desc' }],
  });
  const achievementMap = new Map();
  for (const a of achievements) {
    if (!achievementMap.has(a.studentId)) achievementMap.set(a.studentId, []);
    const list = achievementMap.get(a.studentId);
    if (!list.some((x) => x.id === a.id)) list.push(achievementToSnapshot(a));
  }

  const all = studentIds.map((sid) => {
    const a = latest1.get(sid);
    const b = latest2.get(sid);
    const avgYear = to1((Number(a.avgScore) + Number(b.avgScore)) / 2);
    return {
      studentId: sid,
      year,
      avgYearScore: avgYear,
      classification: classify(avgYear),
      conduct: b.conduct || a.conduct || null,
      grade: gradeMap.get(sid) || 0,
      achievements: achievementMap.get(sid) || [],
    };
  });

  const byGrade = new Map();
  for (const row of all) {
    if (!byGrade.has(row.grade)) byGrade.set(row.grade, []);
    byGrade.get(row.grade).push(row);
  }
  for (const list of byGrade.values()) {
    list.sort((a, b) => b.avgYearScore - a.avgYearScore);
    let rank = 0;
    let prev = null;
    for (let i = 0; i < list.length; i += 1) {
      if (prev == null || list[i].avgYearScore < prev) rank = i + 1;
      prev = list[i].avgYearScore;
      list[i].rankInGrade = rank;
    }
  }
  const allSorted = [...all].sort((a, b) => b.avgYearScore - a.avgYearScore);
  let schoolRank = 0;
  let prevScore = null;
  for (let i = 0; i < allSorted.length; i += 1) {
    if (prevScore == null || allSorted[i].avgYearScore < prevScore) schoolRank = i + 1;
    prevScore = allSorted[i].avgYearScore;
    allSorted[i].rankInSchool = schoolRank;
  }

  await tx.studentYearResult.createMany({
    data: allSorted.map((r) => ({
      studentId: r.studentId,
      year: r.year,
      avgYearScore: r.avgYearScore,
      classification: r.classification,
      conduct: r.conduct,
      achievementsSnapshot: r.achievements,
      rankInGrade: r.rankInGrade,
      rankInSchool: r.rankInSchool,
    })),
  });
  return { count: allSorted.length };
}

async function finalizeSemester(rawId) {
  const id = parseSemesterId(rawId);
  return prisma.$transaction(async (tx) => {
    const sem = await tx.semester.findUnique({ where: { id } });
    if (!sem) throw new AppError('Không tìm thấy học kỳ', 404);
    if (sem.status !== 'LOCKED') throw new AppError('Chỉ học kỳ LOCKED mới được tổng kết', 409);

    const semesterResult = await calculateAndSnapshotSemester(tx, id);
    await tx.semester.update({ where: { id }, data: { status: 'FINALIZED' } });
    const yearResult = await refreshYearSnapshots(tx, sem.year);
    return {
      semesterId: id,
      semesterSnapshotCount: semesterResult.count,
      yearSnapshotCount: yearResult.count,
    };
  });
}

async function recalculateSemester(rawId) {
  const id = parseSemesterId(rawId);
  return prisma.$transaction(async (tx) => {
    const sem = await tx.semester.findUnique({ where: { id } });
    if (!sem) throw new AppError('Không tìm thấy học kỳ', 404);
    if (sem.status !== 'LOCKED' && sem.status !== 'FINALIZED') {
      throw new AppError('Recalculate chỉ dùng cho học kỳ LOCKED hoặc FINALIZED', 409);
    }
    const semesterResult = await calculateAndSnapshotSemester(tx, id);
    const yearResult = await refreshYearSnapshots(tx, sem.year);
    return {
      semesterId: id,
      semesterSnapshotCount: semesterResult.count,
      yearSnapshotCount: yearResult.count,
    };
  });
}

async function listSemesterResults(filters = {}) {
  const where = {};
  if (filters.semesterId != null && String(filters.semesterId).trim() !== '') {
    where.semesterId = parseSemesterId(filters.semesterId);
  }
  if (filters.studentId != null && String(filters.studentId).trim() !== '') {
    const sid = Number(filters.studentId);
    if (!Number.isInteger(sid) || sid < 1) throw new AppError('studentId không hợp lệ', 400);
    where.studentId = sid;
  }
  const rows = await prisma.studentSemesterResult.findMany({
    where,
    include: {
      student: { select: { id: true, name: true, class: { select: { name: true } } } },
      semester: true,
    },
    orderBy: [{ createdAt: 'desc' }],
  });
  return rows.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: r.student.name,
    className: r.student.class?.name || '—',
    semesterId: r.semesterId,
    semesterName: r.semester.name,
    year: r.semester.year,
    avgScore: r.avgScore,
    rankInClass: r.rankInClass,
    classification: r.classification,
    conduct: r.conduct,
    createdAt: r.createdAt,
  }));
}

async function listYearResults(filters = {}) {
  const where = {};
  if (filters.year != null && String(filters.year).trim() !== '') {
    where.year = parseYear(filters.year);
  }
  if (filters.studentId != null && String(filters.studentId).trim() !== '') {
    const sid = Number(filters.studentId);
    if (!Number.isInteger(sid) || sid < 1) throw new AppError('studentId không hợp lệ', 400);
    where.studentId = sid;
  }
  const rows = await prisma.studentYearResult.findMany({
    where,
    include: {
      student: { select: { id: true, name: true, class: { select: { name: true, grade: true } } } },
    },
    orderBy: [{ createdAt: 'desc' }],
  });
  return rows.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: r.student.name,
    className: r.student.class?.name || '—',
    grade: r.student.class?.grade || null,
    year: r.year,
    avgYearScore: r.avgYearScore,
    classification: r.classification,
    conduct: r.conduct,
    achievements: Array.isArray(r.achievementsSnapshot) ? r.achievementsSnapshot : [],
    rankInGrade: r.rankInGrade,
    rankInSchool: r.rankInSchool,
    createdAt: r.createdAt,
  }));
}

module.exports = {
  createSemester,
  listSemesters,
  activateSemester,
  lockSemester,
  finalizeSemester,
  recalculateSemester,
  listSemesterResults,
  previewSemesterResults,
  listYearResults,
  buildSemesterSnapshotsFromEntries,
  classify,
  conductFromBehavior,
  isBehavioralScoreEntry,
};
