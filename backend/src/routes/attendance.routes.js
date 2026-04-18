const express = require('express');
const attendanceController = require('../controllers/attendanceController');
const { requireAuth, requireTeacher, requireRoles } = require('../middleware/auth');
const { OFFICE_READ } = require('../constants/roles');

const router = express.Router();

router.get('/attendance', requireAuth, requireRoles(...OFFICE_READ), attendanceController.getAttendance);
router.post('/attendance/scan', requireAuth, requireTeacher, attendanceController.postAttendanceScan);
router.post('/attendance', requireAuth, requireTeacher, attendanceController.postAttendance);

module.exports = router;
