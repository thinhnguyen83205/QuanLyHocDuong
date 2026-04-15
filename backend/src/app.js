const path = require('path');
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { login, changePassword } = require('./controllers/authController');
const { requireAuth } = require('./middleware/auth');
const studentRoutes = require('./routes/student.routes');
const apiRoutes = require('./routes/index');
const attendanceRoutes = require('./routes/attendance.routes');
const adminRoutes = require('./routes/admin.routes');
const menuRoutes = require('./routes/menu.routes');
const { notFound } = require('./middleware/notFound');
const { errorHandler } = require('./middleware/errorHandler');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Quá nhiều lần thử đăng nhập. Vui lòng đợi vài phút.' },
});

function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.post('/api/auth/login', loginLimiter, login);
  app.post('/api/auth/change-password', requireAuth, changePassword);

  app.use(
    '/uploads',
    express.static(path.join(__dirname, '..', 'uploads'), {
      fallthrough: false,
      maxAge: '1d',
    }),
  );

  app.use('/api', studentRoutes);
  app.use('/api', apiRoutes);
  app.use('/api', attendanceRoutes);
  app.use('/api', adminRoutes);
  app.use('/api', menuRoutes);

  app.get('/health', (req, res) => {
    res.json({ ok: true });
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
