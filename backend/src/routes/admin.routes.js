const express = require('express');
const c = require('../controllers/adminController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { LEADERSHIP, SUPER_ADMIN_ONLY } = require('../constants/roles');

const router = express.Router();

const superAdmin = [requireAuth, requireRoles(...SUPER_ADMIN_ONLY)];
const leadership = [requireAuth, requireRoles(...LEADERSHIP)];

router.post('/admin/reset-password', ...superAdmin, c.resetStudentPassword);
router.patch('/admin/students/:id/account', ...leadership, c.patchStudentAccount);

module.exports = router;
