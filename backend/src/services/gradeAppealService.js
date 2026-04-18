const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');
const { writeAuditLog } = require('./auditLogService');
const { emitToUser } = require('../socket');

async function assertParentOwnsStudent(parentUserId, studentId) {
  const parent = await prisma.parent.findUnique({ where: { userId: parentUserId } });
  if (!parent) {
    throw new AppError('Không tìm thấy phụ huynh', 404);
  }
  const link = await prisma.parentStudent.findFirst({
    where: { parentId: parent.id, studentId },
  });
  if (!link) {
    throw new AppError('Không được phép với học sinh này', 403);
  }
}

/**
 * Người cần nhận socket khi có đơn mới: GVCN lớp HS, GV chấm, ADMIN/BGH.
 * @param {import('@prisma/client').ScoreEntry & { student?: { classId: number | null } }} entry
 */
async function notifyStakeholdersNewAppeal(entry, appealId) {
  const ids = new Set();
  const leaders = await prisma.user.findMany({
    where: { role: { name: { in: ['ADMIN', 'BGH'] } } },
    select: { id: true },
    take: 100,
  });
  for (const u of leaders) ids.add(u.id);

  if (entry.evaluatorTeacherId) {
    const ev = await prisma.teacher.findUnique({
      where: { id: entry.evaluatorTeacherId },
      select: { userId: true },
    });
    if (ev) ids.add(ev.userId);
  }

  const stu = await prisma.student.findUnique({
    where: { id: entry.studentId },
    select: { classId: true },
  });
  if (stu?.classId) {
    const cls = await prisma.class.findUnique({
      where: { id: stu.classId },
      include: { teacher: { select: { userId: true } } },
    });
    if (cls?.teacher?.userId) ids.add(cls.teacher.userId);
  }

  const payload = { id: appealId, scoreEntryId: entry.id };
  for (const uid of ids) {
    emitToUser(uid, 'grade-appeal:new', payload);
  }
}

/**
 * @param {import('express').Request} req
 * @param {{ scoreEntryId: number, reason: string }} body
 */
async function createAppeal(req, body) {
  const scoreEntryId = Number(body.scoreEntryId);
  const reason = String(body.reason || '').trim();
  if (!Number.isInteger(scoreEntryId) || scoreEntryId < 1) {
    throw new AppError('scoreEntryId không hợp lệ', 400);
  }
  if (reason.length < 5) {
    throw new AppError('Lý do phúc khảo cần ít nhất 5 ký tự', 400);
  }

  const entry = await prisma.scoreEntry.findUnique({
    where: { id: scoreEntryId },
    include: { student: true },
  });
  if (!entry) {
    throw new AppError('Không tìm thấy bản ghi điểm', 404);
  }

  const { role } = req.user;
  if (role === 'STUDENT') {
    const stu = await prisma.student.findUnique({ where: { userId: req.user.id } });
    if (!stu || stu.id !== entry.studentId) {
      throw new AppError('Chỉ được phúc khảo điểm của chính mình', 403);
    }
  } else if (role === 'PARENT') {
    await assertParentOwnsStudent(req.user.id, entry.studentId);
  } else {
    throw new AppError('Chỉ học sinh hoặc phụ huynh được gửi phúc khảo', 403);
  }

  const pending = await prisma.gradeAppeal.findFirst({
    where: { scoreEntryId, status: 'PENDING' },
  });
  if (pending) {
    throw new AppError('Đã có đơn phúc khảo đang chờ cho bản ghi này', 400);
  }

  const row = await prisma.gradeAppeal.create({
    data: {
      scoreEntryId,
      requesterUserId: req.user.id,
      reason,
      status: 'PENDING',
    },
  });

  await notifyStakeholdersNewAppeal(entry, row.id);
  emitToUser(req.user.id, 'grade-appeal:new', { id: row.id, scoreEntryId });

  await writeAuditLog({
    userId: req.user.id,
    action: 'GRADE_APPEAL_CREATE',
    entity: 'GradeAppeal',
    entityId: row.id,
    newValue: { scoreEntryId },
    req,
  });

  return prisma.gradeAppeal.findUnique({
    where: { id: row.id },
    include: {
      scoreEntry: {
        select: {
          id: true,
          scoreValue: true,
          scoreType: true,
          academicYear: true,
          subjectId: true,
          studentId: true,
        },
      },
    },
  });
}

/**
 * @param {import('express').Request} req
 * @param {{ status?: string }} query
 */
