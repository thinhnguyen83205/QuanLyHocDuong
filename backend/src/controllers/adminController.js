const adminService = require('../services/adminService');
const { asyncHandler } = require('../middleware/asyncHandler');

const resetStudentPassword = asyncHandler(async (req, res) => {
  const { studentId, newPassword } = req.body || {};
  await adminService.resetStudentPassword({ studentId, newPassword });
  res.json({ ok: true });
});

const patchStudentAccount = asyncHandler(async (req, res) => {
  const { isActive, accountStatus, studyStatus } = req.body || {};
  const result = await adminService.setStudentStatuses({
    studentId: req.params.id,
    isActive,
    accountStatus,
    studyStatus,
  });
  res.json(result);
});

module.exports = { resetStudentPassword, patchStudentAccount };
