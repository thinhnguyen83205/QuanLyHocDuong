const express = require('express');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { LEADERSHIP } = require('../constants/roles');
const c = require('../controllers/parentController');

const router = express.Router();

router.get('/parents/me', requireAuth, requireRoles('PARENT'), c.getMyProfile);
router.get('/parents', requireAuth, requireRoles(...LEADERSHIP, 'STAFF'), c.listParents);
router.post('/parents', requireAuth, requireRoles(...LEADERSHIP), c.createParent);
router.post('/parents/:parentId/link-student', requireAuth, requireRoles(...LEADERSHIP), c.linkStudent);

module.exports = router;
