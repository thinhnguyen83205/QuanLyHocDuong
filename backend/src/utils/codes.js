const crypto = require('crypto');
const { Prisma } = require('@prisma/client');

const STUDENT_PREFIX = 'HS';
const TEACHER_PREFIX = 'GV';

/** Độ dài phần số tuần tự trong mã học sinh / giáo viên */
const STUDENT_SEQ_DIGITS = 4;
const STUDENT_SEQ_MAX = 10 ** STUDENT_SEQ_DIGITS - 1;
const TEACHER_SEQ_DIGITS = 4;
const TEACHER_SEQ_MAX = 10 ** TEACHER_SEQ_DIGITS - 1;

function randomSegment(len = 6) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(len);
  let s = '';
  for (let i = 0; i < len; i += 1) {
    s += alphabet[bytes[i] % alphabet.length];
  }
  return s;
}

/**
 * @param {unknown} raw
 * @returns {number}
 */
function parseIntakeYear(raw) {
  const n = parseInt(String(raw ?? '').trim(), 10);
  if (!Number.isFinite(n) || n < 2000 || n > 2099) {
    throw new Error('Năm nhập học không hợp lệ (2000–2099)');
  }
  return n;
}

/**
 * @param {unknown} raw
 * @returns {string} 4 ký tự A–Z
 */
function parseMajorCode(raw) {
  const s = String(raw ?? '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!/^[A-Z]{4}$/.test(s)) {
    throw new Error('Mã ngành phải gồm đúng 4 chữ cái Latin (A–Z)');
  }
  return s;
}

/**
 * YY: hai số cuối năm nhập học
 * @param {number} intakeYear
 */
function intakeYearToYy(intakeYear) {
  const yy = intakeYear % 100;
  return String(yy).padStart(2, '0');
}

/**
 * @param {number} intakeYear
 * @param {string} major4 parseMajorCode
 * @param {number} seq 1…9999
 */
function buildStudentCode(intakeYear, major4, seq) {
  return `${STUDENT_PREFIX}${intakeYearToYy(intakeYear)}${major4}${String(seq).padStart(STUDENT_SEQ_DIGITS, '0')}`;
}

/**
 * Mã giáo viên: GV + YY + MAJOR + 4 số
 * @param {number} intakeYear
 * @param {string} major4
 * @param {number} seq 1…9999
 */
function buildTeacherCode(intakeYear, major4, seq) {
  return `${TEACHER_PREFIX}${intakeYearToYy(intakeYear)}${major4}${String(seq).padStart(TEACHER_SEQ_DIGITS, '0')}`;
}

/**
 * Cấp số tuần tự tiếp theo (atomic, an toàn concurrent) theo (năm + ngành).
 * @param {import('@prisma/client').PrismaClient | import('@prisma/client').Prisma.TransactionClient} db
 * @param {number} intakeYear
 * @param {string} major4
 * @returns {Promise<number>}
 */
async function allocateNextStudentSequence(db, intakeYear, major4) {
  const rows = await db.$queryRaw(
    Prisma.sql`
      INSERT INTO "StudentCounter" ("intakeYear", "majorCode", "lastNumber")
      VALUES (${intakeYear}, ${major4}::CHAR(4), 1)
      ON CONFLICT ("intakeYear", "majorCode")
      DO UPDATE SET "lastNumber" = "StudentCounter"."lastNumber" + 1
      RETURNING "lastNumber"
    `,
  );
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row || row.lastNumber == null) {
    throw new Error('Không cấp được số thứ tự mã học sinh');
  }
  const n = Number(row.lastNumber);
  if (!Number.isFinite(n) || n < 1 || n > STUDENT_SEQ_MAX) {
    throw new Error('Hết dải mã học sinh (tối đa 9999 / năm / ngành)');
  }
  return n;
}

/**
 * @param {import('@prisma/client').PrismaClient | import('@prisma/client').Prisma.TransactionClient} db
 */
