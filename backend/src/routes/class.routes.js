const express = require('express');
const ctrl = require('../controllers/class.controller');
const { requireAuth, requireRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, requireRoles('ADMIN', 'TEACHER'), ctrl.getAll);
router.get('/:id/students', requireAuth, requireRoles('ADMIN', 'TEACHER'), ctrl.getDetail);
router.get('/:id', requireAuth, requireRoles('ADMIN', 'TEACHER'), ctrl.getDetail);
router.post('/', requireAuth, requireRoles('ADMIN'), ctrl.create);
router.put('/:id', requireAuth, requireRoles('ADMIN'), ctrl.update);
router.patch('/:id', requireAuth, requireRoles('ADMIN'), ctrl.update);
router.delete('/:id', requireAuth, requireRoles('ADMIN'), ctrl.remove);

module.exports = router;
