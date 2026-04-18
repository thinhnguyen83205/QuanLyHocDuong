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

async function getTimetables(req, res) {
  try {
    const rows = await schoolService.listTimetables({
      academicYear: req.query.academicYear,
      teacherId: req.query.teacherId,
      classId: req.query.classId,
    });
    res.json(rows);
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function postTimetable(req, res) {
  try {
    const row = await schoolService.createTimetable(req.body || {});
    res.status(201).json(row);
  } catch (e) {
    if (e.code === 'P2002') {
      return res.status(409).json({ error: 'Timetable conflict: trùng slot lớp hoặc giáo viên' });
    }
    sendErr(res, e, 400);
  }
}

module.exports = { getStudentTimetable, getTimetables, postTimetable };
