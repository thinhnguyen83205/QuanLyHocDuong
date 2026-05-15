const schoolService = require('../services/schoolService');
const { asyncHandler } = require('../middleware/asyncHandler');

const getPublicTeacher = asyncHandler(async (req, res) => {
  const data = await schoolService.getPublicTeacherProfile(req.params.teacherCode);
  res.json(data);
});

module.exports = { getPublicTeacher };
