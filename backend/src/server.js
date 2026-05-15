require('../load-env');

const http = require('http');
const { createApp } = require('./app');
const { attachSocket } = require('./socket');
const { logger } = require('./lib/logger');
const schoolService = require('./services/schoolService');
const studentService = require('./services/studentService');

const PORT = process.env.PORT || 3000;
const app = createApp();
const server = http.createServer(app);

attachSocket(server);

/** Chốt vĩnh viễn các lock điểm đã quá 7 ngày — chạy sau khi server khởi động và mỗi 1 giờ. */
const GRADE_LOCK_TICK_MS = 60 * 60 * 1000;
async function tickFinalizeGradeLocks() {
  try {
    const { count } = await schoolService.finalizeMaturedGradeLocks();
    if (count > 0) logger.info({ count }, '[grade-locks] đã chốt vĩnh viễn');
  } catch (err) {
    logger.error({ err }, '[grade-locks] tick lỗi');
  }
}
setTimeout(() => {
  void tickFinalizeGradeLocks();
}, 5_000);
setInterval(() => {
  void tickFinalizeGradeLocks();
}, GRADE_LOCK_TICK_MS).unref();

/** Học sinh trong thùng rác (DELETED) quá 30 ngày → xóa vĩnh viễn. Chạy sau khởi động và mỗi 24 giờ. */
const SOFT_DELETE_PURGE_MS = 24 * 60 * 60 * 1000;
async function tickPurgeSoftDeletedStudents() {
  try {
    const { count } = await studentService.purgeStudentsPastSoftDeleteRetention();
    if (count > 0) logger.info({ count }, '[student-trash] đã xóa vĩnh viễn hết hạn');
  } catch (err) {
    logger.error({ err }, '[student-trash] tick lỗi');
  }
}
setTimeout(() => {
  void tickPurgeSoftDeletedStudents();
}, 15_000);
setInterval(() => {
  void tickPurgeSoftDeletedStudents();
}, SOFT_DELETE_PURGE_MS).unref();

server.listen(PORT, () => {
  logger.info(`API + Socket.IO listening on http://localhost:${PORT}`);
  if (process.env.NODE_ENV !== 'production' && !process.env.PUBLIC_APP_URL && !process.env.FRONTEND_PUBLIC_URL) {
    try {
      const os = require('os');
      const nets = os.networkInterfaces();
      const ips = [];
      for (const k of Object.keys(nets)) {
        for (const n of nets[k] || []) {
          if (n.family === 'IPv4' && !n.internal) ips.push(n.address);
        }
      }
      if (ips[0]) {
        logger.info(
          `[QR thẻ GV] Điện thoại quét QR: thêm vào backend/.env  PUBLIC_APP_URL=http://${ips[0]}:5173  rồi tải lại trang Quản lý giáo viên (để tạo lại ảnh QR).`,
        );
      }
    } catch {
      /* bỏ qua nếu không lấy được IP LAN */
    }
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    logger.error(
      `\nPort ${PORT} is already in use. Stop the other process or pick another PORT.\n` +
        `Windows: netstat -ano | findstr :${PORT}   then   taskkill /PID <pid> /F\n`,
    );
    process.exit(1);
  }
  throw err;
});
