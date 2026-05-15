const { AppError } = require('../errors/AppError');
const { parseAcademicYear, parsePositiveInt } = require('./_helpers');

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
