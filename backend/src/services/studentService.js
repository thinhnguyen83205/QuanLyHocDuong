const XLSX = require('xlsx');
const QRCode = require('qrcode');
const prisma = require('../lib/prisma');
const { hashPassword } = require('../utils/password');
const { genderToVi, viToGender, avatarUrl } = require('../utils/schoolMappers');
const { AppError } = require('../errors/AppError');
const { generateUniqueStudentCode, parseIntakeYear, parseMajorCode, resolveIntakeYearMajor } = require('../utils/codes');
const { parseAndValidateCccd } = require('../utils/cccd');
const { assertCccdGloballyAvailable } = require('../utils/cccdAvailability');
const { allocateUniqueSchoolEmail } = require('../utils/studentEmail');
const { publicUrlForStoredPath, persistStudentUploads, removeStudentUploadDir } = require('../utils/studentFiles');
const { logger } = require('../lib/logger');

const DEFAULT_STUDENT_PASSWORD = 'student123';

function formatStudent(s) {
  const u = s.user;
  const hasLoggedIn = Boolean(u?.lastLoginAt);
  const avatar =
    s.avatarPath != null && String(s.avatarPath).trim() !== ''
      ? publicUrlForStoredPath(s.avatarPath)
      : avatarUrl(s.name);
  const cccdDigits = s.cccd != null ? String(s.cccd) : '';
  const cccdMasked =
    cccdDigits.length >= 4 ? `****${cccdDigits.slice(-4)}` : cccdDigits ? '****' : null;
  return {
    id: s.id,
    studentCode: s.studentCode,
    intakeYear: s.intakeYear,
    majorCode: s.majorCode,
    cccdMasked,
    name: s.name,
    dateOfBirth: s.dob.toISOString().slice(0, 10),
    gender: genderToVi(s.gender),
    address: s.address || '',
    phone: s.phone || '',
    email: u?.email || '',
    className: s.class?.name || '',
    parentName: s.parentName || '',
    parentPhone: s.parentPhone || '',
    avatar,
    documents: {
      graduationCertificate: publicUrlForStoredPath(s.graduationCertPath),
      birthCertificate: publicUrlForStoredPath(s.birthCertPath),
      idCardFront: publicUrlForStoredPath(s.idCardFrontPath),
      idCardBack: publicUrlForStoredPath(s.idCardBackPath),
    },
    studyStatus: s.studyStatus || 'STUDYING',
    accountStatus: u?.accountStatus || (u?.isActive === false ? 'BANNED' : 'ACTIVE'),
    accountDeletedAt: u?.accountDeletedAt ? u.accountDeletedAt.toISOString() : null,
    mustChangePassword: u?.mustChangePassword === true,
    accountActive:
      u?.isActive !== false &&
      u?.accountStatus !== 'BANNED' &&
      u?.accountStatus !== 'DELETED',
    hasLoggedIn,
    lastLoginAt: u?.lastLoginAt ? u.lastLoginAt.toISOString() : null,
  };
}

function parseId(id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) {
    throw new AppError('ID học sinh không hợp lệ', 400);
  }
  return n;
}

function normalizeAcademicYear(raw) {
  const v = String(raw || '').trim();
  const m = /^(\d{4})\s*[-/]\s*(\d{4})$/.exec(v);
  if (!m) {
    throw new AppError('academicYear phải theo định dạng YYYY-YYYY', 400);
  }
  const start = Number(m[1]);
  const end = Number(m[2]);
  if (end !== start + 1) {
    throw new AppError('academicYear không hợp lệ (ví dụ: 2025-2026)', 400);
  }
  return `${start}-${end}`;
}

function normalizeSubjectScores(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return raw;
  }
  const text = String(raw).trim();
  if (!text) return null;
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // fallback parse: "Toán:8.5, Văn:7.8"
  }
  const out = {};
  const chunks = text.split(',').map((x) => x.trim()).filter(Boolean);
  for (const item of chunks) {
    const idx = item.indexOf(':');
    if (idx < 1) continue;
    const name = item.slice(0, idx).trim();
    const scoreRaw = item.slice(idx + 1).trim();
    if (!name) continue;
    const score = Number(scoreRaw);
    out[name] = Number.isFinite(score) ? score : scoreRaw;
  }
  return Object.keys(out).length > 0 ? out : null;
}

