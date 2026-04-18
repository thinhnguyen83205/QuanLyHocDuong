const { AppError } = require('../errors/AppError');

function parseOptionalDate(raw, field) {
  if (raw == null || String(raw).trim() === '') return undefined;
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) throw new AppError(`${field} không hợp lệ`, 400);
  return String(raw);
}

/** @param {Record<string, unknown>} body */
function validateCreateStudent(body) {
  const email = String(body.email || '').trim().toLowerCase();
  if (!email) throw new AppError('Email bắt buộc', 400);
  const name = String(body.name || '').trim();
  if (!name) throw new AppError('Họ tên bắt buộc', 400);
  parseOptionalDate(body.dob, 'dob');
  return { ...body, email, name };
}

/** @param {Record<string, unknown>} body */
function validateCreateStudentComplete(body) {
  const name = String(body.name || '').trim();
  if (!name) throw new AppError('Họ tên bắt buộc', 400);
  const cccd = String(body.cccd || '').trim();
  if (!cccd) throw new AppError('CCCD bắt buộc', 400);
  parseOptionalDate(body.dob, 'dob');
  return { ...body, name, cccd };
}

/** @param {Record<string, unknown>} body */
function validateUpdateStudent(body) {
  if (!body || typeof body !== 'object') throw new AppError('Dữ liệu cập nhật không hợp lệ', 400);
  if (body.dob !== undefined) parseOptionalDate(body.dob, 'dob');
  if (body.email !== undefined && String(body.email).trim() === '') {
    throw new AppError('email không được rỗng', 400);
  }
  return body;
}

module.exports = { validateCreateStudent, validateCreateStudentComplete, validateUpdateStudent };
