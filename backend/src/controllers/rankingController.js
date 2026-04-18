const rankingService = require('../services/rankingService');
const { asyncHandler } = require('../middleware/asyncHandler');

const getAchievementRanking = asyncHandler(async (req, res) => {
  const rows = await rankingService.getAchievementRankingByYear(req.query.year);
  res.json(rows);
});

const getCombinedRanking = asyncHandler(async (req, res) => {
  const rows = await rankingService.getCombinedRanking(req.query.year);
  res.json(rows);
});

module.exports = {
  getAchievementRanking,
  getCombinedRanking,
};
