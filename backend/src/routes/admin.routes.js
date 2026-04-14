const express = require('express');
const c = require('../controllers/adminController');
const { requireAuth, requireRoles } = require('../middleware/auth');

const router = express.Router();

const adminOnly = [requireAuth, requireRoles('ADMIN')];

router.post('/admin/reset-password', ...adminOnly, c.resetStudentPassword);
router.patch('/admin/students/:id/account', ...adminOnly, c.patchStudentAccount);

module.exports = router;
