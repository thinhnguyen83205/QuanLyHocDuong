const express = require('express');
const c = require('../controllers/rankingController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { REPORT_READ } = require('../constants/roles');

const router = express.Router();

router.get(
  '/ranking/achievements',
  requireAuth,
  requireRoles(...REPORT_READ, 'STUDENT'),
  c.getAchievementRanking,
);
router.get(
  '/ranking/combined',
  requireAuth,
  requireRoles(...REPORT_READ, 'STUDENT'),
  c.getCombinedRanking,
);

module.exports = router;
