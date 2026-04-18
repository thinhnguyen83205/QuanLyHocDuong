const { AppError } = require('../errors/AppError');

function parseAcademicYear(raw) {
  const value = String(raw || '').trim();
  const m = /^(\d{4})\s*[-/]\s*(\d{4})$/.exec(value);
  if (!m) throw new AppError('academicYear phải theo định dạng YYYY-YYYY', 400);
  const start = Number(m[1]);
  const end = Number(m[2]);
  if (end !== start + 1) throw new AppError('academicYear không hợp lệ (ví dụ: 2025-2026)', 400);
  return `${start}-${end}`;
}

function parsePositiveInt(raw, field) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new AppError(`${field} không hợp lệ`, 400);
  return n;
}

/** @param {Record<string, unknown>} body */
function validateCreateTimetable(body) {
  const classId = parsePositiveInt(body.classId, 'classId');
  const teacherId = parsePositiveInt(body.teacherId, 'teacherId');
  const dayOfWeek = Number(body.dayOfWeek);
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 2 || dayOfWeek > 7) {
    throw new AppError('dayOfWeek phải từ 2 đến 7', 400);
  }
  const period = Number(body.period);
  if (!Number.isInteger(period) || period < 1 || period > 10) {
    throw new AppError('period phải từ 1 đến 10', 400);
  }
  const subjectCode = String(body.subjectCode || '').trim().toUpperCase();
  if (!subjectCode) throw new AppError('subjectCode là bắt buộc', 400);
  const academicYear = parseAcademicYear(body.academicYear);
  return { classId, teacherId, subjectCode, academicYear, dayOfWeek, period };
}

/** @param {Record<string, unknown>} query */
function validateListTimetableQuery(query) {
  const out = {};
  if (query.academicYear != null && String(query.academicYear).trim() !== '') {
    out.academicYear = parseAcademicYear(query.academicYear);
  }
  if (query.teacherId != null && String(query.teacherId).trim() !== '') {
    out.teacherId = parsePositiveInt(query.teacherId, 'teacherId');
  }
  if (query.classId != null && String(query.classId).trim() !== '') {
    out.classId = parsePositiveInt(query.classId, 'classId');
  }
  return out;
}

module.exports = { validateCreateTimetable, validateListTimetableQuery };
