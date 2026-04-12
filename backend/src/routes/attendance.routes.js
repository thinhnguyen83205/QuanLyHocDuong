const express = require('express');
const attendanceController = require('../controllers/attendanceController');

const router = express.Router();

router.get('/attendance', attendanceController.getAttendance);
router.post('/attendance', attendanceController.postAttendance);

module.exports = router;
