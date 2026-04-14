const XLSX = require('xlsx');
const QRCode = require('qrcode');
const prisma = require('../lib/prisma');
const { hashPassword } = require('../utils/password');
const { genderToVi, viToGender, avatarUrl } = require('../utils/schoolMappers');
const { AppError } = require('../errors/AppError');
const {
  generateUniqueStudentCode,
  parseIntakeYear,
  assertValidMajorCode,
} = require('../utils/codes');

const DEFAULT_STUDENT_PASSWORD = 'student123';

/** Excel import: nếu không có cột năm/mã ngành */
function defaultImportIntakeYear() {
  const y = parseInt(process.env.STUDENT_DEFAULT_INTAKE_YEAR || '', 10);
  if (Number.isInteger(y) && y >= 1990 && y <= 2100) return y;
  return new Date().getFullYear();
}

function defaultImportMajorCode() {
  const raw = process.env.STUDENT_DEFAULT_MAJOR_CODE;
  const m = raw != null && String(raw).trim() !== '' ? String(raw).trim() : 'CNTT';
  return assertValidMajorCode(m);
}

function formatStudent(s) {
  const u = s.user;
  const hasLoggedIn = Boolean(u?.lastLoginAt);
  return {
    id: s.id,
    studentCode: s.studentCode,
    name: s.name,
    dateOfBirth: s.dob.toISOString().slice(0, 10),
    gender: genderToVi(s.gender),
    address: s.address || '',
    phone: s.phone || '',
    email: u?.email || '',
    className: s.class?.name || '',
    parentName: s.parentName || '',
    parentPhone: s.parentPhone || '',
    avatar: avatarUrl(s.name),
    accountActive: u?.isActive !== false,
    hasLoggedIn,
    lastLoginAt: u?.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    ...(s.intakeYear != null && { intakeYear: s.intakeYear }),
    ...(s.majorCode != null && { majorCode: s.majorCode }),
  };
}

function parseId(id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) {
    throw new AppError('ID học sinh không hợp lệ', 400);
  }
  return n;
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
    intakeYear: pick('nam nhap hoc', 'nam nhập học', 'intake year', 'intakeyear', 'khoa', 'năm nhập học'),
    majorCode: pick('ma nganh', 'mã ngành', 'major', 'majorcode', 'nganh'),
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
    throw new AppError('Role STUDENT missing — run seed', 500);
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

  const intakeYear = parseIntakeYear(body.intakeYear);
  const majorCode = assertValidMajorCode(body.majorCode);

  return prisma.$transaction(async (tx) => {
    const studentCode = await generateUniqueStudentCode(tx, { intakeYear, majorCode });
    const user = await tx.user.create({
      data: {
        email,
        password: pwd,
        roleId: role.id,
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
 * Nhập học sinh từ buffer Excel (.xlsx / .xls).
 * Cột gợi ý: Họ tên, Email (tùy), Ngày sinh, Giới tính, Lớp, SĐT, Phụ huynh, SĐT phụ huynh.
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
    throw new AppError('Role STUDENT missing — run seed', 500);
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

    let intakeYear;
    let majorCode;
    try {
      intakeYear = defaultImportIntakeYear();
      if (mapped.intakeYear != null && String(mapped.intakeYear).trim() !== '') {
        intakeYear = parseIntakeYear(mapped.intakeYear);
      }
      majorCode = defaultImportMajorCode();
      if (mapped.majorCode != null && String(mapped.majorCode).trim() !== '') {
        majorCode = assertValidMajorCode(mapped.majorCode);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Năm nhập học hoặc mã ngành không hợp lệ';
      errors.push({ row: rowIndex, message: msg });
      continue;
    }

    try {
      const row = await prisma.$transaction(async (tx) => {
        const studentCode = await generateUniqueStudentCode(tx, { intakeYear, majorCode });
        const pwd = await hashPassword(DEFAULT_STUDENT_PASSWORD);
        const user = await tx.user.create({
          data: {
            email,
            password: pwd,
            roleId: role.id,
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
  await prisma.user.delete({ where: { id: s.userId } });
  return true;
}

module.exports = {
  listStudents,
  getStudentById,
  getStudentByUserId,
  getStudentQrPngBuffer,
  createStudent,
  importStudentsFromBuffer,
  updateStudent,
  deleteStudent,
};
