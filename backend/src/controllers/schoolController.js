const schoolService = require('../services/schoolService');
const weeklyHighlightService = require('../services/weeklyHighlightService');
const notificationService = require('../services/notificationService');
const { AppError } = require('../errors/AppError');
const { asyncHandler } = require('../middleware/asyncHandler');

/* -------------------------------------------------------------------------- */
/* Teachers                                                                   */
/* -------------------------------------------------------------------------- */

const getTeachers = asyncHandler(async (_req, res) => {
  res.json(await schoolService.listTeachers());
});

const postTeacherCheckIn = asyncHandler(async (req, res) => {
  const row = await schoolService.recordTeacherCheckIn(req.body || {}, req.user.id);
  res.status(201).json(row);
});

const getTeacherQrPng = asyncHandler(async (req, res) => {
  const buf = await schoolService.getTeacherQrPngBuffer(req.params.id);
  if (!buf) throw new AppError('Không tìm thấy giáo viên', 404);
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'private, max-age=120');
  res.send(buf);
});

const getTeacher = asyncHandler(async (req, res) => {
  const row = await schoolService.getTeacherById(req.params.id);
  if (!row) throw new AppError('Không tìm thấy', 404);
  res.json(row);
});

function pickTeacherFiles(req) {
  const f = req.files || {};
  return {
    bachelorDegree: f.bachelorDegree?.[0],
    masterDegree: f.masterDegree?.[0],
    phdDegree: f.phdDegree?.[0],
    idCardFront: f.idCardFront?.[0],
    idCardBack: f.idCardBack?.[0],
    avatar: f.avatar?.[0],
  };
}

const postTeacher = asyncHandler(async (req, res) => {
  const row = await schoolService.createTeacher(req.body, pickTeacherFiles(req));
  res.status(201).json(row);
});

const patchTeacher = asyncHandler(async (req, res) => {
  const row = await schoolService.updateTeacher(req.params.id, req.body, pickTeacherFiles(req));
  if (!row) throw new AppError('Không tìm thấy', 404);
  res.json(row);
});

const removeTeacher = asyncHandler(async (req, res) => {
  const ok = await schoolService.deleteTeacher(req.params.id);
  if (!ok) throw new AppError('Không tìm thấy', 404);
  res.status(204).send();
});

/* -------------------------------------------------------------------------- */
/* Subjects                                                                   */
/* -------------------------------------------------------------------------- */

const getSubjects = asyncHandler(async (_req, res) => {
  res.json(await schoolService.listSubjects());
});

const postSubject = asyncHandler(async (req, res) => {
  const row = await schoolService.createSubject(req.body);
  res.status(201).json(row);
});

const patchSubject = asyncHandler(async (req, res) => {
  const row = await schoolService.updateSubject(req.params.id, req.body);
  if (!row) throw new AppError('Không tìm thấy', 404);
  res.json(row);
});

const removeSubject = asyncHandler(async (req, res) => {
  const ok = await schoolService.deleteSubject(req.params.id);
  if (!ok) throw new AppError('Không tìm thấy hoặc còn ràng buộc', 404);
  res.status(204).send();
});

/* -------------------------------------------------------------------------- */
/* Schedule                                                                   */
/* -------------------------------------------------------------------------- */

const getSchedule = asyncHandler(async (req, res) => {
  res.json(
    await schoolService.listSchedule({
      className: req.query.className,
      teacherName: req.query.teacherName,
      asOf: req.query.asOf,
    }),
  );
});

const postSchedule = asyncHandler(async (req, res) => {
  try {
    const row = await schoolService.createSchedule(req.body || {}, {
      userId: req.user?.id,
      email: req.user?.email,
    });
    res.status(201).json(row);
  } catch (e) {
    if (e.code === 'P2002') {
      throw new AppError('Tiết đã tồn tại (trùng lớp hoặc GV / thứ / tiết / ngày bắt đầu hiệu lực)', 400);
    }
    throw e;
  }
});

const patchSchedule = asyncHandler(async (req, res) => {
  try {
    const row = await schoolService.updateSchedule(req.params.id, req.body || {}, {
      userId: req.user?.id,
      email: req.user?.email,
    });
    res.json(row);
  } catch (e) {
    if (e.code === 'P2002') {
      throw new AppError('Tiết đã tồn tại (trùng lớp hoặc GV / thứ / tiết / ngày bắt đầu hiệu lực)', 400);
    }
    throw e;
  }
});

const getScheduleHistory = asyncHandler(async (req, res) => {
  const rows = await schoolService.listScheduleHistory({
    limit: req.query.limit,
    className: req.query.className,
    teacherName: req.query.teacherName,
  });
  res.json(rows);
});

