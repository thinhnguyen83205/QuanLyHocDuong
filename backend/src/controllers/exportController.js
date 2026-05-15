const exportService = require('../services/exportService');
const { asyncHandler } = require('../middleware/asyncHandler');

const postJob = asyncHandler(async (req, res) => {
  const out = await exportService.enqueueReportOverviewExport(req.user.id, req.body || {});
  res.status(202).json(out);
});

const getJob = asyncHandler(async (req, res) => {
  const job = await exportService.assertJobOwner(req.user.id, String(req.params.id));
  const { resultBase64: _resultBase64, ...rest } = job;
  res.json(rest);
});

const downloadJob = asyncHandler(async (req, res) => {
  const job = await exportService.assertJobOwner(req.user.id, String(req.params.id));
  if (job.status !== 'done' || !job.resultBase64) {
    return res.status(400).json({ error: 'File chưa sẵn sàng hoặc job thất bại' });
  }
  const buf = Buffer.from(String(job.resultBase64), 'base64');
  res.setHeader('Content-Type', job.mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(job.fileName || 'export.xlsx')}"`);
  res.send(buf);
});

module.exports = { postJob, getJob, downloadJob };
