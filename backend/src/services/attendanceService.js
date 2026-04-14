const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');
const { normalizeStudentCode } = require('../utils/codes');

function parseDateOnly(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
  if (!m) {
    throw new AppError('date không hợp lệ (dùng YYYY-MM-DD)', 400);
  }
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const da = Number(m[3]);
  return new Date(Date.UTC(y, mo, da));
}

function statusFromApi(s) {
  const v = String(s || '').toLowerCase();
  if (v === 'present') return 'PRESENT';
  if (v === 'absent') return 'ABSENT';
  return null;
}

function statusToApi(e) {
  return e === 'PRESENT' ? 'present' : 'absent';
}

function markedByDisplayName(user) {
  if (!user) return null;
  return user.teacher?.name || user.email || `User #${user.id}`;
}

function todayUtcDateString() {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * @param {string|number} classId
 * @param {string} [dateStr] YYYY-MM-DD, default today UTC
 */
async function listAttendanceByClassAndDate(classId, dateStr) {
  const cid = Number(classId);
  if (!Number.isInteger(cid) || cid < 1) {
    throw new AppError('classId không hợp lệ', 400);
  }

  const resolvedDate = dateStr ? parseDateOnly(dateStr) : parseDateOnly(todayUtcDateString());

  const cls = await prisma.class.findUnique({
    where: { id: cid },
    include: {
      students: { orderBy: { name: 'asc' } },
    },
  });

  if (!cls) {
    throw new AppError('Không tìm thấy lớp', 404);
  }

  const studentIds = cls.students.map((s) => s.id);
  if (studentIds.length === 0) {
    return {
      classId: cid,
      date: resolvedDate.toISOString().slice(0, 10),
      totalStudents: 0,
      presentCount: 0,
      absentCount: 0,
      unmarkedCount: 0,
      rows: [],
    };
  }

  const attendances = await prisma.attendance.findMany({
    where: {
      studentId: { in: studentIds },
      date: resolvedDate,
    },
    include: {
      markedBy: {
        select: {
          id: true,
          email: true,
          teacher: { select: { name: true } },
        },
      },
    },
  });

  const map = new Map(attendances.map((a) => [a.studentId, a]));

  const rows = cls.students.map((s) => {
    const att = map.get(s.id);
    return {
      studentId: s.id,
      studentName: s.name,
      status: att ? statusToApi(att.status) : null,
      markedByName: att ? markedByDisplayName(att.markedBy) : null,
      markedAt: att?.markedAt ? att.markedAt.toISOString() : null,
    };
  });

  let presentCount = 0;
  let absentCount = 0;
  let unmarkedCount = 0;
  for (const r of rows) {
    if (r.status === 'present') presentCount += 1;
    else if (r.status === 'absent') absentCount += 1;
    else unmarkedCount += 1;
  }

  return {
    classId: cid,
    date: resolvedDate.toISOString().slice(0, 10),
    totalStudents: rows.length,
    presentCount,
    absentCount,
    unmarkedCount,
    rows,
  };
}

/**
 * @param {{ studentId: number, date: string, status: string }} body
 * @param {number} markedByUserId — user đang đăng nhập (TEACHER), từ middleware
 */
async function upsertAttendance(body, markedByUserId) {
  const studentId = Number(body.studentId);
  if (!Number.isInteger(studentId) || studentId < 1) {
    throw new AppError('studentId không hợp lệ', 400);
  }

  const uid = Number(markedByUserId);
  if (!Number.isInteger(uid) || uid < 1) {
    throw new AppError('Người dùng không hợp lệ', 400);
  }

  const status = statusFromApi(body.status);
  if (!status) {
    throw new AppError('status phải là "present" hoặc "absent"', 400);
  }

  const date = parseDateOnly(body.date);

  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) {
    throw new AppError('Không tìm thấy học sinh', 404);
  }

  const now = new Date();

  const row = await prisma.attendance.upsert({
    where: {
      studentId_date: { studentId, date },
    },
    create: {
      studentId,
      date,
      status,
      markedByUserId: uid,
      markedAt: now,
    },
    update: {
      status,
      markedByUserId: uid,
      markedAt: now,
    },
  });

  const full = await prisma.attendance.findUnique({
    where: { id: row.id },
    include: {
      markedBy: {
        select: {
          id: true,
          email: true,
          teacher: { select: { name: true } },
        },
      },
    },
  });

  return {
    id: row.id,
    studentId: row.studentId,
    date: row.date.toISOString().slice(0, 10),
    status: statusToApi(row.status),
    markedByName: full ? markedByDisplayName(full.markedBy) : null,
    markedAt: full?.markedAt ? full.markedAt.toISOString() : null,
  };
}

/**
 * Quét QR / nhập mã học sinh → điểm danh có mặt.
 * @param {{ studentCode: string, date?: string }} body
 * @param {number} markedByUserId
 */
async function markPresentByStudentCode(body, markedByUserId) {
  const code = normalizeStudentCode(body?.studentCode);
  if (!code) {
    throw new AppError('Thiếu mã học sinh', 400);
  }

  const student = await prisma.student.findUnique({
    where: { studentCode: code },
    select: { id: true, name: true, studentCode: true },
  });
  if (!student) {
    throw new AppError('Không tìm thấy học sinh với mã này', 404);
  }

  const dateStr = body?.date && String(body.date).trim() !== '' ? String(body.date) : todayUtcDateString();

  const row = await upsertAttendance(
    {
      studentId: student.id,
      date: dateStr,
      status: 'present',
    },
    markedByUserId,
  );

  return {
    ...row,
    studentName: student.name,
    studentCode: student.studentCode,
  };
}

module.exports = {
  listAttendanceByClassAndDate,
  upsertAttendance,
  markPresentByStudentCode,
  parseDateOnly,
  todayUtcDateString,
};
