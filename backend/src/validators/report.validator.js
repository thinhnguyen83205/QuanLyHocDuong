const { AppError } = require('../errors/AppError');

function parseAcademicYear(raw) {
  const value = String(raw || '').trim();
  const m = /^(\d{4})\s*[-/]\s*(\d{4})$/.exec(value);
  if (!m) throw new AppError('periodValue phải theo định dạng YYYY-YYYY', 400);
  const start = Number(m[1]);
  const end = Number(m[2]);
  if (end !== start + 1) throw new AppError('Năm học không hợp lệ (ví dụ: 2025-2026)', 400);
  return `${start}-${end}`;
}

function parseCalendarYear(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 2000 || n > 2099) {
    throw new AppError('periodValue phải là năm hợp lệ (2000-2099)', 400);
  }
  return String(n);
}

/** @param {Record<string, unknown>} query */
function validateReportOverviewQuery(query) {
  const periodType = String(query.periodType || '').trim().toLowerCase();
  if (periodType !== 'academic_year' && periodType !== 'calendar_year') {
    throw new AppError('periodType phải là academic_year hoặc calendar_year', 400);
  }
  const rawValue = String(query.periodValue || '').trim();
  if (!rawValue) throw new AppError('periodValue là bắt buộc', 400);
  const periodValue = periodType === 'academic_year' ? parseAcademicYear(rawValue) : parseCalendarYear(rawValue);
  return { periodType, periodValue };
}

module.exports = { validateReportOverviewQuery };
