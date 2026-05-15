const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');
const { getIo } = require('../socket');

/** Nhãn người gửi: GV dùng tên hồ sơ; quản trị/BGH/văn phòng không có Teacher vẫn đọc được vai trò. */
function senderDisplayName(sender) {
  if (!sender) return '';
  const roleName = sender.role?.name;
  const teacherName = typeof sender.teacher?.name === 'string' ? sender.teacher.name.trim() : '';
  if (roleName === 'TEACHER') {
    return teacherName || sender.email || `User #${sender.id}`;
  }
  if (teacherName) return teacherName;
  if (roleName === 'ADMIN') return 'Quản trị';
  if (roleName === 'BGH') return 'Ban giám hiệu';
  if (roleName === 'STAFF') return 'Văn phòng';
  if (roleName === 'ACCOUNTANT') return 'Kế toán';
  return sender.email || `User #${sender.id}`;
}

function formatNotification(row, currentUserId) {
  const read = Array.isArray(row.reads) && row.reads.some((r) => r.userId === currentUserId);
  return {
    scope: 'class',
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

/**
 * @param {*} row
 * @param {number} currentUserId
 * @param {string} role
 */
function formatSchoolWideNotification(row, currentUserId, role) {
  const readFromDb = Array.isArray(row.reads) && row.reads.some((r) => r.userId === currentUserId);
  const read = role === 'STUDENT' ? readFromDb : true;
  return {
    scope: 'school',
    id: row.id,
    title: row.title,
    message: row.message,
    senderUserId: row.senderUserId,
    senderName: senderDisplayName(row.sender),
    createdAt: row.createdAt.toISOString(),
    read,
  };
}

/**
 * Thông báo lớp gần đây cho Tổng quan (phạm vi theo vai trò).
 * @param {number} userId
 * @param {string} role
 * @param {{ limit?: unknown }} [opts]
 */
async function listDashboardNotifications(userId, role, opts = {}) {
  let take = Number(opts.limit);
  if (!Number.isInteger(take) || take < 1) take = 25;
  if (take > 50) take = 50;

  const mapRow = (row) => ({
    ...formatNotification(row, userId),
    className: row.class?.name?.trim() ? row.class.name : '—',
  });

  if (role === 'STUDENT') {
    const stu = await prisma.student.findUnique({ where: { userId }, select: { classId: true } });
    if (!stu?.classId) return [];
    const rows = await prisma.classNotification.findMany({
      where: { classId: stu.classId },
      orderBy: { createdAt: 'desc' },
      take,
      include: {
        reads: { where: { userId } },
        sender: {
          select: {
            id: true,
            email: true,
            role: { select: { name: true } },
            teacher: { select: { name: true } },
          },
        },
        class: { select: { name: true } },
      },
    });
    return rows.map(mapRow);
  }

  if (role === 'ADMIN' || role === 'BGH' || role === 'STAFF' || role === 'ACCOUNTANT') {
    const rows = await prisma.classNotification.findMany({
      orderBy: { createdAt: 'desc' },
      take,
      include: {
        reads: { where: { userId } },
        sender: {
          select: {
            id: true,
            email: true,
            role: { select: { name: true } },
            teacher: { select: { name: true } },
          },
        },
        class: { select: { name: true } },
      },
    });
    return rows.map(mapRow);
  }

  if (role === 'TEACHER') {
    const teacher = await prisma.teacher.findUnique({ where: { userId }, select: { id: true } });
    if (!teacher) return [];
    const classes = await prisma.class.findMany({
      where: {
        OR: [{ teacherId: teacher.id }, { schedules: { some: { teacherId: teacher.id } } }],
      },
      select: { id: true },
    });
    const ids = classes.map((c) => c.id);
    if (ids.length === 0) return [];
    const rows = await prisma.classNotification.findMany({
      where: { classId: { in: ids } },
      orderBy: { createdAt: 'desc' },
      take,
      include: {
        reads: { where: { userId } },
        sender: {
          select: {
            id: true,
            email: true,
            role: { select: { name: true } },
            teacher: { select: { name: true } },
          },
        },
        class: { select: { name: true } },
      },
    });
    return rows.map(mapRow);
  }

  return [];
}

/**
 * Thông báo toàn trường gần đây cho Tổng quan (mọi vai trò xem cùng danh sách; HS có trạng thái đã đọc).
 * @param {number} userId
 * @param {string} role
 * @param {{ limit?: unknown }} [opts]
 */
async function listDashboardSchoolWideNotifications(userId, role, opts = {}) {
  let take = Number(opts.limit);
  if (!Number.isInteger(take) || take < 1) take = 25;
  if (take > 50) take = 50;

  const rows = await prisma.schoolWideNotification.findMany({
    orderBy: { createdAt: 'desc' },
    take,
    include: {
      reads: { where: { userId } },
      sender: {
        select: {
          id: true,
          email: true,
          role: { select: { name: true } },
          teacher: { select: { name: true } },
        },
      },
    },
  });

  return rows.map((row) => ({
    ...formatSchoolWideNotification(row, userId, role),
    className: 'Toàn trường',
  }));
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
      const schoolRows = await prisma.schoolWideNotification.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          reads: { where: { userId } },
          sender: {
            select: {
              id: true,
              email: true,
              role: { select: { name: true } },
              teacher: { select: { name: true } },
            },
          },
        },
      });
      return schoolRows.map((r) => formatSchoolWideNotification(r, userId, role));
    }
    const [classRows, schoolRows] = await Promise.all([
      prisma.classNotification.findMany({
        where: { classId: stu.classId },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          reads: { where: { userId } },
          sender: {
            select: {
              id: true,
              email: true,
              role: { select: { name: true } },
              teacher: { select: { name: true } },
            },
          },
        },
      }),
      prisma.schoolWideNotification.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          reads: { where: { userId } },
          sender: {
            select: {
              id: true,
              email: true,
              role: { select: { name: true } },
              teacher: { select: { name: true } },
            },
          },
        },
      }),
    ]);
    const merged = [
      ...classRows.map((r) => formatNotification(r, userId)),
      ...schoolRows.map((r) => formatSchoolWideNotification(r, userId, role)),
    ];
    merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return merged.slice(0, 100);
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
        sender: {
          select: {
            id: true,
            email: true,
            role: { select: { name: true } },
            teacher: { select: { name: true } },
          },
        },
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
    const schoolOnly = await prisma.schoolWideNotification.count({
      where: { reads: { none: { userId } } },
    });
    return schoolOnly;
  }

  const [classUnread, schoolUnread] = await Promise.all([
    prisma.classNotification.count({
      where: {
        classId: stu.classId,
        reads: { none: { userId } },
      },
    }),
    prisma.schoolWideNotification.count({
      where: { reads: { none: { userId } } },
    }),
  ]);
  return classUnread + schoolUnread;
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
      sender: {
        select: {
          id: true,
          email: true,
          role: { select: { name: true } },
          teacher: { select: { name: true } },
        },
      },
    },
  });

  const payload = {
    scope: 'class',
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

/**
 * Xóa thông báo lớp (Admin/BGH: mọi tin; GV: tin do mình gửi hoặc GVCN lớp đó).
 * @param {number} userId
 * @param {string} role
 * @param {string|number} notificationId
 */
async function deleteNotification(userId, role, notificationId) {
  const nid = Number(notificationId);
  if (!Number.isInteger(nid) || nid < 1) {
    throw new AppError('ID thông báo không hợp lệ', 400);
  }

  const note = await prisma.classNotification.findUnique({
    where: { id: nid },
    select: {
      id: true,
      classId: true,
      senderUserId: true,
      class: { select: { teacherId: true } },
    },
  });
  if (!note) {
    throw new AppError('Không tìm thấy thông báo', 404);
  }

  if (role === 'ADMIN' || role === 'BGH') {
    await prisma.classNotification.delete({ where: { id: nid } });
    emitNotificationDeleted(note.classId, nid);
    return { ok: true, id: nid };
  }

  if (role !== 'TEACHER') {
    throw new AppError('Chỉ quản trị, BGH hoặc giáo viên mới xóa được thông báo lớp', 403);
  }

  const teacher = await prisma.teacher.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!teacher) {
    throw new AppError('Không tìm thấy hồ sơ giáo viên', 403);
  }

  const isSender = note.senderUserId === userId;
  const isHomeroom = note.class?.teacherId === teacher.id;
  if (!isSender && !isHomeroom) {
    throw new AppError('Chỉ người gửi hoặc GVCN lớp này được xóa thông báo', 403);
  }

  await prisma.classNotification.delete({ where: { id: nid } });
  emitNotificationDeleted(note.classId, nid);
  return { ok: true, id: nid };
}

