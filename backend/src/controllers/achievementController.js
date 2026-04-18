const achievementService = require('../services/achievementService');
const { asyncHandler } = require('../middleware/asyncHandler');

const postAchievement = asyncHandler(async (req, res) => {
  const row = await achievementService.createAchievement(req.body || {}, req.user.id);
  res.status(201).json(row);
});

const getAchievements = asyncHandler(async (req, res) => {
  const rows = await achievementService.listAchievements(req.query || {}, req.user);
  res.json(rows);
});

const putAchievement = asyncHandler(async (req, res) => {
  const row = await achievementService.updateAchievement(req.params.id, req.body || {});
  res.json(row);
});

const deleteAchievement = asyncHandler(async (req, res) => {
  const out = await achievementService.softDeleteAchievement(req.params.id, req.user.id);
  res.json(out);
});

module.exports = {
  postAchievement,
  getAchievements,
  putAchievement,
  deleteAchievement,
};
