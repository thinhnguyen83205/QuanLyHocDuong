const leaveRequestService = require('../services/leaveRequestService');
const { asyncHandler } = require('../middleware/asyncHandler');

const create = asyncHandler(async (req, res) => {
  const row = await leaveRequestService.createLeaveRequest(req, req.body || {});
  res.status(201).json(row);
});

const list = asyncHandler(async (req, res) => {
  const rows = await leaveRequestService.listLeaveRequests(req, req.query || {});
  res.json({ items: rows });
});

const review = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: 'id không hợp lệ' });
  }
  const row = await leaveRequestService.reviewLeaveRequest(id, req, req.body || {});
  res.json(row);
});

module.exports = { create, list, review };
