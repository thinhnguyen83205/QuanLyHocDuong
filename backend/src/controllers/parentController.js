const parentService = require('../services/parentService');
const { asyncHandler } = require('../middleware/asyncHandler');

const getMyProfile = asyncHandler(async (req, res) => {
  const parent = await parentService.getParentProfileByUserId(req.user.id);
  const mapped = parentService.mapMyProfile(parent);
  if (!mapped) {
    return res.status(404).json({ error: 'Không tìm thấy hồ sơ phụ huynh' });
  }
  res.json(mapped);
});

const listParents = asyncHandler(async (_req, res) => {
  const parents = await parentService.listParents();
  res.json({ parents });
});

const createParent = asyncHandler(async (req, res) => {
  const result = await parentService.createParentAccount(req.body || {});
  res.status(201).json(result);
});

const linkStudent = asyncHandler(async (req, res) => {
  const parentId = Number(req.params.parentId);
  if (!Number.isInteger(parentId) || parentId < 1) {
    return res.status(400).json({ error: 'parentId không hợp lệ' });
  }
  await parentService.linkStudentToParent(parentId, req.body || {});
  res.json({ ok: true });
});

module.exports = { getMyProfile, listParents, createParent, linkStudent };
