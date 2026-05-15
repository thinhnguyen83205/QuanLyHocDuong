const schoolService = require('../services/schoolService');
const { AppError } = require('../errors/AppError');
const { asyncHandler } = require('../middleware/asyncHandler');

const getStudentTimetable = asyncHandler(async (req, res) => {
  const rows = await schoolService.listStudentTimetable(req.user.id, {
    asOf: req.query.asOf,
  });
  res.json(rows);
});

const getTimetables = asyncHandler(async (req, res) => {
  const rows = await schoolService.listTimetables({
    academicYear: req.query.academicYear,
    teacherId: req.query.teacherId,
    classId: req.query.classId,
  });
  res.json(rows);
});

const postTimetable = asyncHandler(async (req, res) => {
  try {
    const row = await schoolService.createTimetable(req.body || {});
    res.status(201).json(row);
  } catch (e) {
    if (e.code === 'P2002') {
      throw new AppError('Timetable conflict: trùng slot lớp hoặc giáo viên', 409);
    }
    throw e;
  }
});

module.exports = { getStudentTimetable, getTimetables, postTimetable };
