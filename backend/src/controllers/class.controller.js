const classService = require('../services/class.service');
const { validateCreate, validateUpdate } = require('../validators/class.validator');
const { asyncHandler } = require('../middleware/asyncHandler');
const { AppError } = require('../errors/AppError');

exports.getAll = asyncHandler(async (req, res) => {
  const data = await classService.getAll();
  res.json({ success: true, data });
});

exports.getDetail = asyncHandler(async (req, res) => {
  const data = await classService.getById(req.params.id);
  if (!data) {
    return res.status(404).json({ success: false, error: 'Không tìm thấy lớp' });
  }
  res.json({ success: true, data });
});

exports.create = asyncHandler(async (req, res) => {
  const parsed = validateCreate(req.body);
  const row = await classService.create(parsed);
  res.status(201).json({ success: true, data: row });
});

exports.update = asyncHandler(async (req, res) => {
  const patch = validateUpdate(req.body);
  if (Object.keys(patch).length === 0) {
    throw new AppError('Không có dữ liệu cập nhật', 400);
  }
  const row = await classService.update(req.params.id, patch);
  if (!row) {
    return res.status(404).json({ success: false, error: 'Không tìm thấy lớp' });
  }
  res.json({ success: true, data: row });
});

exports.remove = asyncHandler(async (req, res) => {
  const ok = await classService.remove(req.params.id);
  if (!ok) {
    return res.status(404).json({ success: false, error: 'Không tìm thấy hoặc còn ràng buộc' });
  }
  res.json({ success: true, message: 'Deleted' });
});
