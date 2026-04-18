const express = require('express');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { LEADERSHIP } = require('../constants/roles');
const c = require('../controllers/leaveRequestController');

const router = express.Router();

router.post('/leave-requests', requireAuth, requireRoles('PARENT'), c.create);
router.get(
  '/leave-requests',
  requireAuth,
  requireRoles('PARENT', 'TEACHER', 'STAFF', 'ACCOUNTANT', ...LEADERSHIP),
  c.list,
);
router.patch('/leave-requests/:id/review', requireAuth, requireRoles('TEACHER', ...LEADERSHIP), c.review);

module.exports = router;