function normalizeHeaderKey(h) {
  return String(h ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/** @param {Record<string, unknown>} row */
function mapImportRow(row) {
  const keys = Object.keys(row);
  const norm = {};
  for (const k of keys) {
    norm[normalizeHeaderKey(k)] = row[k];
  }

  const pick = (...aliases) => {
    for (const a of aliases) {
      const v = norm[normalizeHeaderKey(a)];
      if (v != null && String(v).trim() !== '') return v;
    }
    return '';
  };

  return {
    name: String(pick('ho ten', 'hoten', 'ten', 'name', 'hoc sinh', 'họ tên') || '').trim(),
    email: String(pick('email', 'mail') || '').trim().toLowerCase(),
    dateOfBirth: pick('ngay sinh', 'ngaysinh', 'dob', 'dateofbirth', 'sinh nhat'),
    gender: String(pick('gioi tinh', 'gioitinh', 'gender') || '').trim(),
    className: String(pick('lop', 'ten lop', 'class', 'classname', 'lớp') || '').trim(),
    phone: String(pick('sdt', 'phone', 'dien thoai', 'điện thoại', 'so dien thoai') || '').trim(),
    parentName: String(pick('phu huynh', 'phuhuynh', 'parent', 'ten phu huynh') || '').trim(),
    parentPhone: String(
      pick('sdt phu huynh', 'sdt phuhuynh', 'parentphone', 'dien thoai phu huynh') || '',
    ).trim(),
    intakeYear: pick('nam nhap hoc', 'namnhaphoc', 'intakeyear', 'nam tk', 'nam nhap'),
    majorCode: pick('ma nganh', 'manganh', 'major', 'majorcode', 'nganh'),
  };
}

function parseExcelDate(val) {
  if (val == null || val === '') return null;
  if (typeof val === 'number' && Number.isFinite(val)) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed) {
      return new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d));
    }
  }
  const s = String(val).trim();
  const dm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (dm) {
    return new Date(Date.UTC(Number(dm[3]), Number(dm[2]) - 1, Number(dm[1])));
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso) {
    return new Date(Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseGenderCell(g) {
  const v = String(g || '')
    .trim()
    .toLowerCase();
  if (v === 'nam' || v === 'male' || v === 'm') return 'MALE';
  if (v === 'nu' || v === 'nữ' || v === 'female' || v === 'f') return 'FEMALE';
  if (v === 'khac' || v === 'other') return 'OTHER';
  return null;
}

async function listStudents() {
  const rows = await prisma.student.findMany({
    include: { user: true, class: true },
    orderBy: { id: 'asc' },
  });
  return rows.map(formatStudent);
}

async function getStudentById(id) {
  const sid = parseId(id);
  const s = await prisma.student.findUnique({
    where: { id: sid },
    include: { user: true, class: true },
  });
  return s ? formatStudent(s) : null;
}

async function getStudentByUserId(userId) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid < 1) return null;
  const s = await prisma.student.findUnique({
    where: { userId: uid },
    include: { user: true, class: true },
  });
  return s ? formatStudent(s) : null;
}

async function getStudentQrPngBuffer(id) {
  const sid = parseId(id);
  const s = await prisma.student.findUnique({ where: { id: sid }, select: { studentCode: true } });
  if (!s) return null;
  const buf = await QRCode.toBuffer(s.studentCode, { type: 'png', width: 256, margin: 2, errorCorrectionLevel: 'M' });
  return buf;
}

async function createStudent(body) {
  const role = await prisma.role.findUnique({ where: { name: 'STUDENT' } });
  if (!role) {
    throw new AppError('Thiếu role STUDENT — hãy chạy seed dữ liệu', 500);
  }

  const cls = await prisma.class.findFirst({ where: { name: body.className } });
  if (!cls) {
    throw new AppError('Lớp không tồn tại', 400);
  }

  const email = String(body.email || '').trim().toLowerCase();
  if (!email) {
    throw new AppError('Email bắt buộc', 400);
  }

  const pwd = await hashPassword(body.password || DEFAULT_STUDENT_PASSWORD);
  const dob = new Date(body.dateOfBirth);
  if (Number.isNaN(dob.getTime())) {
    throw new AppError('Ngày sinh không hợp lệ', 400);
  }

  const { intakeYear, majorCode } = resolveIntakeYearMajor(body);

  return prisma.$transaction(async (tx) => {
    const studentCode = await generateUniqueStudentCode(tx, { intakeYear, majorCode });
    const user = await tx.user.create({
      data: {
        email,
        password: pwd,
        roleId: role.id,
        mustChangePassword: false,
      },
    });
    const student = await tx.student.create({
      data: {
        studentCode,
        intakeYear,
        majorCode,
        userId: user.id,
        name: String(body.name || '').trim(),
        dob,
        gender: viToGender(body.gender || 'Nam'),
        address: body.address || null,
        phone: body.phone || null,
        parentName: body.parentName || null,
        parentPhone: body.parentPhone || null,
        classId: cls.id,
      },
      include: { user: true, class: true },
    });
    return formatStudent(student);
  });
}