/**
 * @param {number} classId
 * @param {number} notificationId
 */
function emitNotificationDeleted(classId, notificationId) {
  const io = getIo();
  if (io) {
    io.to(`class:${classId}`).emit('notification:deleted', { scope: 'class', id: notificationId });
  }
}

/**
 * @param {number} notificationId
 */
function emitSchoolWideNotificationDeleted(notificationId) {
  const io = getIo();
  if (io) {
    io.to('school').emit('school-notification:deleted', { scope: 'school', id: notificationId });
  }
}

/**
 * Gửi thông báo toàn trường (chỉ quản trị / BGH).
 * @param {number} userId
 * @param {string} role
 * @param {{ title?: unknown; message?: unknown }} body
 */
async function createSchoolWideNotification(userId, role, body) {
  if (role !== 'ADMIN' && role !== 'BGH') {
    throw new AppError('Chỉ quản trị hoặc BGH mới gửi được thông báo toàn trường', 403);
  }

  const title = String(body.title || '').trim();
  const message = String(body.message || '').trim();
  if (!title) {
    throw new AppError('Tiêu đề bắt buộc', 400);
  }
  if (!message) {
    throw new AppError('Nội dung bắt buộc', 400);
  }

  const row = await prisma.schoolWideNotification.create({
    data: {
      title,
      message,
      senderUserId: userId,
    },
    include: {
      sender: {
        select: {
          id: true,
          email: true,
          role: { select: { name: true } },
          teacher: { select: { name: true } },
        },
      },
    },
  });

  const payload = {
    scope: 'school',
    id: row.id,
    title: row.title,
    message: row.message,
    senderUserId: row.senderUserId,
    senderName: senderDisplayName(row.sender),
    createdAt: row.createdAt.toISOString(),
    read: false,
  };

  const io = getIo();
  if (io) {
    io.to('school').emit('school-notification:new', payload);
  }

  return payload;
}

