const express = require('express');
const { requireAuth, requireRoles } = require('../middleware/auth');
const c = require('../controllers/gradeAppealController');

const router = express.Router();

router.post(
  '/grade-appeals',
  requireAuth,
  requireRoles('STUDENT', 'PARENT'),
  c.create,
);
router.get(
  '/grade-appeals',
  requireAuth,
  requireRoles('STUDENT', 'PARENT', 'TEACHER', 'ADMIN', 'BGH'),
  c.list,
);
router.patch(
  '/grade-appeals/:id/review',
  requireAuth,
  requireRoles('TEACHER', 'ADMIN', 'BGH'),
  c.review,
);

module.exports = router;
