const express = require('express');
const c = require('../controllers/schoolController');
const { requireAuth, requireRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/teachers', requireAuth, requireRoles('ADMIN', 'TEACHER'), c.getTeachers);
router.post('/teachers', requireAuth, requireRoles('ADMIN'), c.postTeacher);
router.patch('/teachers/:id', requireAuth, requireRoles('ADMIN'), c.patchTeacher);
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