/**
 * Tạo học sinh đầy đủ: email tự sinh, mật khẩu = hash(CCCD), giấy tờ upload.
 * @param {Record<string, unknown>} body — từ multipart (string fields)
 * @param {Record<string, { buffer: Buffer, originalname: string } | undefined>} files
 */
async function createStudentWithProfile(body, files) {
  const role = await prisma.role.findUnique({ where: { name: 'STUDENT' } });
  if (!role) {
    throw new AppError('Thiếu role STUDENT — hãy chạy seed dữ liệu', 500);
  }

  const requiredFiles = [
    ['graduationCertificate', 'Bằng tốt nghiệp'],
    ['birthCertificate', 'Giấy khai sinh'],
    ['idCardFront', 'CCCD mặt trước'],
    ['idCardBack', 'CCCD mặt sau'],
    ['avatar', 'Ảnh đại diện'],
  ];
  const missing = requiredFiles
    .filter(([k]) => !files?.[k]?.buffer)
    .map(([, label]) => label);
  if (missing.length > 0) {
    throw new AppError(`Thiếu file bắt buộc: ${missing.join(', ')}`, 400);
  }

  const cls = await prisma.class.findFirst({ where: { name: String(body.className || '').trim() } });
  if (!cls) {
    throw new AppError('Lớp không tồn tại', 400);
  }

  let cccd;
  try {
    cccd = parseAndValidateCccd(body.cccd);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'CCCD không hợp lệ';
    throw new AppError(msg, 400);
  }

  await assertCccdGloballyAvailable(prisma, cccd);

  const name = String(body.name || '').trim();
  if (!name) {
    throw new AppError('Họ tên bắt buộc', 400);
  }

  const dob = new Date(String(body.dateOfBirth || ''));
  if (Number.isNaN(dob.getTime())) {
    throw new AppError('Ngày sinh không hợp lệ', 400);
  }

  const { intakeYear, majorCode } = resolveIntakeYearMajor(body);

  const pwd = await hashPassword(cccd);

  const studentRow = await prisma.$transaction(async (tx) => {
    const studentCode = await generateUniqueStudentCode(tx, { intakeYear, majorCode });
    const email = await allocateUniqueSchoolEmail(tx, name, studentCode);
    const user = await tx.user.create({
      data: {
        email,
        password: pwd,
        roleId: role.id,
        mustChangePassword: true,
      },
    });
    const student = await tx.student.create({
      data: {
        studentCode,
        intakeYear,
        majorCode,
        cccd,
        userId: user.id,
        name,
        dob,
        gender: viToGender(body.gender || 'Nam'),
        address: body.address ? String(body.address) : null,
        phone: body.phone ? String(body.phone) : null,
        parentName: body.parentName ? String(body.parentName) : null,
        parentPhone: body.parentPhone ? String(body.parentPhone) : null,
        classId: cls.id,
      },
      include: { user: true, class: true },
    });
    return student;
  });

  const paths = await persistStudentUploads(studentRow.id, files);
  if (Object.keys(paths).length > 0) {
    await prisma.student.update({
      where: { id: studentRow.id },
      data: paths,
    });
  }

  const full = await prisma.student.findUnique({
    where: { id: studentRow.id },
    include: { user: true, class: true },
  });
  return formatStudent(full);
}

/**
 * Nhập học sinh từ buffer Excel (.xlsx / .xls).
 * Cột gợi ý: Họ tên, Email (tùy), Ngày sinh, Giới tính, Lớp, SĐT, Phụ huynh, SĐT phụ huynh,
 * Năm nhập học (tùy, mặc định năm hiện tại), Mã ngành (tùy, 4 chữ A–Z, mặc định CNTT).
 */
