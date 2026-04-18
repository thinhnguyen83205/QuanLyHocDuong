const XLSX = require('xlsx');
const reportService = require('./reportService');
const { AppError } = require('../errors/AppError');
const { saveJob, getJob, newJobId } = require('./exportJobStore');
const { emitToUser } = require('../socket');

/**
 * @param {Record<string, unknown>} obj
 */
function flattenForSheet(obj) {
  const rows = [];
  const walk = (prefix, val) => {
    if (val == null) {
      rows.push({ key: prefix, value: '' });
      return;
    }
    if (typeof val !== 'object' || val instanceof Date) {
      rows.push({ key: prefix, value: String(val) });
      return;
    }
    if (Array.isArray(val)) {
      rows.push({ key: prefix, value: JSON.stringify(val) });
      return;
    }
    for (const [k, v] of Object.entries(val)) {
      walk(prefix ? `${prefix}.${k}` : k, v);
    }
  };
  walk('', obj);
  return rows;
}

/**
 * @param {{ periodType: string, periodValue: string }} q
 */
async function buildReportOverviewXlsxBuffer(q) {
  const overview = await reportService.getOverview(q);
  const rows = flattenForSheet(overview);
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'TongHop');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

/**
 * @param {number} userId
 * @param {{ periodType: string, periodValue: string, format?: string }} body
 */
async function enqueueReportOverviewExport(userId, body) {
  const periodType = String(body.periodType || '').trim();
  const periodValue = String(body.periodValue || '').trim();
  if (!periodType || !periodValue) {
    throw new AppError('periodType và periodValue là bắt buộc', 400);
  }
  const format = String(body.format || 'xlsx').toLowerCase();
  if (format !== 'xlsx') {
    throw new AppError('Hiện chỉ hỗ trợ format=xlsx', 400);
  }

  const jobId = newJobId();
  const job = {
    id: jobId,
    type: 'report-overview',
    status: 'pending',
    requestedByUserId: userId,
    periodType,
    periodValue,
    format,
    createdAt: new Date().toISOString(),
  };

  await saveJob(jobId, job);
  setImmediate(async () => {
    await saveJob(jobId, { ...job, status: 'processing' });
    try {
      const buffer = await buildReportOverviewXlsxBuffer({ periodType, periodValue });
      const base64 = buffer.toString('base64');
      await saveJob(jobId, {
        ...job,
        status: 'done',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        fileName: `bao-cao-${periodType}-${String(periodValue).replace(/[^\w.-]+/g, '_')}.xlsx`,
        resultBase64: base64,
        finishedAt: new Date().toISOString(),
      });
      emitToUser(userId, 'export:ready', { jobId, type: 'report-overview' });
    } catch (e) {
      await saveJob(jobId, {
        ...job,
        status: 'failed',
        error: String(e?.message || e),
        finishedAt: new Date().toISOString(),
      });
      emitToUser(userId, 'export:failed', { jobId, error: String(e?.message || e) });
    }
  });

  return { jobId, status: 'pending' };
}

/**
 * @param {number} userId
 * @param {string} jobId
 */
async function assertJobOwner(userId, jobId) {
  const job = await getJob(jobId);
  if (!job) {
    throw new AppError('Không tìm thấy job', 404);
  }
  if (Number(job.requestedByUserId) !== Number(userId)) {
    throw new AppError('Không có quyền tải job này', 403);
  }
  return job;
}

module.exports = {
  enqueueReportOverviewExport,
  getJob,
  assertJobOwner,
  buildReportOverviewXlsxBuffer,
};
