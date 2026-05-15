const classService = require('../services/classService');
const weeklyHighlightService = require('../services/weeklyHighlightService');
const { validateCreate, validateUpdate } = require('../validators/class.validator');
const { asyncHandler } = require('../middleware/asyncHandler');
const { AppError } = require('../errors/AppError');

const getAll = asyncHandler(async (_req, res) => {
  const data = await classService.getAll();
  res.json(data);
});

const getDetail = asyncHandler(async (req, res) => {
  const data = await classService.getById(req.params.id, req.user);
  if (!data) throw new AppError('Không tìm thấy lớp', 404);
  res.json(data);
});

const getWeeklyHighlights = asyncHandler(async (req, res) => {
  const data = await weeklyHighlightService.getClassWeekSheet(req.params.id, req.query.yearWeek);
  if (!data) throw new AppError('Không tìm thấy lớp', 404);
  res.json(data);
});

const putWeeklyHighlights = asyncHandler(async (req, res) => {
  const data = await weeklyHighlightService.putClassWeekSheet(req.params.id, req.user, req.body || {});
  res.json(data);
});

const create = asyncHandler(async (req, res) => {
  const parsed = validateCreate(req.body);
  const row = await classService.create(parsed);
  res.status(201).json(row);
});

const update = asyncHandler(async (req, res) => {
  const patch = validateUpdate(req.body);
  if (Object.keys(patch).length === 0) {
    throw new AppError('Không có dữ liệu cập nhật', 400);
  }
  const row = await classService.update(req.params.id, patch);
  if (!row) throw new AppError('Không tìm thấy lớp', 404);
  res.json(row);
});

const remove = asyncHandler(async (req, res) => {
  const ok = await classService.remove(req.params.id);
  if (!ok) throw new AppError('Không tìm thấy hoặc còn ràng buộc', 404);
  res.status(204).send();
});

module.exports = { getAll, getDetail, getWeeklyHighlights, putWeeklyHighlights, create, update, remove };
