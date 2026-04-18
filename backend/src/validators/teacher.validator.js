const { AppError } = require('../errors/AppError');

function parseOptionalDate(raw, field) {
  if (raw == null || String(raw).trim() === '') return undefined;
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) throw new AppError(`${field} không hợp lệ`, 400);
  return String(raw);
}

/** @param {Record<string, unknown>} body */
function validateCreateTeacher(body) {
  const name = String(body.name || '').trim();
  if (!name) throw new AppError('Họ tên bắt buộc', 400);
  const subject = String(body.subject || '').trim();
  if (!subject) throw new AppError('Môn giảng dạy bắt buộc', 400);
  const cccd = String(body.cccd || '').trim();
  if (!cccd) throw new AppError('CCCD bắt buộc', 400);
  const intakeYear = Number(body.intakeYear);
  if (!Number.isInteger(intakeYear) || intakeYear < 2000 || intakeYear > 2099) {
    throw new AppError('intakeYear không hợp lệ', 400);
  }
  const majorCode = String(body.majorCode || '')
    .trim()
    .toUpperCase();
  if (!/^[A-Z]{4}$/.test(majorCode)) {
    throw new AppError('majorCode phải gồm đúng 4 chữ cái A-Z', 400);
  }
  const dateOfBirth = parseOptionalDate(body.dateOfBirth, 'dateOfBirth');
  return { ...body, name, subject, cccd, intakeYear, majorCode, ...(dateOfBirth !== undefined && { dateOfBirth }) };
}

/** @param {Record<string, unknown>} body */
function validatePatchTeacher(body) {
  if (!body || typeof body !== 'object') throw new AppError('Dữ liệu cập nhật không hợp lệ', 400);
  if (body.dateOfBirth !== undefined) {
    parseOptionalDate(body.dateOfBirth, 'dateOfBirth');
  }
  if (body.intakeYear !== undefined && body.intakeYear !== '') {
    const intakeYear = Number(body.intakeYear);
    if (!Number.isInteger(intakeYear) || intakeYear < 2000 || intakeYear > 2099) {
      throw new AppError('intakeYear không hợp lệ', 400);
    }
  }
  if (body.majorCode !== undefined && body.majorCode !== '') {
    const majorCode = String(body.majorCode).trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(majorCode)) {
      throw new AppError('majorCode phải gồm đúng 4 chữ cái A-Z', 400);
    }
  }
  return body;
}

module.exports = { validateCreateTeacher, validatePatchTeacher };
