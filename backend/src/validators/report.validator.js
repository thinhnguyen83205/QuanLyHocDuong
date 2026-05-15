const { AppError } = require('../errors/AppError');
const { parseAcademicYear, parseCalendarYear } = require('./_helpers');

/** @param {Record<string, unknown>} query */
function validateReportOverviewQuery(query) {
  const periodType = String(query.periodType || '').trim().toLowerCase();
  if (periodType !== 'academic_year' && periodType !== 'calendar_year') {
    throw new AppError('periodType phải là academic_year hoặc calendar_year', 400);
  }
  const rawValue = String(query.periodValue || '').trim();
  if (!rawValue) throw new AppError('periodValue là bắt buộc', 400);
  const periodValue =
    periodType === 'academic_year'
      ? parseAcademicYear(rawValue, 'periodValue')
      : parseCalendarYear(rawValue, 'periodValue');
  return { periodType, periodValue };
}

module.exports = { validateReportOverviewQuery };
