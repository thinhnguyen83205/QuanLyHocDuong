const express = require('express');
const c = require('../controllers/notificationController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { ACADEMIC_WRITE, LEADERSHIP } = require('../constants/roles');

const router = express.Router();

router.get('/notifications/unread-count', requireAuth, c.getUnreadCount);
router.get('/notifications', requireAuth, c.listNotifications);
router.post('/notifications', requireAuth, requireRoles(...ACADEMIC_WRITE), c.createNotification);
router.delete('/notifications/:id', requireAuth, requireRoles(...ACADEMIC_WRITE), c.removeNotification);
router.patch('/notifications/:id/read', requireAuth, c.markRead);

router.post('/school-notifications', requireAuth, requireRoles(...LEADERSHIP), c.createSchoolWide);
router.delete('/school-notifications/:id', requireAuth, requireRoles(...LEADERSHIP), c.removeSchoolWide);
router.patch('/school-notifications/:id/read', requireAuth, c.markSchoolWideRead);

module.exports = router;
