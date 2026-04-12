const express = require('express');
const c = require('../controllers/schoolController');

const router = express.Router();

router.get('/teachers', c.getTeachers);
router.post('/teachers', c.postTeacher);
router.patch('/teachers/:id', c.patchTeacher);
router.delete('/teachers/:id', c.removeTeacher);

router.get('/subjects', c.getSubjects);
router.post('/subjects', c.postSubject);
router.patch('/subjects/:id', c.patchSubject);
router.delete('/subjects/:id', c.removeSubject);

router.get('/schedule', c.getSchedule);
router.post('/schedule', c.postSchedule);

router.get('/grades', c.getGrades);
router.put('/grades', c.putGrade);

router.get('/dashboard/stats', c.getDashboardStats);
router.get('/meta/class-names', c.getMetaClasses);

module.exports = router;