/* -------------------------------------------------------------------------- */
/* Grades                                                                     */
/* -------------------------------------------------------------------------- */

const getGrades = asyncHandler(async (req, res) => {
  res.json(
    await schoolService.listGrades({
      academicYear: req.query.academicYear,
      studentId: req.query.studentId,
      subjectId: req.query.subjectId,
    }),
  );
});

const putGrade = asyncHandler(async (req, res) => {
  const row = await schoolService.upsertScore(req.body, req.user?.id);
  res.json(row);
});

const getGradeEntries = asyncHandler(async (req, res) => {
  res.json(
    await schoolService.listGradeEntries({
      semesterId: req.query.semesterId,
      academicYear: req.query.academicYear,
      studentId: req.query.studentId,
      subjectId: req.query.subjectId,
      scoreType: req.query.scoreType,
    }),
  );
});

const postGradeEntry = asyncHandler(async (req, res) => {
  const row = await schoolService.createScoreEntry(req.body || {}, req.user?.id);
  res.status(201).json(row);
});

const postGrade = postGradeEntry;

const putGradeById = asyncHandler(async (req, res) => {
  const row = await schoolService.updateScoreEntry(req.params.id, req.body || {}, req.user?.id, req.user?.role);
  res.json(row);
});

const postGradeEntriesBulk = asyncHandler(async (req, res) => {
  const result = await schoolService.bulkCreateScoreEntries(
    req.body || {},
    req.user?.id,
    req.user?.role,
  );
  res.status(201).json(result);
});

const getGradeYearSummary = asyncHandler(async (req, res) => {
  res.json(await schoolService.getYearSummary({ academicYear: req.query.academicYear }));
});

const getGradeBehaviorStats = asyncHandler(async (req, res) => {
  const result = await schoolService.getBehaviorStats({
    academicYear: req.query.academicYear,
    className: req.query.className,
  });
  res.json(result);
});

const getGradeLocks = asyncHandler(async (req, res) => {
  const ids = await schoolService.listGradeLocks({ semesterId: req.query.semesterId });
  res.json(ids);
});

const postGradeLocks = asyncHandler(async (req, res) => {
  const result = await schoolService.addGradeLocks(req.body || {}, req.user?.id);
  res.status(201).json(result);
});

const deleteGradeLocks = asyncHandler(async (req, res) => {
  const result = await schoolService.removeGradeLocks(req.body || {});
  res.json(result);
});

const postGradeLocksFinalize = asyncHandler(async (req, res) => {
  const result = await schoolService.finalizeMaturedGradeLocks({
    semesterId: req.query.semesterId,
  });
  res.json(result);
});

/* -------------------------------------------------------------------------- */
/* Meta / dashboard                                                           */
/* -------------------------------------------------------------------------- */

const getDashboardStats = asyncHandler(async (_req, res) => {
  res.json(await schoolService.dashboardStats());
});

const getWeeklyDashboardHighlights = asyncHandler(async (req, res) => {
  res.json(await weeklyHighlightService.listDashboardHighlights(req.query.yearWeek));
});

const getDashboardRecentStudents = asyncHandler(async (req, res) => {
  res.json(await schoolService.dashboardRecentStudents(req.query.limit));
});

const getDashboardRecentNotifications = asyncHandler(async (req, res) => {
  res.json(
    await notificationService.listDashboardNotifications(req.user.id, req.user.role, { limit: req.query.limit }),
  );
});

const getDashboardRecentSchoolWideNotifications = asyncHandler(async (req, res) => {
  res.json(
    await notificationService.listDashboardSchoolWideNotifications(req.user.id, req.user.role, {
      limit: req.query.limit,
    }),
  );
});

const getMetaClasses = asyncHandler(async (_req, res) => {
  res.json(await schoolService.metaClassNames());
});

module.exports = {
  getTeachers,
  postTeacherCheckIn,
  getTeacherQrPng,
  getTeacher,
  postTeacher,
  patchTeacher,
  removeTeacher,
  getSubjects,
  postSubject,
  patchSubject,
  removeSubject,
  getSchedule,
  postSchedule,
  patchSchedule,
  getScheduleHistory,
  getGrades,
  putGrade,
  getGradeEntries,
  postGrade,
  putGradeById,
  postGradeEntry,
  postGradeEntriesBulk,
  getGradeYearSummary,
  getGradeBehaviorStats,
  getGradeLocks,
  postGradeLocks,
  deleteGradeLocks,
  postGradeLocksFinalize,
  getDashboardStats,
  getWeeklyDashboardHighlights,
  getDashboardRecentStudents,
  getDashboardRecentNotifications,
  getDashboardRecentSchoolWideNotifications,
  getMetaClasses,
};
