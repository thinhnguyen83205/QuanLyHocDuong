require('../load-env');

const http = require('http');
const { createApp } = require('./app');
const { attachSocket } = require('./socket');

const PORT = process.env.PORT || 3000;
const app = createApp();
const server = http.createServer(app);

attachSocket(server);

server.listen(PORT, () => {
  console.log(`API + Socket.IO listening on http://localhost:${PORT}`);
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
        console.log(
          `[QR thẻ GV] Điện thoại quét QR: thêm vào backend/.env  PUBLIC_APP_URL=http://${ips[0]}:5173  rồi tải lại trang Quản lý giáo viên (để tạo lại ảnh QR).`,
        );
      }
    } catch {
      /* ignore */
    }
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `\nPort ${PORT} is already in use. Stop the other process or pick another PORT.\n` +
        `Windows: netstat -ano | findstr :${PORT}   then   taskkill /PID <pid> /F\n`,
    );
    process.exit(1);
  }
  throw err;
});
