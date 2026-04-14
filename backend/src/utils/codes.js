const crypto = require('crypto');
const { Prisma } = require('@prisma/client');
const { AppError } = require('../errors/AppError');

const STUDENT_PREFIX = 'HS';
const TEACHER_PREFIX = 'GV';

/** Mã ngành: đúng 4 chữ Latin in hoa */
const MAJOR_CODE_REGEX = /^[A-Z]{4}$/;

const INTAKE_YEAR_MIN = 1990;
const INTAKE_YEAR_MAX = 2100;

const STUDENT_CODE_NEW_REGEX = /^HS(\d{2})([A-Z]{4})(\d{4})$/;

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
 * @returns {string}
 */
function normalizeMajorCode(raw) {
  return String(raw ?? '')
    .trim()
    .toUpperCase();
}

/**
 * @param {unknown} raw
 * @throws {AppError}
 */
function assertValidMajorCode(raw) {
  const code = normalizeMajorCode(raw);
  if (!MAJOR_CODE_REGEX.test(code)) {
    throw new AppError('Mã ngành phải gồm đúng 4 chữ cái Latin in hoa (A–Z)', 400);
  }
  return code;
}

/**
 * @param {unknown} raw
 * @returns {number}
 * @throws {AppError}
 */
function parseIntakeYear(raw) {
  const n = typeof raw === 'number' ? raw : parseInt(String(raw ?? '').trim(), 10);
  if (!Number.isInteger(n) || n < INTAKE_YEAR_MIN || n > INTAKE_YEAR_MAX) {
    throw new AppError(
      `Năm nhập học phải là số nguyên từ ${INTAKE_YEAR_MIN} đến ${INTAKE_YEAR_MAX}`,
      400,
    );
  }
  return n;
}

/**
 * @param {number} intakeYear
 * @param {string} majorCode4
 * @param {number} seq 1…9999
 */
function buildStudentCode(intakeYear, majorCode4, seq) {
  const yy = String(intakeYear).slice(-2).padStart(2, '0');
  const num = String(seq).padStart(4, '0');
  return `${STUDENT_PREFIX}${yy}${majorCode4}${num}`;
}

/**
 * Atomic: tăng seq trong một câu lệnh (an toàn concurrent).
 * @param {import('@prisma/client').Prisma.TransactionClient} tx
 * @param {number} intakeYear
 * @param {string} majorCode4
 * @returns {Promise<number>}
 */
async function allocateNextStudentSequence(tx, intakeYear, majorCode4) {
  const rows = await tx.$queryRaw(Prisma.sql`
    INSERT INTO "StudentCounter" ("intakeYear", "majorCode", "seq")
    VALUES (${intakeYear}, ${majorCode4}, 1)
    ON CONFLICT ("intakeYear", "majorCode")
    DO UPDATE SET "seq" = "StudentCounter"."seq" + 1
    RETURNING "seq"
  `);
  const seq = rows?.[0]?.seq;
  if (!Number.isInteger(seq) || seq < 1) {
    throw new Error('StudentCounter RETURNING failed');
  }
  if (seq > 9999) {
    throw new AppError('Đã hết dải mã (9999) cho năm nhập học và ngành này', 409);
  }
  return seq;
}

/**
 * Sinh mã học sinh duy nhất: HS + YY + MAJOR + 4 số.
 * @param {import('@prisma/client').PrismaClient | import('@prisma/client').Prisma.TransactionClient} db
 * @param {{ intakeYear: number, majorCode: string }} opts
 */
async function generateUniqueStudentCode(db, opts) {
  const intakeYear = parseIntakeYear(opts?.intakeYear);
  const majorCode = assertValidMajorCode(opts?.majorCode);
  const seq = await allocateNextStudentSequence(db, intakeYear, majorCode);
  const code = buildStudentCode(intakeYear, majorCode, seq);
  const ex = await db.student.findUnique({ where: { studentCode: code } });
  if (ex) {
    throw new AppError('Mã học sinh trùng — vui lòng thử lại', 409);
  }
  return code;
}

/**
 * @param {import('@prisma/client').PrismaClient | import('@prisma/client').Prisma.TransactionClient} db
 */
async function generateUniqueTeacherCode(db) {
  for (let i = 0; i < 24; i += 1) {
    const code = `${TEACHER_PREFIX}${randomSegment(6)}`;
    const ex = await db.teacher.findUnique({ where: { teacherCode: code } });
    if (!ex) return code;
  }
  throw new Error('Could not allocate unique teacherCode');
}

/** Chuẩn hóa mã từ chuỗi quét QR (có thể kèm URL hoặc ký tự thừa). */
function normalizeStudentCode(raw) {
  const s = String(raw || '').trim().toUpperCase();
  const mNew = STUDENT_CODE_NEW_REGEX.exec(s);
  if (mNew) {
    return `${STUDENT_PREFIX}${mNew[1]}${mNew[2]}${mNew[3]}`;
  }
  const mLegacy = /(HS[A-Z0-9]{6,12})/i.exec(s);
  if (mLegacy) {
    return mLegacy[1].toUpperCase();
  }
  return s.replace(/\s+/g, '');
}

/** Kiểm tra định dạng mã ngành (4 chữ in hoa). */
function isValidMajorCodeFormat(raw) {
  return MAJOR_CODE_REGEX.test(normalizeMajorCode(raw));
}

module.exports = {
  STUDENT_PREFIX,
  TEACHER_PREFIX,
  MAJOR_CODE_REGEX,
  normalizeMajorCode,
  assertValidMajorCode,
  parseIntakeYear,
  buildStudentCode,
  generateUniqueStudentCode,
  generateUniqueTeacherCode,
  normalizeStudentCode,
  isValidMajorCodeFormat,
  STUDENT_CODE_NEW_REGEX,
};
