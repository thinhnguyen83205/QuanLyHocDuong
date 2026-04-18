const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');
const { writeAuditLog } = require('./auditLogService');

/** @param {string} s */
function parseDateOnlyUtc(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  return new Date(Date.UTC(y, mo, d));
}

/** @param {Date} start @param {Date} end */
function eachUtcDateInclusive(start, end) {
  const t0 = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const t1 = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  const out = [];
  for (let t = t0; t <= t1; t += 86400000) {
    out.push(new Date(t));
  }
  return out;
}

/**
 * @param {number} parentId
 * @param {number} studentId
 */
async function assertParentLinked(parentId, studentId) {
  const link = await prisma.parentStudent.findFirst({
    where: { parentId, studentId },
  });
  if (!link) {
    throw new AppError('Phụ huynh không được liên kết với học sinh này', 403);
  }
}

/**
 * @param {number} teacherUserId
 * @param {import('@prisma/client').Student} student
 */
async function assertHomeroomTeacher(teacherUserId, student) {
  if (!student.classId) {
    throw new AppError('Học sinh chưa có lớp — không duyệt đơn bằng quyền GVCN', 403);
  }
  const cls = await prisma.class.findUnique({
    where: { id: student.classId },
    include: { teacher: { select: { userId: true } } },
  });
  if (!cls?.teacher || cls.teacher.userId !== teacherUserId) {
    throw new AppError('Chỉ GVCN lớp của học sinh hoặc Admin mới duyệt được đơn này', 403);
  }
}

/**
 * @param {import('express').Request} req
 * @param {{ studentId: number, startDate: string, endDate?: string|null, session?: string|null, reason: string }} body
 */
async function createLeaveRequest(req, body) {
  const parent = await prisma.parent.findUnique({ where: { userId: req.user.id } });
  if (!parent) {
    throw new AppError('Không tìm thấy hồ sơ phụ huynh', 404);
  }
  const studentId = Number(body.studentId);
  if (!Number.isInteger(studentId) || studentId < 1) {
    throw new AppError('studentId không hợp lệ', 400);
  }
  await assertParentLinked(parent.id, studentId);

  const start = parseDateOnlyUtc(body.startDate);
  if (!start) {
    throw new AppError('startDate cần định dạng YYYY-MM-DD', 400);
  }
  let end = body.endDate != null && String(body.endDate).trim() !== '' ? parseDateOnlyUtc(String(body.endDate)) : null;
  if (body.endDate != null && String(body.endDate).trim() !== '' && !end) {
    throw new AppError('endDate không hợp lệ (YYYY-MM-DD)', 400);
  }
  if (!end) end = start;
  if (end.getTime() < start.getTime()) {
    throw new AppError('endDate không được trước startDate', 400);
  }

  const reason = String(body.reason || '').trim();
  if (reason.length < 3) {
    throw new AppError('Lý do nghỉ cần ít nhất 3 ký tự', 400);
  }

  const session =
    body.session != null && String(body.session).trim() !== '' ? String(body.session).trim().slice(0, 32) : null;

  const row = await prisma.leaveRequest.create({
    data: {
      studentId,
      parentId: parent.id,
      startDate: start,
      endDate: end,
      session,
      reason,
      status: 'PENDING',
    },
  });

  await writeAuditLog({
    userId: req.user.id,
    action: 'LEAVE_REQUEST_CREATE',
    entity: 'LeaveRequest',
    entityId: row.id,
    newValue: { studentId, startDate: body.startDate, endDate: body.endDate || null },
    req,
  });

  return row;
}

/**
 * @param {import('express').Request} req
 * @param {{ status?: string }} query
 */
async function listLeaveRequests(req, query) {
  const statusRaw = query.status != null ? String(query.status).toUpperCase() : '';
  const status =
    statusRaw === 'PENDING' || statusRaw === 'APPROVED' || statusRaw === 'REJECTED' ? statusRaw : undefined;

  if (req.user.role === 'PARENT') {
    const parent = await prisma.parent.findUnique({ where: { userId: req.user.id } });
    if (!parent) return [];
    return prisma.leaveRequest.findMany({
      where: { parentId: parent.id, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      include: {
        student: { select: { id: true, name: true, studentCode: true, classId: true } },
      },
    });
  }

  if (['ADMIN', 'BGH', 'STAFF', 'ACCOUNTANT'].includes(req.user.role)) {
    return prisma.leaveRequest.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      include: {
        student: { select: { id: true, name: true, studentCode: true, classId: true } },
        parent: { select: { id: true, fullName: true, phone: true, user: { select: { email: true } } } },
      },
    });
  }

  if (req.user.role === 'TEACHER') {
    const teacher = await prisma.teacher.findUnique({
      where: { userId: req.user.id },
      select: { id: true },
    });
    if (!teacher) return [];
    const homeroomClasses = await prisma.class.findMany({
      where: { teacherId: teacher.id },
      select: { id: true },
    });
    const classIds = homeroomClasses.map((c) => c.id);
    if (classIds.length === 0) return [];
    return prisma.leaveRequest.findMany({
      where: {
        student: { classId: { in: classIds } },
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        student: { select: { id: true, name: true, studentCode: true, classId: true } },
        parent: { select: { id: true, fullName: true, phone: true, user: { select: { email: true } } } },
      },
    });
  }

  return [];
}