async function allocateNextTeacherSequence(db, intakeYear, major4) {
  const rows = await db.$queryRaw(
    Prisma.sql`
      INSERT INTO "TeacherCounter" ("intakeYear", "majorCode", "lastNumber")
      VALUES (${intakeYear}, ${major4}::CHAR(4), 1)
      ON CONFLICT ("intakeYear", "majorCode")
      DO UPDATE SET "lastNumber" = "TeacherCounter"."lastNumber" + 1
      RETURNING "lastNumber"
    `,
  );
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row || row.lastNumber == null) {
    throw new Error('Không cấp được số thứ tự mã giáo viên');
  }
  const n = Number(row.lastNumber);
  if (!Number.isFinite(n) || n < 1 || n > TEACHER_SEQ_MAX) {
    throw new Error('Hết dải mã giáo viên (tối đa 9999 / năm / ngành)');
  }
  return n;
}

/**
 * Sinh mã học sinh duy nhất: HS + YY + MAJOR + 4 số (tăng dần theo năm + ngành).
 * @param {import('@prisma/client').PrismaClient | import('@prisma/client').Prisma.TransactionClient} db
 * @param {{ intakeYear: unknown, majorCode: unknown }} opts
 */
async function generateUniqueStudentCode(db, opts) {
  const intakeYear = parseIntakeYear(opts.intakeYear);
  const major4 = parseMajorCode(opts.majorCode);
  const seq = await allocateNextStudentSequence(db, intakeYear, major4);
  return buildStudentCode(intakeYear, major4, seq);
}

/**
 * Mã GV + YY + MAJOR + 4 số (atomic qua TeacherCounter).
 * @param {import('@prisma/client').PrismaClient | import('@prisma/client').Prisma.TransactionClient} db
 * @param {{ intakeYear: unknown, majorCode: unknown }} opts
 */
async function generateUniqueTeacherCode(db, opts) {
  if (opts && opts.intakeYear != null && opts.majorCode != null) {
    const intakeYear = parseIntakeYear(opts.intakeYear);
    const major4 = parseMajorCode(opts.majorCode);
    const seq = await allocateNextTeacherSequence(db, intakeYear, major4);
    return buildTeacherCode(intakeYear, major4, seq);
  }
  for (let i = 0; i < 24; i += 1) {
    const code = `${TEACHER_PREFIX}${randomSegment(6)}`;
    const ex = await db.teacher.findUnique({ where: { teacherCode: code } });
    if (!ex) return code;
  }
  throw new Error('Could not allocate unique teacherCode');
}

/**
 * Chuẩn hóa mã từ chuỗi quét QR: định dạng mới HS + YY + MAJOR + 4 số, hoặc mã cũ.
 */
function normalizeStudentCode(raw) {
  const s = String(raw ?? '').trim().toUpperCase();
  const m = /(HS(?:\d{2}[A-Z]{4}\d{4}|[A-Z0-9]{6,12}))/i.exec(s);
  return m ? m[1].toUpperCase() : s.replace(/\s+/g, '');
}

/**
 * Nănh / năm nhập học dùng nội bộ để sinh mã tuần tự — mặc định năm hiện tại + CNTT khi client không gửi.
 * @param {Record<string, unknown>} [body]
 * @returns {{ intakeYear: number, majorCode: string }}
 */
function resolveIntakeYearMajor(body = {}) {
  let intakeYear = new Date().getFullYear();
  let majorCode = 'CNTT';
  try {
    if (body.intakeYear != null && String(body.intakeYear).trim() !== '') {
      intakeYear = parseIntakeYear(body.intakeYear);
    }
  } catch {
    intakeYear = new Date().getFullYear();
  }
  try {
    if (body.majorCode != null && String(body.majorCode).trim() !== '') {
      majorCode = parseMajorCode(body.majorCode);
    }
  } catch {
    majorCode = 'CNTT';
  }
  return { intakeYear, majorCode };
}

module.exports = {
  STUDENT_PREFIX,
  TEACHER_PREFIX,
  STUDENT_SEQ_DIGITS,
  STUDENT_SEQ_MAX,
  TEACHER_SEQ_DIGITS,
  TEACHER_SEQ_MAX,
  parseIntakeYear,
  parseMajorCode,
  intakeYearToYy,
  buildStudentCode,
  buildTeacherCode,
  allocateNextStudentSequence,
  allocateNextTeacherSequence,
  generateUniqueStudentCode,
  generateUniqueTeacherCode,
  normalizeStudentCode,
  resolveIntakeYearMajor,
};