async function importStudentsFromBuffer(buffer) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    throw new AppError('File không hợp lệ', 400);
  }

  let workbook;
  try {
    workbook = XLSX.read(buffer, { type: 'buffer' });
  } catch {
    throw new AppError('Không đọc được file Excel', 400);
  }

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new AppError('File không có sheet', 400);
  }

  const sheet = workbook.Sheets[sheetName];
  const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  const role = await prisma.role.findUnique({ where: { name: 'STUDENT' } });
  if (!role) {
    throw new AppError('Thiếu role STUDENT — hãy chạy seed dữ liệu', 500);
  }

  const created = [];
  const errors = [];

  for (let i = 0; i < jsonRows.length; i += 1) {
    const rowIndex = i + 2;
    const mapped = mapImportRow(/** @type {Record<string, unknown>} */ (jsonRows[i]));

    if (!mapped.name) {
      errors.push({ row: rowIndex, message: 'Thiếu họ tên' });
      continue;
    }

    if (!mapped.className) {
      errors.push({ row: rowIndex, message: 'Thiếu lớp' });
      continue;
    }

    const cls = await prisma.class.findFirst({ where: { name: mapped.className } });
    if (!cls) {
      errors.push({ row: rowIndex, message: `Lớp "${mapped.className}" không tồn tại` });
      continue;
    }

    const dob = parseExcelDate(mapped.dateOfBirth);
    if (!dob) {
      errors.push({ row: rowIndex, message: 'Ngày sinh không hợp lệ' });
      continue;
    }

    const genderEnum = parseGenderCell(mapped.gender) || 'MALE';

    let intakeYear;
    try {
      const rawY = mapped.intakeYear;
      intakeYear =
        rawY != null && String(rawY).trim() !== ''
          ? parseIntakeYear(rawY)
          : new Date().getFullYear();
    } catch {
      errors.push({ row: rowIndex, message: 'Năm nhập học không hợp lệ (2000–2099)' });
      continue;
    }

    let majorCode;
    try {
      const rawM = mapped.majorCode;
      majorCode =
        rawM != null && String(rawM).trim() !== '' ? parseMajorCode(rawM) : 'CNTT';
    } catch {
      errors.push({ row: rowIndex, message: 'Mã ngành phải gồm đúng 4 chữ cái A–Z' });
      continue;
    }

    let email = mapped.email;
    if (!email) {
      const slug = mapped.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '.')
        .replace(/^\.|\.$/g, '')
        .toLowerCase()
        .slice(0, 40);
      email = `import.${slug || 'hs'}.${Date.now()}.${i}@student.import.local`;
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      errors.push({ row: rowIndex, message: `Email đã tồn tại: ${email}` });
      continue;
    }

    try {
      const row = await prisma.$transaction(async (tx) => {
        const studentCode = await generateUniqueStudentCode(tx, {
          intakeYear,
          majorCode,
        });
        const pwd = await hashPassword(DEFAULT_STUDENT_PASSWORD);
        const user = await tx.user.create({
          data: {
            email,
            password: pwd,
            roleId: role.id,
            mustChangePassword: false,
          },
        });
        const student = await tx.student.create({
          data: {
            studentCode,
            intakeYear,
            majorCode,
            userId: user.id,
            name: mapped.name,
            dob,
            gender: genderEnum,
            address: null,
            phone: mapped.phone || null,
            parentName: mapped.parentName || null,
            parentPhone: mapped.parentPhone || null,
            classId: cls.id,
          },
          include: { user: true, class: true },
        });
        return formatStudent(student);
      });
      created.push(row);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Lỗi không xác định';
      errors.push({ row: rowIndex, message: msg });
    }
  }

  return { createdCount: created.length, created, errors };
}

async function updateStudent(id, body) {
  const sid = parseId(id);
  const existing = await prisma.student.findUnique({
    where: { id: sid },
    include: { user: true, class: true },
  });
  if (!existing) {
    return null;
  }

  let classId = existing.classId;
  if (body.className) {
    const cls = await prisma.class.findFirst({ where: { name: body.className } });
    if (!cls) {
      throw new AppError('Lớp không tồn tại', 400);
    }
    classId = cls.id;
  }

  await prisma.$transaction(async (tx) => {
    if (body.email) {
      await tx.user.update({
        where: { id: existing.userId },
        data: { email: String(body.email).trim().toLowerCase() },
      });
    }
    await tx.student.update({
      where: { id: sid },
      data: {
        ...(body.name != null && { name: String(body.name).trim() }),
        ...(body.dateOfBirth != null && { dob: new Date(body.dateOfBirth) }),
        ...(body.gender != null && { gender: viToGender(body.gender) }),
        ...(body.address !== undefined && { address: body.address || null }),
        ...(body.phone !== undefined && { phone: body.phone || null }),
        ...(body.parentName !== undefined && { parentName: body.parentName || null }),
        ...(body.parentPhone !== undefined && { parentPhone: body.parentPhone || null }),
        ...(classId != null && { classId }),
      },
    });
  });

  return getStudentById(sid);
}

async function deleteStudent(id) {
  const sid = parseId(id);
  const s = await prisma.student.findUnique({ where: { id: sid } });
  if (!s) {
    return false;
  }
  try {
    await removeStudentUploadDir(sid);
  } catch (e) {
    logger.error('removeStudentUploadDir', e);
  }
  await prisma.user.delete({ where: { id: s.userId } });
  return true;
}

