const { AppError } = require('../errors/AppError');

function parseGrade(value) {
  const n = typeof value === 'string' ? Number.parseInt(value, 10) : Number(value);
  if (!Number.isFinite(n) || n < 1 || n > 12) return null;
  return n;
}

function parseCapacity(value, fallback = 40) {
  if (value == null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1 || n > 200) return null;
  return Math.trunc(n);
}

/**
 * @param {Record<string, unknown>} body
 * @returns {{ name: string, grade: number, teacher?: string, teacherId?: number|null, capacity: number, room: string|null }}
 */
function validateCreate(body) {
  const name = String(body.name ?? '').trim();
  if (!name) throw new AppError('Tên lớp không được để trống', 400);

  const grade = parseGrade(body.grade);
  if (grade == null) throw new AppError('Khối không hợp lệ (1–12)', 400);

  const capacity = parseCapacity(body.capacity, 40);
  if (capacity == null) throw new AppError('Sức chứa không hợp lệ', 400);

  const room = body.room != null && String(body.room).trim() !== '' ? String(body.room).trim() : null;

  let teacherId = null;
  if (body.teacherId != null && body.teacherId !== '') {
    const tid = Number(body.teacherId);
    if (!Number.isInteger(tid) || tid < 1) throw new AppError('teacherId không hợp lệ', 400);
    teacherId = tid;
  }

  const teacher = body.teacher != null && String(body.teacher).trim() !== '' ? String(body.teacher).trim() : undefined;

  return { name, grade, teacher, teacherId, capacity, room };
}

/**
 * @param {Record<string, unknown>} body
 */
function validateUpdate(body) {
  /** @type {Record<string, unknown>} */
  const out = {};

  if (body.name !== undefined) {
    const name = String(body.name ?? '').trim();
    if (!name) throw new AppError('Tên lớp không được để trống', 400);
    out.name = name;
  }

  if (body.grade !== undefined) {
    const grade = parseGrade(body.grade);
    if (grade == null) throw new AppError('Khối không hợp lệ (1–12)', 400);
    out.grade = grade;
  }

  if (body.capacity !== undefined) {
    const capacity = parseCapacity(body.capacity, 40);
    if (capacity == null) throw new AppError('Sức chứa không hợp lệ', 400);
    out.capacity = capacity;
  }

  if (body.room !== undefined) {
    out.room = body.room != null && String(body.room).trim() !== '' ? String(body.room).trim() : null;
  }

  if (body.teacherId !== undefined) {
    if (body.teacherId === null || body.teacherId === '') {
      out.teacherId = null;
    } else {
      const tid = Number(body.teacherId);
      if (!Number.isInteger(tid) || tid < 1) throw new AppError('teacherId không hợp lệ', 400);
      out.teacherId = tid;
    }
  }

  if (body.teacher !== undefined) {
    const t = String(body.teacher ?? '').trim();
    out.teacher = t || undefined;
  }

  return out;
}

module.exports = { validateCreate, validateUpdate };