async function listAppeals(req, query) {
  const st = query.status != null ? String(query.status).toUpperCase() : '';
  const statusFilter = st === 'PENDING' || st === 'APPROVED' || st === 'REJECTED' ? st : undefined;
  const whereExtra = statusFilter ? { status: statusFilter } : {};

  if (req.user.role === 'STUDENT') {
    const stu = await prisma.student.findUnique({ where: { userId: req.user.id } });
    if (!stu) return [];
    return prisma.gradeAppeal.findMany({
      where: { ...whereExtra, scoreEntry: { studentId: stu.id } },
      orderBy: { createdAt: 'desc' },
      include: {
        scoreEntry: {
          select: {
            id: true,
            scoreValue: true,
            scoreType: true,
            academicYear: true,
            subjectId: true,
            studentId: true,
          },
        },
      },
    });
  }

  if (req.user.role === 'PARENT') {
    const parent = await prisma.parent.findUnique({
      where: { userId: req.user.id },
      include: { students: { select: { studentId: true } } },
    });
    if (!parent?.students.length) return [];
    const sids = parent.students.map((x) => x.studentId);
    return prisma.gradeAppeal.findMany({
      where: { ...whereExtra, scoreEntry: { studentId: { in: sids } } },
      orderBy: { createdAt: 'desc' },
      include: {
        scoreEntry: {
          select: {
            id: true,
            scoreValue: true,
            scoreType: true,
            academicYear: true,
            subjectId: true,
            studentId: true,
          },
        },
      },
    });
  }

  if (req.user.role === 'ADMIN' || req.user.role === 'BGH') {
    return prisma.gradeAppeal.findMany({
      where: whereExtra,
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        requester: { select: { id: true, email: true } },
        scoreEntry: {
          select: {
            id: true,
            scoreValue: true,
            scoreType: true,
            academicYear: true,
            subjectId: true,
            studentId: true,
            evaluatorTeacherId: true,
          },
        },
      },
    });
  }

  if (req.user.role === 'TEACHER') {
    const teacher = await prisma.teacher.findUnique({ where: { userId: req.user.id } });
    if (!teacher) return [];
    const homeroom = await prisma.class.findMany({
      where: { teacherId: teacher.id },
      select: { id: true },
    });
    const homeroomIds = new Set(homeroom.map((c) => c.id));
    const rows = await prisma.gradeAppeal.findMany({
      where: whereExtra,
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        requester: { select: { id: true, email: true } },
        scoreEntry: {
          include: {
            student: { select: { id: true, name: true, classId: true } },
          },
        },
      },
    });
    return rows.filter((a) => {
      const ev = a.scoreEntry.evaluatorTeacherId === teacher.id;
      const hr = a.scoreEntry.student?.classId != null && homeroomIds.has(a.scoreEntry.student.classId);
      return ev || hr;
    });
  }

  return [];
}

/**
 * @param {number} appealId
 * @param {import('express').Request} req
 * @param {{ status: 'APPROVED'|'REJECTED', reviewNote?: string|null, adjustedScore?: number|null }} body
 */
async function reviewAppeal(appealId, req, body) {
  const status = String(body.status || '').toUpperCase();
  if (status !== 'APPROVED' && status !== 'REJECTED') {
    throw new AppError('status phải là APPROVED hoặc REJECTED', 400);
  }

  const appeal = await prisma.gradeAppeal.findUnique({
    where: { id: appealId },
    include: {
      scoreEntry: {
        include: {
          student: { select: { id: true, name: true, classId: true } },
        },
      },
    },
  });
  if (!appeal) {
    throw new AppError('Không tìm thấy đơn', 404);
  }
  if (appeal.status !== 'PENDING') {
    throw new AppError('Đơn đã được xử lý', 400);
  }

  const role = req.user.role;
  let allowed = role === 'ADMIN' || role === 'BGH';
  if (!allowed && role === 'TEACHER') {
    const teacher = await prisma.teacher.findUnique({ where: { userId: req.user.id } });
    if (teacher) {
      if (appeal.scoreEntry.evaluatorTeacherId === teacher.id) {
        allowed = true;
      } else if (appeal.scoreEntry.student?.classId) {
        const cls = await prisma.class.findFirst({
          where: { id: appeal.scoreEntry.student.classId, teacherId: teacher.id },
        });
        if (cls) allowed = true;
      }
    }
  }
  if (!allowed) {
    throw new AppError('Không có quyền xử lý đơn này', 403);
  }

  const reviewNote =
    body.reviewNote != null && String(body.reviewNote).trim() !== ''
      ? String(body.reviewNote).trim().slice(0, 1000)
      : null;

  let adjustedScore = null;
  if (status === 'APPROVED' && body.adjustedScore != null && body.adjustedScore !== '') {
    const n = Number(body.adjustedScore);
    if (!Number.isFinite(n)) {
      throw new AppError('adjustedScore không hợp lệ', 400);
    }
    adjustedScore = n;
  }

  await prisma.$transaction(async (tx) => {
    await tx.gradeAppeal.update({
      where: { id: appealId },
      data: {
        status,
        reviewedByUserId: req.user.id,
        reviewedAt: new Date(),
        reviewNote,
        adjustedScore: status === 'APPROVED' ? adjustedScore : null,
      },
    });
    if (status === 'APPROVED' && adjustedScore != null) {
      await tx.scoreEntry.update({
        where: { id: appeal.scoreEntryId },
        data: { scoreValue: adjustedScore },
      });
    }
  });

  await writeAuditLog({
    userId: req.user.id,
    action: 'GRADE_APPEAL_REVIEW',
    entity: 'GradeAppeal',
    entityId: appealId,
    newValue: { status, adjustedScore },
    req,
  });

  const updated = await prisma.gradeAppeal.findUnique({
    where: { id: appealId },
    include: {
      scoreEntry: {
        select: {
          id: true,
          scoreValue: true,
          scoreType: true,
          academicYear: true,
          subjectId: true,
          studentId: true,
        },
      },
    },
  });

  emitToUser(appeal.requesterUserId, 'grade-appeal:updated', {
    id: appealId,
    status,
    scoreEntryId: appeal.scoreEntryId,
  });

  return updated;
}

module.exports = {
  createAppeal,
  listAppeals,
  reviewAppeal,
};
