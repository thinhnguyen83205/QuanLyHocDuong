const { Server } = require('socket.io');
const prisma = require('./lib/prisma');
const { verifyAuthToken } = require('./utils/jwt');

/** @type {import('socket.io').Server | null} */
let ioRef = null;

function getIo() {
  return ioRef;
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
          const schedRows = await prisma.schedule.findMany({
            where: { teacherId: teacher.id },
            distinct: ['classId'],
            select: { classId: true },
          });
          for (const r of schedRows) ids.add(r.classId);
          for (const cid of ids) {
            await socket.join(`class:${cid}`);
          }
        } else if (role === 'ADMIN') {
          const classes = await prisma.class.findMany({ select: { id: true } });
          for (const c of classes) {
            await socket.join(`class:${c.id}`);
          }
        }
      } catch (e) {
        console.error('socket join rooms', e);
      }
    };

    await joinClassRooms();

    socket.on('disconnect', (reason) => {
      if (process.env.NODE_ENV !== 'production') {
        console.debug(`socket disconnect user=${socket.data.userId} reason=${reason}`);
      }
    });
  });

  ioRef = io;
  return io;
}

module.exports = { attachSocket, getIo };
