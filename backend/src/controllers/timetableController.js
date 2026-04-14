const schoolService = require('../services/schoolService');

function sendErr(res, err, fallback = 500) {
  const status = err.status || fallback;
  res.status(status).json({ error: err.message || 'Lỗi server' });
}

async function getStudentTimetable(req, res) {
  try {
    const rows = await schoolService.listStudentTimetable(req.user.id);
    res.json(rows);
  } catch (e) {
    sendErr(res, e);
  }
}

module.exports = { getStudentTimetable };
