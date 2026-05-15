const { AppError } = require('../errors/AppError');

/**
 * Validate optional date string. Trả `undefined` nếu rỗng, ném `AppError` nếu sai.
 * @param {unknown} raw
 * @param {string} field
 */
function parseOptionalDate(raw, field) {
  if (raw == null || String(raw).trim() === '') return undefined;
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) {
    throw new AppError(`${field} không hợp lệ`, 400);
  }
  return String(raw);
}

/**
 * Validate năm học dạng "YYYY-YYYY" (vd 2025-2026). Trả về chuỗi "start-end" đã chuẩn hoá.
 * @param {unknown} raw
 * @param {string} [field='academicYear']
 */
function parseAcademicYear(raw, field = 'academicYear') {
  const value = String(raw || '').trim();
  const m = /^(\d{4})\s*[-/]\s*(\d{4})$/.exec(value);
  if (!m) {
    throw new AppError(`${field} phải theo định dạng YYYY-YYYY`, 400);
  }
  const start = Number(m[1]);
  const end = Number(m[2]);
  if (end !== start + 1) {
    throw new AppError(`${field} không hợp lệ (ví dụ: 2025-2026)`, 400);
  }
  return `${start}-${end}`;
}

/**
 * Validate năm dương lịch trong khoảng 2000-2099.
 * @param {unknown} raw
 * @param {string} [field='năm']
 */
function parseCalendarYear(raw, field = 'năm') {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 2000 || n > 2099) {
    throw new AppError(`${field} phải hợp lệ (2000-2099)`, 400);
  }
  return String(n);
}

/**
 * Validate số nguyên dương.
 * @param {unknown} raw
 * @param {string} field
 */
function parsePositiveInt(raw, field) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) {
    throw new AppError(`${field} không hợp lệ`, 400);
  }
  return n;
}

module.exports = {
  parseOptionalDate,
  parseAcademicYear,
  parseCalendarYear,
  parsePositiveInt,
};
