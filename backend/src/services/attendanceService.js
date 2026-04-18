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
  if (v === 'absent_permit' || v === 'absent-permit') return 'ABSENT_PERMIT';
  return null;
}

function statusToApi(e) {
  if (e === 'PRESENT') return 'present';
  if (e === 'ABSENT_PERMIT') return 'absent_permit';
  return 'absent';
}

async function resolveTeacherByUserId(userId) {
  const teacher = await prisma.teacher.findUnique({
    where: { userId },
    select: { id: true, name: true },
  });
  if (!teacher) {
    throw new AppError('Không tìm thấy hồ sơ giáo viên cho tài khoản hiện tại', 403);
  }
  return teacher;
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
      absentPermitCount: 0,
      unmarkedCount: 0,
      rows: [],
    };
  }

  const attendances = await prisma.attendance.findMany({
    where: {
      classId: cid,
      studentId: { in: studentIds },
      date: resolvedDate,
    },
    include: {
      createdByTeacher: {
        select: {
          id: true,
          name: true,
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
      createdByName: att?.createdByTeacher?.name || null,
      createdAt: att?.createdAt ? att.createdAt.toISOString() : null,
      reason: att?.reason || null,
    };
  });

  let presentCount = 0;
  let absentCount = 0;
  let absentPermitCount = 0;
  let unmarkedCount = 0;
  for (const r of rows) {
    if (r.status === 'present') presentCount += 1;
    else if (r.status === 'absent_permit') absentPermitCount += 1;
    else if (r.status === 'absent') absentCount += 1;
    else unmarkedCount += 1;
  }

  return {
    classId: cid,
    date: resolvedDate.toISOString().slice(0, 10),
    totalStudents: rows.length,
    presentCount,
    absentCount,
    absentPermitCount,
    unmarkedCount,
    rows,
  };
}

/**
 * @param {{ studentId: number, classId: number, date: string, status: string, reason?: string }} body
 * @param {number} actorUserId — user đang đăng nhập (TEACHER), từ middleware
 */
async function createAttendance(body, actorUserId) {
  const studentId = Number(body.studentId);
  if (!Number.isInteger(studentId) || studentId < 1) {
    throw new AppError('studentId không hợp lệ', 400);
  }

  const classId = Number(body.classId);
  if (!Number.isInteger(classId) || classId < 1) {
    throw new AppError('classId không hợp lệ', 400);
  }

  const uid = Number(actorUserId);
  if (!Number.isInteger(uid) || uid < 1) {
    throw new AppError('Người dùng không hợp lệ', 400);
  }

  const status = statusFromApi(body.status);
  if (!status) {
    throw new AppError('status phải là "present", "absent" hoặc "absent_permit"', 400);
  }
  if (status === 'ABSENT_PERMIT') {
    const rs = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (rs.length < 2) {
      throw new AppError('Nghỉ có phép cần ghi rõ lý do (reason)', 400);
    }
  }

  const date = parseDateOnly(body.date);

  const [student, cls, teacher] = await Promise.all([
    prisma.student.findUnique({ where: { id: studentId } }),
    prisma.class.findUnique({ where: { id: classId }, select: { id: true } }),
    resolveTeacherByUserId(uid),
  ]);

  if (!student) {
    throw new AppError('Không tìm thấy học sinh', 404);
  }
  if (!cls) {
    throw new AppError('Không tìm thấy lớp', 404);
  }
  if (student.classId !== classId) {
    throw new AppError('Học sinh không thuộc lớp đã chọn', 400);
  }

  const existed = await prisma.attendance.findUnique({
    where: {
      studentId_date: { studentId, date },
    },
    select: { id: true },
  });
  if (existed) {
    throw new AppError('Điểm danh đã tồn tại, không thể sửa bản ghi này.', 409);
  }

  const row = await prisma.attendance.create({
    create: {
      studentId,
      classId,
      date,
      status,
      createdByTeacherId: teacher.id,
      reason: typeof body.reason === 'string' && body.reason.trim() !== '' ? body.reason.trim() : null,
    },
  });

  const full = await prisma.attendance.findUnique({
    where: { id: row.id },
    include: {
      createdByTeacher: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  const out = {
    id: row.id,
    studentId: row.studentId,
    classId: row.classId,
    date: row.date.toISOString().slice(0, 10),
    status: statusToApi(row.status),
    reason: row.reason,
    createdBy: row.createdByTeacherId,
    createdByName: full?.createdByTeacher?.name || null,
    createdAt: row.createdAt.toISOString(),
  };

  try {
    const { getIo } = require('../socket');
    const io = getIo();
    if (io) {
      io.to(`class:${row.classId}`).emit('attendance:updated', {
        classId: row.classId,
        studentId: row.studentId,
        date: out.date,
        status: out.status,
      });
    }
  } catch {
    /* ignore */
  }

  return out;
}

/**
 * Quét QR / nhập mã học sinh → điểm danh có mặt.
 * @param {{ studentCode: string, date?: string }} body
 * @param {number} actorUserId
 */
async function markPresentByStudentCode(body, actorUserId) {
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
  if (!student.classId) {
    throw new AppError('Học sinh chưa được gán lớp', 400);
  }

  const dateStr = body?.date && String(body.date).trim() !== '' ? String(body.date) : todayUtcDateString();

  const row = await createAttendance(
    {
      studentId: student.id,
      classId: student.classId,
      date: dateStr,
      status: 'present',
      reason: body?.reason,
    },
    actorUserId,
  );

  return {
    ...row,
    studentName: student.name,
    studentCode: student.studentCode,
  };
}

module.exports = {
  listAttendanceByClassAndDate,
  createAttendance,
  markPresentByStudentCode,
  parseDateOnly,
  todayUtcDateString,
};
