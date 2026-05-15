const express = require('express');
const ctrl = require('../controllers/classController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { OFFICE_READ, LEADERSHIP, ACADEMIC_WRITE } = require('../constants/roles');

const router = express.Router();

router.get('/', requireAuth, requireRoles(...OFFICE_READ), ctrl.getAll);
router.get('/:id/students', requireAuth, requireRoles(...OFFICE_READ), ctrl.getDetail);
router.get('/:id/weekly-highlights', requireAuth, requireRoles(...OFFICE_READ), ctrl.getWeeklyHighlights);
router.put('/:id/weekly-highlights', requireAuth, requireRoles(...ACADEMIC_WRITE), ctrl.putWeeklyHighlights);
router.get('/:id', requireAuth, requireRoles(...OFFICE_READ), ctrl.getDetail);
router.post('/', requireAuth, requireRoles(...LEADERSHIP), ctrl.create);
router.put('/:id', requireAuth, requireRoles(...LEADERSHIP), ctrl.update);
router.patch('/:id', requireAuth, requireRoles(...LEADERSHIP), ctrl.update);
router.delete('/:id', requireAuth, requireRoles(...LEADERSHIP), ctrl.remove);

module.exports = router;
