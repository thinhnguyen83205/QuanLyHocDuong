const express = require('express');
const c = require('../controllers/semesterController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { LEADERSHIP, REPORT_READ } = require('../constants/roles');

const router = express.Router();

router.get('/semester', requireAuth, requireRoles(...REPORT_READ), c.getSemesters);
router.post('/semester', requireAuth, requireRoles(...LEADERSHIP), c.postSemester);
router.post('/semester/:id/activate', requireAuth, requireRoles(...LEADERSHIP), c.postActivateSemester);
router.post('/semester/:id/lock', requireAuth, requireRoles(...LEADERSHIP), c.postLockSemester);
router.post('/semester/:id/finalize', requireAuth, requireRoles(...LEADERSHIP), c.postFinalizeSemester);
router.post('/semester/:id/recalculate', requireAuth, requireRoles(...LEADERSHIP), c.postRecalculateSemester);

router.get('/results/semester', requireAuth, requireRoles(...REPORT_READ, 'STUDENT'), c.getSemesterResults);
router.get('/results/year', requireAuth, requireRoles(...REPORT_READ, 'STUDENT'), c.getYearResults);

module.exports = router;
