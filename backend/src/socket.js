const { Server } = require('socket.io');
const prisma = require('./lib/prisma');
const { verifyAuthToken } = require('./utils/jwt');
const { logger } = require('./lib/logger');

/** Cùng logic “hôm nay” với `resolveScheduleAsOfDate` khi không truyền `asOf` (UTC date-only). */
function scheduleActiveAsOfUtc() {
  const t = new Date();
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()));
}

/**
 * Sự kiện Socket.IO (phía server → client):
 * - `server:ready` — { userId, role } sau khi join phòng.
 * - `server:pong` — trả lời `client:ping` { t }.
 * - `notification:new` — room `class:{classId}` (thông báo lớp; payload có `scope: 'class'`).
 * - `school-notification:new` | `school-notification:deleted` — room `school` (thông báo toàn trường).
 * - `attendance:updated` — room `class:{classId}` (điểm danh thay đổi).
 * - `leave:updated` — room `parent:{userId}` (đơn xin nghỉ).
 * - `grade-appeal:new` | `grade-appeal:updated` — room `user:{userId}`.
 * - `export:ready` | `export:failed` — room `user:{userId}` (xuất báo cáo async).
 */

/** @type {import('socket.io').Server | null} */
let ioRef = null;

function getIo() {
  return ioRef;
}

/**
 * Gửi tới room cá nhân `user:{userId}` (mọi role đều join khi kết nối).
 * @param {number} userId
 * @param {string} event
 * @param {unknown} payload
 */
function emitToUser(userId, event, payload) {
  if (!ioRef) return;
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid < 1) return;
  ioRef.to(`user:${uid}`).emit(event, payload);
}

/**
 * @param {import('http').Server} httpServer
 */
function attachSocket(httpServer) {
  const io = new Server(httpServer, {
    path: '/socket.io',
    cors: {
      origin: true,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (typeof socket.handshake.query?.token === 'string' ? socket.handshake.query.token : null);
      if (!token || typeof token !== 'string') {
        next(new Error('UNAUTHORIZED'));
        return;
      }
      const payload = verifyAuthToken(token);
      const userId = Number(payload.sub);
      if (!Number.isInteger(userId) || userId < 1) {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          role: true,
          student: true,
          parent: true,
          teacher: {
            include: {
              homeroomClasses: { select: { id: true } },
            },
          },
        },
      });

      if (!user) {
        next(new Error('UNAUTHORIZED'));
        return;
      }
      if (user.isActive === false || user.accountStatus === 'BANNED' || user.accountStatus === 'DELETED') {
        next(new Error('UNAUTHORIZED'));
        return;
      }

      socket.data.userId = user.id;
      socket.data.role = user.role.name;
      socket.data.student = user.student;
      socket.data.teacher = user.teacher;
      socket.data.parent = user.parent;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', async (socket) => {
    const { role, student, teacher } = socket.data;

    const joinClassRooms = async () => {
      try {
        if (role === 'STUDENT' && student?.classId) {
          await socket.join(`class:${student.classId}`);
        } else if (role === 'TEACHER' && teacher) {
          const ids = new Set((teacher.homeroomClasses || []).map((c) => c.id));
          const asOf = scheduleActiveAsOfUtc();
          const schedRows = await prisma.schedule.findMany({
            where: {
              teacherId: teacher.id,
              effectiveFrom: { lte: asOf },
              OR: [{ effectiveTo: null }, { effectiveTo: { gte: asOf } }],
            },
            distinct: ['classId'],
            select: { classId: true },
          });
          for (const r of schedRows) ids.add(r.classId);
          for (const cid of ids) {
            await socket.join(`class:${cid}`);
          }
        } else if (role === 'ADMIN' || role === 'BGH' || role === 'STAFF' || role === 'ACCOUNTANT') {
          const classes = await prisma.class.findMany({ select: { id: true } });
          for (const c of classes) {
            await socket.join(`class:${c.id}`);
          }
        } else if (role === 'PARENT' && socket.data.parent) {
          await socket.join(`parent:${socket.data.userId}`);
        }
      } catch (e) {
        logger.error('socket join rooms', e);
      }
    };

    await joinClassRooms();

    try {
      await socket.join(`user:${socket.data.userId}`);
    } catch (e) {
      logger.error('socket join user room', e);
    }

    try {
      await socket.join('school');
    } catch (e) {
      logger.error('socket join school room', e);
    }

    socket.emit('server:ready', {
      userId: socket.data.userId,
      role: socket.data.role,
    });

    socket.on('client:ping', () => {
      socket.emit('server:pong', { t: Date.now() });
    });

    socket.on('disconnect', (reason) => {
      logger.debug(`socket disconnect user=${socket.data.userId} reason=${reason}`);
    });
  });

  ioRef = io;
  return io;
}

module.exports = { attachSocket, getIo, emitToUser };
