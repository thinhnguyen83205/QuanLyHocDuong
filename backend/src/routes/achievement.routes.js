const express = require('express');
const c = require('../controllers/achievementController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { ACADEMIC_WRITE, REPORT_READ } = require('../constants/roles');

const router = express.Router();

router.post('/achievements', requireAuth, requireRoles(...ACADEMIC_WRITE), c.postAchievement);
router.get('/achievements', requireAuth, requireRoles(...REPORT_READ, 'STUDENT'), c.getAchievements);
router.put('/achievements/:id', requireAuth, requireRoles(...ACADEMIC_WRITE), c.putAchievement);
router.delete('/achievements/:id', requireAuth, requireRoles(...ACADEMIC_WRITE), c.deleteAchievement);

module.exports = router;
