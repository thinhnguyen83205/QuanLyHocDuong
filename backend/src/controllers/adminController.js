const adminService = require('../services/adminService');
const { asyncHandler } = require('../middleware/asyncHandler');

const resetStudentPassword = asyncHandler(async (req, res) => {
  const { studentId, newPassword } = req.body || {};
  await adminService.resetStudentPassword({ studentId, newPassword });
  res.json({ ok: true });
});

const patchStudentAccount = asyncHandler(async (req, res) => {
  const { isActive } = req.body || {};
  const result = await adminService.setStudentAccountActive({
    studentId: req.params.id,
    isActive,
  });
  res.json(result);
});

module.exports = { resetStudentPassword, patchStudentAccount };
