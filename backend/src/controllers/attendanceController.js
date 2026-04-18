const attendanceService = require('../services/attendanceService');
const { asyncHandler } = require('../middleware/asyncHandler');

const getAttendance = asyncHandler(async (req, res) => {
  const { classId, date } = req.query;
  if (classId == null || String(classId).trim() === '') {
    return res.status(400).json({ error: 'Thiếu query classId' });
  }
  const data = await attendanceService.listAttendanceByClassAndDate(
    classId,
    date != null && String(date).trim() !== '' ? String(date) : undefined,
  );
  res.json(data);
});

const postAttendance = asyncHandler(async (req, res) => {
  const row = await attendanceService.createAttendance(req.body || {}, req.user.id);
  res.status(201).json(row);
});

const postAttendanceScan = asyncHandler(async (req, res) => {
  const row = await attendanceService.markPresentByStudentCode(req.body || {}, req.user.id);
  res.status(201).json(row);
});

module.exports = {
  getAttendance,
  postAttendance,
  postAttendanceScan,
};
