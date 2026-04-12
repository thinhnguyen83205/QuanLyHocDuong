const express = require('express');

const router = express.Router();

router.use('/classes', require('./class.routes'));
router.use('/', require('./school.routes'));

module.exports = router;
