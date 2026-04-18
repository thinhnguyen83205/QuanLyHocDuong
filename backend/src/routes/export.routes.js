const express = require('express');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { EXPORT_JOBS } = require('../constants/roles');
const c = require('../controllers/exportController');

const router = express.Router();

const canExport = [requireAuth, requireRoles(...EXPORT_JOBS)];

router.post('/exports/jobs', ...canExport, c.postJob);
router.get('/exports/jobs/:id', ...canExport, c.getJob);
router.get('/exports/jobs/:id/download', ...canExport, c.downloadJob);

module.exports = router;
