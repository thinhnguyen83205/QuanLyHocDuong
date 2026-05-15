const notificationService = require('../services/notificationService');
const { asyncHandler } = require('../middleware/asyncHandler');

const listNotifications = asyncHandler(async (req, res) => {
  const classId = req.query.classId != null ? Number(req.query.classId) : undefined;
  const data = await notificationService.listNotifications(req.user.id, req.user.role, {
    classId: Number.isFinite(classId) ? classId : undefined,
  });
  res.json(data);
});

const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await notificationService.unreadCount(req.user.id, req.user.role);
  res.json({ count });
});

const createNotification = asyncHandler(async (req, res) => {
  const row = await notificationService.createNotification(req.user.id, req.user.role, req.body || {});
  res.status(201).json(row);
});

const markRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markRead(req.user.id, req.user.role, req.params.id);
  res.json(result);
});

const removeNotification = asyncHandler(async (req, res) => {
  await notificationService.deleteNotification(req.user.id, req.user.role, req.params.id);
  res.status(204).send();
});

const createSchoolWide = asyncHandler(async (req, res) => {
  const row = await notificationService.createSchoolWideNotification(req.user.id, req.user.role, req.body || {});
  res.status(201).json(row);
});

const markSchoolWideRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markSchoolWideRead(req.user.id, req.user.role, req.params.id);
  res.json(result);
});

const removeSchoolWide = asyncHandler(async (req, res) => {
  await notificationService.deleteSchoolWideNotification(req.user.id, req.user.role, req.params.id);
  res.status(204).send();
});

module.exports = {
  listNotifications,
  getUnreadCount,
  createNotification,
  markRead,
  removeNotification,
  createSchoolWide,
  markSchoolWideRead,
  removeSchoolWide,
};
