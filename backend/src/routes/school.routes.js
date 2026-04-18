const express = require('express');
const c = require('../controllers/schoolController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { LEADERSHIP, REPORT_READ, ACADEMIC_WRITE } = require('../constants/roles');
const { teacherProfileUpload } = require('../middleware/upload');
const { validateRequest } = require('../middleware/validateRequest');
const { validateCreateTeacher, validatePatchTeacher } = require('../validators/teacher.validator');

const router = express.Router();

router.post(
  '/teachers/check-in',
  requireAuth,
  requireRoles(...ACADEMIC_WRITE),
  c.postTeacherCheckIn,
);
router.get('/teachers', requireAuth, requireRoles(...REPORT_READ), c.getTeachers);
router.get('/teachers/:id/qr', requireAuth, requireRoles(...REPORT_READ), c.getTeacherQrPng);
router.get('/teachers/:id', requireAuth, requireRoles(...REPORT_READ), c.getTeacher);
router.post(
  '/teachers',
  requireAuth,
  requireRoles(...LEADERSHIP),
  teacherProfileUpload.fields([
    { name: 'bachelorDegree', maxCount: 1 },
    { name: 'masterDegree', maxCount: 1 },
    { name: 'phdDegree', maxCount: 1 },
    { name: 'idCardFront', maxCount: 1 },
    { name: 'idCardBack', maxCount: 1 },
    { name: 'avatar', maxCount: 1 },
  ]),
  validateRequest(validateCreateTeacher),
  c.postTeacher,
);
router.patch(
  '/teachers/:id',
  requireAuth,
  requireRoles(...LEADERSHIP),
  teacherProfileUpload.fields([
    { name: 'bachelorDegree', maxCount: 1 },
    { name: 'masterDegree', maxCount: 1 },
    { name: 'phdDegree', maxCount: 1 },
    { name: 'idCardFront', maxCount: 1 },
    { name: 'idCardBack', maxCount: 1 },
    { name: 'avatar', maxCount: 1 },
  ]),
  validateRequest(validatePatchTeacher),
  c.patchTeacher,
);
router.delete('/teachers/:id', requireAuth, requireRoles(...LEADERSHIP), c.removeTeacher);

router.get('/subjects', requireAuth, requireRoles(...REPORT_READ), c.getSubjects);
router.post('/subjects', requireAuth, requireRoles(...LEADERSHIP), c.postSubject);
router.patch('/subjects/:id', requireAuth, requireRoles(...LEADERSHIP), c.patchSubject);
router.delete('/subjects/:id', requireAuth, requireRoles(...LEADERSHIP), c.removeSubject);

router.get('/schedule', requireAuth, requireRoles(...REPORT_READ), c.getSchedule);
router.post('/schedule', requireAuth, requireRoles(...ACADEMIC_WRITE), c.postSchedule);

router.get('/grades', requireAuth, requireRoles(...REPORT_READ, 'STUDENT'), c.getGrades);
router.post('/grades', requireAuth, requireRoles('TEACHER'), c.postGrade);
router.put('/grades', requireAuth, requireRoles(...ACADEMIC_WRITE), c.putGrade);
router.put('/grades/:id', requireAuth, requireRoles(...ACADEMIC_WRITE), c.putGradeById);
router.get('/grades/entries', requireAuth, requireRoles(...REPORT_READ, 'STUDENT'), c.getGradeEntries);
router.post('/grades/entries', requireAuth, requireRoles(...ACADEMIC_WRITE), c.postGradeEntry);
router.post('/grades/entries/bulk', requireAuth, requireRoles(...ACADEMIC_WRITE), c.postGradeEntriesBulk);
router.get('/grades/year-summary', requireAuth, requireRoles(...REPORT_READ, 'STUDENT'), c.getGradeYearSummary);
router.get('/grades/behavior-stats', requireAuth, requireRoles(...REPORT_READ, 'STUDENT'), c.getGradeBehaviorStats);

router.get('/dashboard/stats', requireAuth, requireRoles(...REPORT_READ), c.getDashboardStats);
router.get('/meta/class-names', requireAuth, requireRoles(...REPORT_READ), c.getMetaClasses);

module.exports = router;