/**
 * @param {number} userId
 * @param {string} role
 * @param {string|number} notificationId
 */
async function markSchoolWideRead(userId, role, notificationId) {
  const nid = Number(notificationId);
  if (!Number.isInteger(nid) || nid < 1) {
    throw new AppError('ID thông báo không hợp lệ', 400);
  }

  const note = await prisma.schoolWideNotification.findUnique({
    where: { id: nid },
    select: { id: true },
  });
  if (!note) {
    throw new AppError('Không tìm thấy thông báo', 404);
  }

  if (role !== 'STUDENT') {
    throw new AppError('Chỉ học sinh đánh dấu đã đọc', 403);
  }

  await prisma.schoolWideNotificationRead.upsert({
    where: {
      notificationId_userId: { notificationId: nid, userId },
    },
    create: { notificationId: nid, userId },
    update: { readAt: new Date() },
  });

  return { ok: true, id: nid, scope: 'school' };
}

/**
 * @param {number} userId
 * @param {string} role
 * @param {string|number} notificationId
 */
async function deleteSchoolWideNotification(userId, role, notificationId) {
  const nid = Number(notificationId);
  if (!Number.isInteger(nid) || nid < 1) {
    throw new AppError('ID thông báo không hợp lệ', 400);
  }

  if (role !== 'ADMIN' && role !== 'BGH') {
    throw new AppError('Chỉ quản trị hoặc BGH mới xóa được thông báo toàn trường', 403);
  }

  const note = await prisma.schoolWideNotification.findUnique({
    where: { id: nid },
    select: { id: true },
  });
  if (!note) {
    throw new AppError('Không tìm thấy thông báo', 404);
  }

  await prisma.schoolWideNotification.delete({ where: { id: nid } });
  emitSchoolWideNotificationDeleted(nid);
  return { ok: true, id: nid };
}

module.exports = {
  listNotifications,
  listDashboardNotifications,
  listDashboardSchoolWideNotifications,
  unreadCount,
  createNotification,
  createSchoolWideNotification,
  markRead,
  markSchoolWideRead,
  deleteNotification,
  deleteSchoolWideNotification,
};
