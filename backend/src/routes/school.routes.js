const express = require('express');
const c = require('../controllers/schoolController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { teacherProfileUpload } = require('../middleware/upload');

const router = express.Router();

router.post(
  '/teachers/check-in',
  requireAuth,
  requireRoles('ADMIN', 'TEACHER'),
  c.postTeacherCheckIn,
);
router.get('/teachers', requireAuth, requireRoles('ADMIN', 'TEACHER'), c.getTeachers);
router.get('/teachers/:id/qr', requireAuth, requireRoles('ADMIN', 'TEACHER'), c.getTeacherQrPng);
router.get('/teachers/:id', requireAuth, requireRoles('ADMIN', 'TEACHER'), c.getTeacher);
router.post(
  '/teachers',
  requireAuth,
  requireRoles('ADMIN'),
  teacherProfileUpload.fields([
    { name: 'bachelorDegree', maxCount: 1 },
    { name: 'masterDegree', maxCount: 1 },
    { name: 'phdDegree', maxCount: 1 },
    { name: 'idCardFront', maxCount: 1 },
    { name: 'idCardBack', maxCount: 1 },
    { name: 'avatar', maxCount: 1 },
  ]),
  c.postTeacher,
);
router.patch(
  '/teachers/:id',
  requireAuth,
  requireRoles('ADMIN'),
  teacherProfileUpload.fields([
    { name: 'bachelorDegree', maxCount: 1 },
    { name: 'masterDegree', maxCount: 1 },
    { name: 'phdDegree', maxCount: 1 },
    { name: 'idCardFront', maxCount: 1 },
    { name: 'idCardBack', maxCount: 1 },
    { name: 'avatar', maxCount: 1 },
  ]),
  c.patchTeacher,
);
router.delete('/teachers/:id', requireAuth, requireRoles('ADMIN'), c.removeTeacher);

router.get('/subjects', requireAuth, requireRoles('ADMIN', 'TEACHER'), c.getSubjects);
router.post('/subjects', requireAuth, requireRoles('ADMIN'), c.postSubject);
router.patch('/subjects/:id', requireAuth, requireRoles('ADMIN'), c.patchSubject);
router.delete('/subjects/:id', requireAuth, requireRoles('ADMIN'), c.removeSubject);

router.get('/schedule', requireAuth, requireRoles('ADMIN', 'TEACHER'), c.getSchedule);
router.post('/schedule', requireAuth, requireRoles('ADMIN', 'TEACHER'), c.postSchedule);

router.get('/grades', requireAuth, requireRoles('ADMIN', 'TEACHER', 'STUDENT'), c.getGrades);
router.put('/grades', requireAuth, requireRoles('ADMIN', 'TEACHER'), c.putGrade);

router.get('/dashboard/stats', requireAuth, requireRoles('ADMIN', 'TEACHER'), c.getDashboardStats);
router.get('/meta/class-names', requireAuth, requireRoles('ADMIN', 'TEACHER'), c.getMetaClasses);

module.exports = router;
