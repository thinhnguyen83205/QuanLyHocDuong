const express = require('express');

const router = express.Router();

router.use(require('./public.routes'));
router.use(require('./notification.routes'));
router.use(require('./report.routes'));
router.use('/classes', require('./class.routes'));
router.use(require('./timetable.routes'));
router.use('/', require('./school.routes'));

module.exports = router;
