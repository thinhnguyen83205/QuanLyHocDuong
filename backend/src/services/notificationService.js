const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');
const { getIo } = require('../socket');

function senderDisplayName(sender) {
  if (!sender) return '';
  return sender.teacher?.name || sender.email || `User #${sender.id}`;
}

function formatNotification(row, currentUserId) {
  const read = Array.isArray(row.reads) && row.reads.some((r) => r.userId === currentUserId);
  return {
    id: row.id,
    classId: row.classId,
    title: row.title,
    message: row.message,
    senderUserId: row.senderUserId,
    senderName: senderDisplayName(row.sender),
    createdAt: row.createdAt.toISOString(),
    read,
  };
}

async function assertTeacherCanNotifyClass(userId, role, classId) {
  if (role === 'ADMIN' || role === 'BGH') return;

  if (role !== 'TEACHER') {
    throw new AppError('Chỉ giáo viên, BGH hoặc quản trị mới gửi được thông báo', 403);
  }

  const teacher = await prisma.teacher.findUnique({ where: { userId } });
  if (!teacher) {
    throw new AppError('Không tìm thấy hồ sơ giáo viên', 403);
  }

  const allowed = await prisma.class.findFirst({
    where: {
      id: classId,
      OR: [{ teacherId: teacher.id }, { schedules: { some: { teacherId: teacher.id } } }],
    },
    select: { id: true },
  });

  if (!allowed) {
    throw new AppError('Bạn không có quyền gửi thông báo tới lớp này', 403);
  }
}

/**
 * @param {number} userId
 * @param {string} role
 * @param {{ classId?: number }} query
 */
async function listNotifications(userId, role, query) {
  const classId = query.classId != null ? Number(query.classId) : NaN;

  if (role === 'STUDENT') {
    const stu = await prisma.student.findUnique({ where: { userId } });
    if (!stu?.classId) {
      return [];
    }
    const rows = await prisma.classNotification.findMany({
      where: { classId: stu.classId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        reads: { where: { userId } },
        sender: { select: { id: true, email: true, teacher: { select: { name: true } } } },
      },
    });
    return rows.map((r) => formatNotification(r, userId));
  }

  if (role === 'TEACHER' || role === 'ADMIN' || role === 'BGH' || role === 'STAFF' || role === 'ACCOUNTANT') {
    if (!Number.isInteger(classId) || classId < 1) {
      return [];
    }
    const rows = await prisma.classNotification.findMany({
      where: { classId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        reads: { where: { userId } },
        sender: { select: { id: true, email: true, teacher: { select: { name: true } } } },
      },
    });
    return rows.map((r) => formatNotification(r, userId));
  }

  return [];
}

async function unreadCount(userId, role) {
  if (role !== 'STUDENT') {
    return 0;
  }
  const stu = await prisma.student.findUnique({ where: { userId } });
  if (!stu?.classId) {
    return 0;
  }

  const count = await prisma.classNotification.count({
    where: {
      classId: stu.classId,
      reads: { none: { userId } },
    },
  });
  return count;
}

/**
 * @param {number} userId
 * @param {string} role
 * @param {{ classId: unknown, title: unknown, message: unknown }}
 */
async function createNotification(userId, role, body) {
  const classId = Number(body.classId);
  if (!Number.isInteger(classId) || classId < 1) {
    throw new AppError('classId không hợp lệ', 400);
  }

  const title = String(body.title || '').trim();
  const message = String(body.message || '').trim();
  if (!title) {
    throw new AppError('Tiêu đề bắt buộc', 400);
  }
  if (!message) {
    throw new AppError('Nội dung bắt buộc', 400);
  }

  await assertTeacherCanNotifyClass(userId, role, classId);

  const cls = await prisma.class.findUnique({ where: { id: classId } });
  if (!cls) {
    throw new AppError('Lớp không tồn tại', 404);
  }

  const row = await prisma.classNotification.create({
    data: {
      classId,
      title,
      message,
      senderUserId: userId,
    },
    include: {
      sender: { select: { id: true, email: true, teacher: { select: { name: true } } } },
    },
  });

  const payload = {
    id: row.id,
    classId: row.classId,
    title: row.title,
    message: row.message,
    senderUserId: row.senderUserId,
    senderName: senderDisplayName(row.sender),
    createdAt: row.createdAt.toISOString(),
    read: false,
  };

  const io = getIo();
  if (io) {
    io.to(`class:${classId}`).emit('notification:new', payload);
  }

  return payload;
}

async function markRead(userId, role, notificationId) {
  const nid = Number(notificationId);
  if (!Number.isInteger(nid) || nid < 1) {
    throw new AppError('ID thông báo không hợp lệ', 400);
  }

  const note = await prisma.classNotification.findUnique({
    where: { id: nid },
    select: { id: true, classId: true },
  });
  if (!note) {
    throw new AppError('Không tìm thấy thông báo', 404);
  }

  if (role === 'STUDENT') {
    const stu = await prisma.student.findUnique({ where: { userId } });
    if (!stu?.classId || stu.classId !== note.classId) {
      throw new AppError('Không có quyền', 403);
    }
  } else if (role === 'TEACHER' || role === 'ADMIN' || role === 'BGH') {
    /* cho phép đánh dấu đọc nếu cùng lớp được phép xem — đơn giản: chỉ học sinh dùng unread */
    throw new AppError('Chỉ học sinh đánh dấu đã đọc', 403);
  } else {
    throw new AppError('Không có quyền', 403);
  }

  await prisma.notificationRead.upsert({
    where: {
      notificationId_userId: { notificationId: nid, userId },
    },
    create: { notificationId: nid, userId },
    update: { readAt: new Date() },
  });

  return { ok: true, id: nid };
}

module.exports = {
  listNotifications,
  unreadCount,
  createNotification,
  markRead,
};
