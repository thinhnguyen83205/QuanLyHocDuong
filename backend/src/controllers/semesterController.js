const semesterService = require('../services/semesterService');
const { AppError } = require('../errors/AppError');
const { asyncHandler } = require('../middleware/asyncHandler');

const postSemester = asyncHandler(async (req, res) => {
  const row = await semesterService.createSemester(req.body || {});
  res.status(201).json(row);
});

const getSemesters = asyncHandler(async (req, res) => {
  const rows = await semesterService.listSemesters({
    year: req.query.year,
    name: req.query.name,
  });
  res.json(rows);
});

const postActivateSemester = asyncHandler(async (req, res) => {
  const row = await semesterService.activateSemester(req.params.id);
  res.json(row);
});

const postLockSemester = asyncHandler(async (req, res) => {
  const row = await semesterService.lockSemester(req.params.id);
  res.json(row);
});

const postFinalizeSemester = asyncHandler(async (req, res) => {
  const row = await semesterService.finalizeSemester(req.params.id);
  res.json(row);
});

const postRecalculateSemester = asyncHandler(async (req, res) => {
  const row = await semesterService.recalculateSemester(req.params.id);
  res.json(row);
});

const getSemesterResults = asyncHandler(async (req, res) => {
  const preview = req.query.preview === 'true' || req.query.preview === '1';
  if (preview) {
    if (!req.query.semesterId) throw new AppError('Thiếu semesterId', 400);
    const rows = await semesterService.previewSemesterResults(req.query.semesterId);
    return res.json(rows);
  }
  const rows = await semesterService.listSemesterResults({
    semesterId: req.query.semesterId,
    studentId: req.query.studentId,
  });
  res.json(rows);
});

const getYearResults = asyncHandler(async (req, res) => {
  const rows = await semesterService.listYearResults({
    year: req.query.year,
    studentId: req.query.studentId,
  });
  res.json(rows);
});

module.exports = {
  getSemesters,
  postSemester,
  postActivateSemester,
  postLockSemester,
  postFinalizeSemester,
  postRecalculateSemester,
  getSemesterResults,
  getYearResults,
};
