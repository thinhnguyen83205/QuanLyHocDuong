const express = require('express');
const c = require('../controllers/reportController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { REPORT_READ } = require('../constants/roles');
const { validateRequest } = require('../middleware/validateRequest');
const { validateReportOverviewQuery } = require('../validators/report.validator');

const router = express.Router();

router.get(
  '/reports/overview',
  requireAuth,
  requireRoles(...REPORT_READ),
  validateRequest(validateReportOverviewQuery, 'query'),
  c.getOverview,
);

module.exports = router;
