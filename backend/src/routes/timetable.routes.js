const express = require('express');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { REPORT_READ, ACADEMIC_WRITE } = require('../constants/roles');
const { getStudentTimetable, getTimetables, postTimetable } = require('../controllers/timetableController');
const { validateRequest } = require('../middleware/validateRequest');
const { validateCreateTimetable, validateListTimetableQuery } = require('../validators/timetable.validator');

const router = express.Router();

router.get('/timetable/student', requireAuth, requireRoles('STUDENT'), getStudentTimetable);
router.get('/timetable', requireAuth, requireRoles(...REPORT_READ), validateRequest(validateListTimetableQuery, 'query'), getTimetables);
router.post('/timetable', requireAuth, requireRoles(...ACADEMIC_WRITE), validateRequest(validateCreateTimetable), postTimetable);

module.exports = router;
