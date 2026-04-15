const express = require('express');
const rateLimit = require('express-rate-limit');
const c = require('../controllers/publicController');

const publicTeacherLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});

const router = express.Router();
router.get('/public/teacher/:teacherCode', publicTeacherLimiter, c.getPublicTeacher);

module.exports = router;
