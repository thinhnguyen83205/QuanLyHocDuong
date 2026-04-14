const express = require('express');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { getStudentTimetable } = require('../controllers/timetableController');

const router = express.Router();

router.get('/timetable/student', requireAuth, requireRoles('STUDENT'), getStudentTimetable);

module.exports = router;
