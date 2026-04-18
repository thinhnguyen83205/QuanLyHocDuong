const express = require('express');
const rateLimit = require('express-rate-limit');
const { login, changePassword, refresh, logout, getMe } = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { envelopeJsonMiddleware } = require('../middleware/apiEnvelope');
const studentRoutes = require('./student.routes');
const apiRoutes = require('./index');
const attendanceRoutes = require('./attendance.routes');
const adminRoutes = require('./admin.routes');
const menuRoutes = require('./menu.routes');
const semesterRoutes = require('./semester.routes');
const achievementRoutes = require('./achievement.routes');
const rankingRoutes = require('./ranking.routes');
const parentRoutes = require('./parent.routes');
const leaveRequestRoutes = require('./leaveRequest.routes');
const gradeAppealRoutes = require('./gradeAppeal.routes');
const exportRoutes = require('./export.routes');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Quá nhiều lần thử đăng nhập. Vui lòng đợi vài phút.' },
});

const refreshLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Quá nhiều yêu cầu làm mới phiên. Vui lòng đợi.' },
});

const router = express.Router();

router.use(envelopeJsonMiddleware);

router.post('/auth/login', loginLimiter, login);
router.post('/auth/refresh', refreshLimiter, refresh);
router.post('/auth/logout', logout);
router.get('/auth/me', requireAuth, getMe);
router.post('/auth/change-password', requireAuth, changePassword);

router.use(studentRoutes);
router.use(apiRoutes);
router.use(attendanceRoutes);
router.use(adminRoutes);
router.use(menuRoutes);
router.use(semesterRoutes);
router.use(achievementRoutes);
router.use(rankingRoutes);
router.use(parentRoutes);
router.use(leaveRequestRoutes);
router.use(gradeAppealRoutes);
router.use(exportRoutes);

module.exports = router;
