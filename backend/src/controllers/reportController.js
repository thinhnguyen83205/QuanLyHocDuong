const { asyncHandler } = require('../middleware/asyncHandler');
const reportService = require('../services/reportService');

const getOverview = asyncHandler(async (req, res) => {
  const row = await reportService.getOverview({
    periodType: req.query.periodType,
    periodValue: req.query.periodValue,
  });
  res.json(row);
});

module.exports = { getOverview };
