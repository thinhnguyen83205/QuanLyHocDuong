const gradeAppealService = require('../services/gradeAppealService');
const { asyncHandler } = require('../middleware/asyncHandler');

const create = asyncHandler(async (req, res) => {
  const row = await gradeAppealService.createAppeal(req, req.body || {});
  res.status(201).json(row);
});

const list = asyncHandler(async (req, res) => {
  const items = await gradeAppealService.listAppeals(req, req.query || {});
  res.json({ items });
});

const review = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: 'id không hợp lệ' });
  }
  const row = await gradeAppealService.reviewAppeal(id, req, req.body || {});
  res.json(row);
});

module.exports = { create, list, review };