/**
 * @param {number} leaveId
 * @param {import('express').Request} req
 * @param {{ status: 'APPROVED'|'REJECTED', rejectNote?: string|null }} body
 */
async function reviewLeaveRequest(leaveId, req, body) {
  const status = String(body.status || '').toUpperCase();
  if (status !== 'APPROVED' && status !== 'REJECTED') {
    throw new AppError('status phải là APPROVED hoặc REJECTED', 400);
  }

  const leave = await prisma.leaveRequest.findUnique({
    where: { id: leaveId },
    include: { student: true },
  });
  if (!leave) {
    throw new AppError('Không tìm thấy đơn', 404);
  }
  if (leave.status !== 'PENDING') {
    throw new AppError('Đơn đã được xử lý', 400);
  }

  if (req.user.role === 'TEACHER') {
    await assertHomeroomTeacher(req.user.id, leave.student);
  } else if (req.user.role !== 'ADMIN' && req.user.role !== 'BGH') {
    throw new AppError('Không có quyền duyệt', 403);
  }

  const rejectNote =
    status === 'REJECTED' && body.rejectNote != null && String(body.rejectNote).trim() !== ''
      ? String(body.rejectNote).trim().slice(0, 500)
      : null;

  if (status === 'APPROVED') {
    if (!leave.student.classId) {
      throw new AppError('Học sinh chưa được xếp lớp — không ghi điểm danh nghỉ có phép tự động', 400);
    }
    const classId = leave.student.classId;
    const endDate = leave.endDate || leave.startDate;
    const days = eachUtcDateInclusive(leave.startDate, endDate);
    const reasonText = `Nghỉ có phép (đơn #${leave.id})`;

    await prisma.$transaction(async (tx) => {
      await tx.leaveRequest.update({
        where: { id: leaveId },
        data: {
          status: 'APPROVED',
          reviewedByUserId: req.user.id,
          reviewedAt: new Date(),
          rejectNote: null,
        },
      });
      for (const d of days) {
        await tx.attendance.upsert({
          where: { studentId_date: { studentId: leave.studentId, date: d } },
          create: {
            studentId: leave.studentId,
            classId,
            date: d,
            status: 'ABSENT_PERMIT',
            reason: reasonText,
            createdByTeacherId: null,
          },
          update: {
            status: 'ABSENT_PERMIT',
            reason: reasonText,
            createdByTeacherId: null,
          },
        });
      }
    });
  } else {
    await prisma.leaveRequest.update({
      where: { id: leaveId },
      data: {
        status: 'REJECTED',
        reviewedByUserId: req.user.id,
        reviewedAt: new Date(),
        rejectNote,
      },
    });
  }

  await writeAuditLog({
    userId: req.user.id,
    action: 'LEAVE_REQUEST_REVIEW',
    entity: 'LeaveRequest',
    entityId: leaveId,
    newValue: { status, rejectNote: status === 'REJECTED' ? rejectNote : null },
    req,
  });

  try {
    const { emitToUser, getIo } = require('../socket');
    const p = await prisma.parent.findUnique({ where: { id: leave.parentId }, select: { userId: true } });
    if (p) {
      const payload = { leaveId, status };
      emitToUser(p.userId, 'leave:updated', payload);
      const io = getIo();
      if (io) io.to(`parent:${p.userId}`).emit('leave:updated', payload);
    }
  } catch {
    /* ignore socket */
  }

  return prisma.leaveRequest.findUnique({
    where: { id: leaveId },
    include: {
      student: { select: { id: true, name: true, studentCode: true } },
      parent: { select: { id: true, fullName: true } },
    },
  });
}

module.exports = {
  createLeaveRequest,
  listLeaveRequests,
  reviewLeaveRequest,
  parseDateOnlyUtc,
};
