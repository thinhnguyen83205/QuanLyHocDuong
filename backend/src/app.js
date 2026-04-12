const express = require('express');
const cors = require('cors');
const { login } = require('./controllers/authController');
const studentRoutes = require('./routes/student.routes');
const apiRoutes = require('./routes/index');
const attendanceRoutes = require('./routes/attendance.routes');
const menuRoutes = require('./routes/menu.routes');
const { notFound } = require('./middleware/notFound');
const { errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.post('/api/auth/login', login);

  app.use('/api', studentRoutes);
  app.use('/api', apiRoutes);
  app.use('/api', attendanceRoutes);
  app.use('/api', menuRoutes);

  app.get('/health', (req, res) => {
    res.json({ ok: true });
  });

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