const SOFT_DELETE_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/** Xóa vĩnh viễn học sinh đã ở thùng rác quá 30 ngày (gọi định kỳ từ server). */
async function purgeStudentsPastSoftDeleteRetention() {
  const cutoff = new Date(Date.now() - SOFT_DELETE_RETENTION_MS);
  const rows = await prisma.student.findMany({
    where: {
      user: {
        accountStatus: 'DELETED',
        accountDeletedAt: { not: null, lte: cutoff },
      },
    },
    select: { id: true },
  });
  let count = 0;
  for (const { id } of rows) {
    try {
      // eslint-disable-next-line no-await-in-loop
      const ok = await deleteStudent(id);
      if (ok) count += 1;
    } catch (e) {
      logger.error({ err: e, studentId: id }, 'purgeStudentsPastSoftDeleteRetention');
    }
  }
  return { count };
}

async function listStudentsByAcademicYear(filters = {}) {
  const academicYear = normalizeAcademicYear(filters.academicYear);
  const className = filters.className != null ? String(filters.className).trim() : '';
  const where = {
    ...(className ? { class: { name: className } } : {}),
  };
  const rows = await prisma.student.findMany({
    where,
    include: {
      class: true,
      records: {
        where: { academicYear },
        take: 1,
        orderBy: { id: 'desc' },
      },
    },
    orderBy: [{ class: { name: 'asc' } }, { name: 'asc' }],
  });

  return rows.map((s) => {
    const r = s.records[0] || null;
    return {
      studentId: s.id,
      studentCode: s.studentCode,
      fullName: s.name,
      className: s.class?.name || '',
      classId: s.classId || null,
      academicYear,
      conduct: r?.conduct || null,
      gpa: r?.gpa ?? null,
      absenceCount: r?.absenceCount ?? 0,
      subjectScores: r?.subjectScores ?? null,
      achievement8Week: r?.achievement8Week || null,
      achievementMidterm: r?.achievementMidterm || null,
      achievementFinal: r?.achievementFinal || null,
      recordId: r?.id || null,
    };
  });
}

async function upsertStudentRecord(body) {
  const studentId = parseId(body.studentId);
  const academicYear = normalizeAcademicYear(body.academicYear);
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true, classId: true },
  });
  if (!student) {
    throw new AppError('Không tìm thấy học sinh', 404);
  }
  if (!student.classId) {
    throw new AppError('Học sinh chưa có lớp', 400);
  }

  const absenceCountNum = Number(body.absenceCount ?? 0);
  const gpaNum = body.gpa == null || body.gpa === '' ? null : Number(body.gpa);
  const row = await prisma.studentRecord.upsert({
    where: {
      studentId_academicYear: {
        studentId,
        academicYear,
      },
    },
    create: {
      studentId,
      academicYear,
      classId: student.classId,
      conduct: body.conduct != null ? String(body.conduct).trim() : null,
      gpa: Number.isFinite(gpaNum) ? gpaNum : null,
      absenceCount: Number.isFinite(absenceCountNum) ? Math.max(0, Math.trunc(absenceCountNum)) : 0,
      subjectScores: normalizeSubjectScores(body.subjectScores),
      achievement8Week: body.achievement8Week != null ? String(body.achievement8Week).trim() : null,
      achievementMidterm: body.achievementMidterm != null ? String(body.achievementMidterm).trim() : null,
      achievementFinal: body.achievementFinal != null ? String(body.achievementFinal).trim() : null,
    },
    update: {
      classId: student.classId,
      conduct: body.conduct != null ? String(body.conduct).trim() : null,
      gpa: Number.isFinite(gpaNum) ? gpaNum : null,
      absenceCount: Number.isFinite(absenceCountNum) ? Math.max(0, Math.trunc(absenceCountNum)) : 0,
      subjectScores: normalizeSubjectScores(body.subjectScores),
      achievement8Week: body.achievement8Week != null ? String(body.achievement8Week).trim() : null,
      achievementMidterm: body.achievementMidterm != null ? String(body.achievementMidterm).trim() : null,
      achievementFinal: body.achievementFinal != null ? String(body.achievementFinal).trim() : null,
    },
  });

  return row;
}

module.exports = {
  listStudents,
  getStudentById,
  getStudentByUserId,
  getStudentQrPngBuffer,
  createStudent,
  createStudentWithProfile,
  importStudentsFromBuffer,
  updateStudent,
  deleteStudent,
  purgeStudentsPastSoftDeleteRetention,
  listStudentsByAcademicYear,
  upsertStudentRecord,
};
