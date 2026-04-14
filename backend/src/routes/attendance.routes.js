const express = require('express');
const attendanceController = require('../controllers/attendanceController');
const { requireAuth, requireTeacher } = require('../middleware/auth');

const router = express.Router();

router.post('/attendance/scan', requireAuth, requireTeacher, attendanceController.postAttendanceScan);
router.get('/attendance', requireAuth, attendanceController.getAttendance);
router.post('/attendance', requireAuth, requireTeacher, attendanceController.postAttendance);

module.exports = router;
