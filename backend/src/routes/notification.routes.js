const express = require('express');
const c = require('../controllers/notificationController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { ACADEMIC_WRITE } = require('../constants/roles');

const router = express.Router();

router.get('/notifications/unread-count', requireAuth, c.getUnreadCount);
router.get('/notifications', requireAuth, c.listNotifications);
router.post('/notifications', requireAuth, requireRoles(...ACADEMIC_WRITE), c.createNotification);
router.patch('/notifications/:id/read', requireAuth, c.markRead);

module.exports = router;
