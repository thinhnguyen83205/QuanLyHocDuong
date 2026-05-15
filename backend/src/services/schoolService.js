const prisma = require('../lib/prisma');
const { hashPassword } = require('../utils/password');
const { generateUniqueTeacherCode, resolveIntakeYearMajor, parseIntakeYear, parseMajorCode } = require('../utils/codes');
const { parseAndValidateCccd } = require('../utils/cccd');
const { assertCccdGloballyAvailable } = require('../utils/cccdAvailability');
const { allocateUniqueTeacherSchoolEmail } = require('../utils/teacherEmail');
const {
  genderToVi,
  viToGender,
  avatarUrl,
  DAY_ENUM_TO_NUM,
  NUM_TO_DAY_ENUM,
  timesForPeriod,
} = require('../utils/schoolMappers');
const {
  publicUrlForStoredPath,
  persistTeacherUploads,
  removeTeacherUploadDir,
  writeTeacherQrPng,
  getTeacherQrPngBuffer: buildTeacherQrPngBuffer,
} = require('../utils/teacherFiles');
const { getPublicTeacherCardUrl } = require('../utils/teacherQr');
const { logger } = require('../lib/logger');

const MAX_SCHEDULE_END = new Date(Date.UTC(2099, 11, 31));

function parseDateOnlyString(raw) {
  const s = String(raw ?? '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const u = new Date(Date.UTC(y, mo - 1, d));
  if (u.getUTCFullYear() !== y || u.getUTCMonth() !== mo - 1 || u.getUTCDate() !== d) return null;
  return u;
}

function scheduleDateOnlyFromAny(d) {
  if (d == null) return null;
  const x = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(x.getTime())) return null;
  return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()));
}

function formatScheduleDateYmd(d) {
  const x = scheduleDateOnlyFromAny(d);
  if (!x) return null;
  const y = x.getUTCFullYear();
  const m = String(x.getUTCMonth() + 1).padStart(2, '0');
  const day = String(x.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolveScheduleAsOfDate(filters) {
  const p = parseDateOnlyString(filters?.asOf);
  if (p) return p;
  const t = new Date();
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()));
}

function normalizeScheduleEffectiveRange(body, existingFrom, existingTo) {
  let from = null;
  if (body.effectiveFrom != null && String(body.effectiveFrom).trim() !== '') {
    from = parseDateOnlyString(body.effectiveFrom);
    if (!from) {
      throw Object.assign(new Error('effectiveFrom: YYYY-MM-DD'), { status: 400 });
    }
  } else if (existingFrom) {
    from = scheduleDateOnlyFromAny(existingFrom);
  } else {
    from = resolveScheduleAsOfDate({});
  }

  let to = undefined;
  if (Object.prototype.hasOwnProperty.call(body, 'effectiveTo')) {
    const raw = body.effectiveTo;
    if (raw == null || String(raw).trim() === '') {
      to = null;
    } else {
      to = parseDateOnlyString(raw);
      if (!to) {
        throw Object.assign(new Error('effectiveTo: YYYY-MM-DD hoặc để trống'), { status: 400 });
      }
    }
  } else if (existingTo != null) {
    to = scheduleDateOnlyFromAny(existingTo);
  } else {
    to = null;
  }

  if (to && from && to.getTime() < from.getTime()) {
    throw Object.assign(new Error('effectiveTo phải >= effectiveFrom'), { status: 400 });
  }
  return { from, to };
}

function scheduleRangesOverlap(aFrom, aToOptional, bFrom, bToOptional) {
  const aEnd = aToOptional || MAX_SCHEDULE_END;
  const bEnd = bToOptional || MAX_SCHEDULE_END;
  return aFrom.getTime() <= bEnd.getTime() && bFrom.getTime() <= aEnd.getTime();
}

async function assertScheduleSlotNoDateOverlap(tx, { classId, teacherId, dayEnum, period, from, to, excludeId }) {
  const [classRows, teacherRows] = await Promise.all([
    tx.schedule.findMany({
      where: { classId, dayOfWeek: dayEnum, period, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true, effectiveFrom: true, effectiveTo: true },
    }),
    tx.schedule.findMany({
      where: { teacherId, dayOfWeek: dayEnum, period, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true, effectiveFrom: true, effectiveTo: true },
    }),
  ]);
  for (const r of classRows) {
    const rf = scheduleDateOnlyFromAny(r.effectiveFrom);
    const rt = r.effectiveTo ? scheduleDateOnlyFromAny(r.effectiveTo) : null;
    if (rf && scheduleRangesOverlap(from, to, rf, rt)) {
      throw Object.assign(new Error('Lớp đã có tiết trùng thứ/tiết trong khoảng ngày này.'), { status: 409 });
    }
  }
  for (const r of teacherRows) {
    const rf = scheduleDateOnlyFromAny(r.effectiveFrom);
    const rt = r.effectiveTo ? scheduleDateOnlyFromAny(r.effectiveTo) : null;
    if (rf && scheduleRangesOverlap(from, to, rf, rt)) {
      throw Object.assign(new Error('GV đã có tiết trùng thứ/tiết trong khoảng ngày này.'), { status: 409 });
    }
  }
}

async function assertGradeNotLocked(studentId, semesterId) {
  const sid = Number(studentId);
  const semId = Number(semesterId);
  if (!Number.isInteger(sid) || sid < 1 || !Number.isInteger(semId) || semId < 1) return;
  const row = await prisma.studentSemesterGradeLock.findUnique({
    where: {
      studentId_semesterId: { studentId: sid, semesterId: semId },
    },
    select: { id: true, permanentAt: true, createdAt: true },
  });
  if (!row) return;
  const permanent =
    row.permanentAt != null ||
    Date.now() - new Date(row.createdAt).getTime() >= 7 * 24 * 60 * 60 * 1000;
  if (permanent) {
    throw Object.assign(
      new Error(
        'Điểm của học sinh đã được khóa vĩnh viễn (>= 7 ngày) — không thể nhập/sửa nữa.',
      ),
      { status: 409 },
    );
  }
  throw Object.assign(
    new Error('Điểm của học sinh đang bị khóa cho học kỳ này (không nhập/sửa được).'),
    { status: 409 },
  );
}

function normalizeAssignedClasses(raw) {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x).trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim() !== '') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((x) => String(x).trim()).filter(Boolean);
      }
    } catch {
      return raw
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function formatTeacher(t) {
  const accountStatus = t.user?.accountStatus || (t.user?.isActive === false ? 'BANNED' : 'ACTIVE');
  const avatar =
    t.avatarPath != null && String(t.avatarPath).trim() !== ''
      ? publicUrlForStoredPath(t.avatarPath)
      : avatarUrl(t.name);
  const cccdDigits = t.cccd != null ? String(t.cccd) : '';
  const cccdMasked =
    cccdDigits.length >= 4 ? `****${cccdDigits.slice(-4)}` : cccdDigits ? '****' : null;
  return {
    id: t.id,
    teacherCode: t.teacherCode,
    intakeYear: t.intakeYear ?? null,
    majorCode: t.majorCode ?? null,
    name: t.name,
    email: t.email,
    phone: t.phone || '',
    subject: t.subjects?.[0]?.name || '—',
    dateOfBirth: t.dateOfBirth ? t.dateOfBirth.toISOString().slice(0, 10) : '',
    gender: t.gender ? genderToVi(t.gender) : '',
    address: t.address || '',
    qualifications: t.qualifications || '',
    workStatus: t.workStatus || 'TEACHING',
    isDepartmentHead: t.isDepartmentHead === true,
    departmentSubject: t.departmentSubject || '',
    assignedClasses: (t.homeroomClasses || []).map((c) => c.name),
    avatar,
    documents: {
      bachelorDegree: publicUrlForStoredPath(t.bachelorCertPath),
      masterDegree: publicUrlForStoredPath(t.masterCertPath),
      phdDegree: publicUrlForStoredPath(t.phdCertPath),
      idCardFront: publicUrlForStoredPath(t.idCardFrontPath),
      idCardBack: publicUrlForStoredPath(t.idCardBackPath),
    },
    accountStatus,
    accountActive: t.user?.isActive !== false && accountStatus !== 'BANNED' && accountStatus !== 'DELETED',
    cccdMasked,
    qrCodeUrl: publicUrlForStoredPath(t.qrCodePath),
    /** Cùng nội dung URL trong QR — mở thủ công nếu quét lỗi (cần đúng PUBLIC_APP_URL khi dùng điện thoại). */
    publicProfileUrl: getPublicTeacherCardUrl(t.teacherCode),
    mustChangePassword: t.user?.mustChangePassword === true,
  };
}

function formatSubject(s) {
  return {
    id: s.id,
    name: s.name,
    code: s.code || '',
    description: s.description || '',
    credits: s.credits ?? 2,
    teacherCount: 1,
    color: s.color || 'blue',
    grade: s.grade ?? null,
    teacherId: s.teacherId,
    teacherName: s.teacher?.name || '',
  };
}

async function listTeachers() {
  const rows = await prisma.teacher.findMany({
    include: { subjects: true, homeroomClasses: true, user: true },
    orderBy: { id: 'asc' },
  });
  const filled = await Promise.all(
    rows.map(async (t) => {
      if (!t.teacherCode) return t;
      try {
        const rel = await writeTeacherQrPng(t.id, t.teacherCode);
        if (!t.qrCodePath) {
          return prisma.teacher.update({
            where: { id: t.id },
            data: { qrCodePath: rel },
            include: { subjects: true, homeroomClasses: true, user: true },
          });
        }
        return t;
      } catch (e) {
        logger.error('ensureTeacherQr', e);
        return t;
      }
    }),
  );
  return filled.map(formatTeacher);
}

async function getTeacherById(rawId) {
  const tid = Number(rawId);
  if (!Number.isInteger(tid) || tid < 1) return null;
  let t = await prisma.teacher.findUnique({
    where: { id: tid },
    include: { subjects: true, homeroomClasses: true, user: true },
  });
  if (!t) return null;
  if (t.teacherCode) {
    try {
      const rel = await writeTeacherQrPng(t.id, t.teacherCode);
      if (!t.qrCodePath) {
        t = await prisma.teacher.update({
          where: { id: t.id },
          data: { qrCodePath: rel },
          include: { subjects: true, homeroomClasses: true, user: true },
        });
      }
    } catch (e) {
      logger.error('ensureTeacherQr getTeacherById', e);
    }
  }
  return formatTeacher(t);
}

function parseOptionalDateOnly(raw) {
  if (raw == null || String(raw).trim() === '') return startOfLocalDay();
  const s = String(raw).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return startOfLocalDay();
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return new Date(y, mo - 1, d);
}

function startOfLocalDay(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Trang quét QR — không lộ email/SĐT/CCCD.
 * @param {string} teacherCode
 */
async function getPublicTeacherProfile(teacherCode) {
  const code = String(teacherCode || '').trim();
  if (!code) {
    return { valid: false, isSchoolTeacher: false };
  }
  const t = await prisma.teacher.findFirst({
    where: { teacherCode: { equals: code, mode: 'insensitive' } },
    include: { subjects: { take: 1, orderBy: { id: 'asc' } } },
  });
  if (!t) {
    return { valid: false, isSchoolTeacher: false, message: 'Không tìm thấy mã trong hệ thống' };
  }

  const today = startOfLocalDay();
  const checkedInToday = await prisma.teacherCheckIn.findFirst({
    where: { teacherId: t.id, date: today },
    select: { id: true },
  });

  const subj = t.subjects[0]?.name || '—';
  let roleTitle;
  if (t.isDepartmentHead) {
    roleTitle = `Trưởng bộ môn ${t.departmentSubject || subj}`;
  } else {
    roleTitle = `Giáo viên bộ môn ${subj}`;
  }

  return {
    valid: true,
    isSchoolTeacher: true,
    teacherCode: t.teacherCode,
    name: t.name,
    dateOfBirth: t.dateOfBirth ? t.dateOfBirth.toISOString().slice(0, 10) : null,
    gender: t.gender ? genderToVi(t.gender) : null,
    roleTitle,
    subject: subj,
    workStatus: t.workStatus,
    workStatusLabel: t.workStatus === 'ON_LEAVE' ? 'Bảo lưu / tạm nghỉ' : 'Đang giảng dạy',
    avatarUrl:
      t.avatarPath != null && String(t.avatarPath).trim() !== ''
        ? publicUrlForStoredPath(t.avatarPath)
        : avatarUrl(t.name),
    checkedInToday: Boolean(checkedInToday),
  };
}

/**
 * Điểm danh giáo viên (ADMIN hoặc TEACHER đã đăng nhập).
 * @param {{ teacherCode?: unknown, date?: unknown }} body
 */
async function recordTeacherCheckIn(body, actorUserId) {
  const code = String(body?.teacherCode || '').trim();
  if (!code) {
    throw Object.assign(new Error('Thiếu mã giáo viên'), { status: 400 });
  }
  const t = await prisma.teacher.findFirst({
    where: { teacherCode: { equals: code, mode: 'insensitive' } },
    select: { id: true, teacherCode: true },
  });
  if (!t) {
    throw Object.assign(new Error('Không tìm thấy giáo viên'), { status: 404 });
  }
  const dateOnly = parseOptionalDateOnly(body?.date);
  await prisma.teacherCheckIn.upsert({
    where: {
      teacherId_date: {
        teacherId: t.id,
        date: dateOnly,
      },
    },
    create: {
      teacherId: t.id,
      date: dateOnly,
      recordedByUserId: actorUserId,
    },
    update: {
      recordedByUserId: actorUserId,
    },
  });
  return {
    ok: true,
    teacherCode: t.teacherCode,
    date: dateOnly.toISOString().slice(0, 10),
  };
}

/** PNG — thẻ nhận diện (không dùng đăng nhập) */
async function getTeacherQrPngBuffer(id) {
  const tid = Number(id);
  if (!Number.isInteger(tid) || tid < 1) return null;
  const t = await prisma.teacher.findUnique({
    where: { id: tid },
    select: { teacherCode: true, qrCodePath: true },
  });
  if (!t) return null;
  return buildTeacherQrPngBuffer(t.qrCodePath, t.teacherCode);
}

async function createTeacher(body, files = {}) {
  const role = await prisma.role.findUnique({ where: { name: 'TEACHER' } });
  if (!role) throw Object.assign(new Error('Thiếu role TEACHER — hãy chạy seed dữ liệu'), { status: 500 });

  let cccd;
  try {
    cccd = parseAndValidateCccd(body.cccd);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'CCCD không hợp lệ';
    throw Object.assign(new Error(msg), { status: 400 });
  }

  const { intakeYear, majorCode } = resolveIntakeYearMajor(body);

  const name = String(body.name || '').trim();
  if (!name) {
    throw Object.assign(new Error('Họ tên bắt buộc'), { status: 400 });
  }

  const accountStatusRaw = String(body.accountStatus || 'ACTIVE').toUpperCase();
  const accountStatus = ['ACTIVE', 'BANNED', 'DELETED'].includes(accountStatusRaw) ? accountStatusRaw : 'ACTIVE';
  const workStatusRaw = String(body.workStatus || 'TEACHING').toUpperCase();
  const workStatus = ['TEACHING', 'ON_LEAVE'].includes(workStatusRaw) ? workStatusRaw : 'TEACHING';
  const isDepartmentHead = String(body.isDepartmentHead || '').toLowerCase() === 'true' || body.isDepartmentHead === true;
  const departmentSubject = isDepartmentHead ? String(body.departmentSubject || body.subject || '').trim() : null;

  const { id: teacherId, teacherCode } = await prisma.$transaction(async (tx) => {
    await assertCccdGloballyAvailable(tx, cccd);

    const code = await generateUniqueTeacherCode(tx, { intakeYear, majorCode });
    const email = await allocateUniqueTeacherSchoolEmail(tx, name, code);
    const pwd = await hashPassword(cccd);

    const user = await tx.user.create({
      data: {
        email,
        password: pwd,
        roleId: role.id,
        accountStatus,
        isActive: accountStatus !== 'DELETED',
        mustChangePassword: true,
      },
    });
    const t = await tx.teacher.create({
      data: {
        teacherCode: code,
        intakeYear,
        majorCode,
        cccd,
        userId: user.id,
        name,
        email,
        phone: body.phone || null,
        dateOfBirth: body.dateOfBirth ? new Date(body.dateOfBirth) : null,
        gender: body.gender ? viToGender(body.gender) : null,
        address: body.address || null,
        qualifications: body.qualifications || null,
        workStatus,
        isDepartmentHead,
        departmentSubject: departmentSubject || null,
      },
    });
    await tx.subject.create({
      data: {
        name: String(body.subject || 'Môn').trim(),
        teacherId: t.id,
        code: '',
        description: '',
        credits: 2,
        color: 'blue',
      },
    });
    return { id: t.id, teacherCode: t.teacherCode };
  });

  const assignedClasses = normalizeAssignedClasses(body.assignedClasses);
  if (assignedClasses.length) {
    await prisma.class.updateMany({
      where: { name: { in: assignedClasses } },
      data: { teacherId },
    });
  }

  const docPaths = await persistTeacherUploads(teacherId, files);
  const updateData = { ...docPaths };

  try {
    updateData.qrCodePath = await writeTeacherQrPng(teacherId, teacherCode);
  } catch (e) {
    logger.error('writeTeacherQrPng', e);
  }

  if (Object.keys(updateData).length > 0) {
    await prisma.teacher.update({ where: { id: teacherId }, data: updateData });
  }

  const full = await prisma.teacher.findUnique({
    where: { id: teacherId },
    include: { subjects: true, homeroomClasses: true, user: true },
  });
  return formatTeacher(full);
}

async function updateTeacher(id, body, files = {}) {
  const tid = Number(id);
  const existing = await prisma.teacher.findUnique({
    where: { id: tid },
    include: { user: true },
  });
  if (!existing) return null;

  await prisma.$transaction(async (tx) => {
    if (body.cccd !== undefined && body.cccd !== null && String(body.cccd).trim() !== '') {
      let newCccd;
      try {
        newCccd = parseAndValidateCccd(body.cccd);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'CCCD không hợp lệ';
        throw Object.assign(new Error(msg), { status: 400 });
      }
      if (newCccd !== existing.cccd) {
        await assertCccdGloballyAvailable(tx, newCccd, { excludeTeacherId: tid });
        await tx.teacher.update({ where: { id: tid }, data: { cccd: newCccd } });
        const pwd = await hashPassword(newCccd);
        await tx.user.update({
          where: { id: existing.userId },
          data: { password: pwd, mustChangePassword: true },
        });
      }
    }
    if (body.intakeYear != null && String(body.intakeYear).trim() !== '') {
      try {
        const iy = parseIntakeYear(body.intakeYear);
        await tx.teacher.update({ where: { id: tid }, data: { intakeYear: iy } });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Năm không hợp lệ';
        throw Object.assign(new Error(msg), { status: 400 });
      }
    }
    if (body.majorCode != null && String(body.majorCode).trim() !== '') {
      try {
        const mc = parseMajorCode(body.majorCode);
        await tx.teacher.update({ where: { id: tid }, data: { majorCode: mc } });
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Mã ngành không hợp lệ';
        throw Object.assign(new Error(msg), { status: 400 });
      }
    }
    if (body.email) {
      const em = String(body.email).trim().toLowerCase();
      await tx.user.update({ where: { id: existing.userId }, data: { email: em } });
      await tx.teacher.update({ where: { id: tid }, data: { email: em } });
    }
    if (body.accountStatus != null || body.isActive != null) {
      const userData = {};
      if (body.accountStatus != null) {
        const st = String(body.accountStatus).toUpperCase();
        if (!['ACTIVE', 'BANNED', 'DELETED'].includes(st)) {
          throw Object.assign(new Error('accountStatus không hợp lệ'), { status: 400 });
        }
        userData.accountStatus = st;
        if (st === 'DELETED') userData.isActive = false;
      }
      if (typeof body.isActive === 'boolean') {
        userData.isActive = body.isActive;
      }
      if (Object.keys(userData).length > 0) {
        await tx.user.update({ where: { id: existing.userId }, data: userData });
      }
    }
    const nextIsDepartmentHead =
      body.isDepartmentHead != null
        ? String(body.isDepartmentHead).toLowerCase() === 'true' || body.isDepartmentHead === true
        : existing.isDepartmentHead === true;
    await tx.teacher.update({
      where: { id: tid },
      data: {
        ...(body.name != null && { name: String(body.name).trim() }),
        ...(body.phone !== undefined && { phone: body.phone || null }),
        ...(body.dateOfBirth != null && { dateOfBirth: new Date(body.dateOfBirth) }),
        ...(body.gender != null && { gender: viToGender(body.gender) }),
        ...(body.address !== undefined && { address: body.address || null }),
        ...(body.qualifications !== undefined && { qualifications: body.qualifications || null }),
        ...(body.workStatus != null && { workStatus: String(body.workStatus).toUpperCase() === 'ON_LEAVE' ? 'ON_LEAVE' : 'TEACHING' }),
        ...(body.isDepartmentHead != null && { isDepartmentHead: nextIsDepartmentHead }),
        ...((body.departmentSubject !== undefined || body.isDepartmentHead != null) && {
          departmentSubject: nextIsDepartmentHead ? (body.departmentSubject || existing.departmentSubject || null) : null,
        }),
      },
    });
  });

  if (body.subject) {
    const sub = await prisma.subject.findFirst({ where: { teacherId: tid } });
    if (sub) {
      await prisma.subject.update({ where: { id: sub.id }, data: { name: String(body.subject).trim() } });
    }
  }

  const assignedClasses = normalizeAssignedClasses(body.assignedClasses);
  if (assignedClasses.length) {
    await prisma.class.updateMany({
      where: { name: { in: assignedClasses } },
      data: { teacherId: tid },
    });
  }

  const docPaths = await persistTeacherUploads(tid, files);
  if (Object.keys(docPaths).length > 0) {
    await prisma.teacher.update({ where: { id: tid }, data: docPaths });
  }

  const qrRow = await prisma.teacher.findUnique({
    where: { id: tid },
    select: { teacherCode: true },
  });
  if (qrRow?.teacherCode) {
    try {
      const rel = await writeTeacherQrPng(tid, qrRow.teacherCode);
      await prisma.teacher.update({ where: { id: tid }, data: { qrCodePath: rel } });
    } catch (e) {
      logger.error('writeTeacherQr on update', e);
    }
  }

  const full = await prisma.teacher.findUnique({
    where: { id: tid },
    include: { subjects: true, homeroomClasses: true, user: true },
  });
  return formatTeacher(full);
}

async function deleteTeacher(id) {
  const t = await prisma.teacher.findUnique({ where: { id: Number(id) } });
  if (!t) return false;
  try {
    await removeTeacherUploadDir(t.id);
  } catch (e) {
    logger.error('removeTeacherUploadDir', e);
  }
  await prisma.user.delete({ where: { id: t.userId } });
  return true;
}

async function listSubjects() {
  const rows = await prisma.subject.findMany({
    include: { teacher: true },
    orderBy: [{ grade: 'asc' }, { name: 'asc' }, { id: 'asc' }],
  });
  return rows.map(formatSubject);
}

async function createSubject(body) {
  const teacher = await prisma.teacher.findFirst();
  if (!teacher) throw Object.assign(new Error('Chưa có giáo viên — seed dữ liệu'), { status: 400 });

  const tId = body.teacherId
    ? Number(body.teacherId)
    : (await prisma.teacher.findFirst({ where: { name: body.teacherName } }))?.id || teacher.id;

  const gradeRaw = body?.grade;
  const grade =
    gradeRaw == null || gradeRaw === ''
      ? null
      : Number.isInteger(Number(gradeRaw)) && Number(gradeRaw) >= 10 && Number(gradeRaw) <= 12
        ? Number(gradeRaw)
        : null;
  if (gradeRaw != null && gradeRaw !== '' && grade == null) {
    throw Object.assign(new Error('Khối môn học không hợp lệ (chỉ nhận 10, 11 hoặc 12)'), { status: 400 });
  }

  const s = await prisma.subject.create({
    data: {
      name: String(body.name || '').trim(),
      code: body.code || '',
      description: body.description || '',
      credits: body.credits != null ? Number(body.credits) : 2,
      color: body.color || 'blue',
      grade,
      teacherId: tId,
    },
    include: { teacher: true },
  });
  return formatSubject(s);
}

async function updateSubject(id, body) {
  const sid = Number(id);
  const existing = await prisma.subject.findUnique({ where: { id: sid } });
  if (!existing) return null;

  const gradePatch = {};
  if (body.grade !== undefined) {
    if (body.grade === null || body.grade === '') {
      gradePatch.grade = null;
    } else {
      const g = Number(body.grade);
      if (!Number.isInteger(g) || g < 10 || g > 12) {
        throw Object.assign(new Error('Khối môn học không hợp lệ (chỉ nhận 10, 11 hoặc 12)'), { status: 400 });
      }
      gradePatch.grade = g;
    }
  }

  const s = await prisma.subject.update({
    where: { id: sid },
    data: {
      ...(body.name != null && { name: String(body.name).trim() }),
      ...(body.code !== undefined && { code: body.code || '' }),
      ...(body.description !== undefined && { description: body.description || '' }),
      ...(body.credits != null && { credits: Number(body.credits) }),
      ...(body.color !== undefined && { color: body.color || 'blue' }),
      ...gradePatch,
      ...(body.teacherId != null && { teacherId: Number(body.teacherId) }),
    },
    include: { teacher: true },
  });
  return formatSubject(s);
}

async function deleteSubject(id) {
  try {
    await prisma.subject.delete({ where: { id: Number(id) } });
    return true;
  } catch {
    return false;
  }
}

async function listSchedule(filters = {}) {
  const cn = filters.className != null && String(filters.className).trim() !== '' ? String(filters.className) : null;
  const tn = filters.teacherName != null && String(filters.teacherName).trim() !== '' ? String(filters.teacherName) : null;
  const asOf = resolveScheduleAsOfDate(filters);
  const where = {
    effectiveFrom: { lte: asOf },
    OR: [{ effectiveTo: null }, { effectiveTo: { gte: asOf } }],
  };
  if (cn) where.class = { name: cn };
  if (tn) where.teacher = { name: tn };
  const rows = await prisma.schedule.findMany({
    where,
    include: { class: true, subject: true, teacher: true },
    orderBy: [{ dayOfWeek: 'asc' }, { period: 'asc' }],
  });
  return rows.map((r) => ({
    id: r.id,
    class: r.class.name,
    subject: r.subject.name,
    teacher: r.teacher.name,
    dayOfWeek: DAY_ENUM_TO_NUM[r.dayOfWeek],
    period: r.period,
    room: r.room || r.class.room || '',
    effectiveFrom: formatScheduleDateYmd(r.effectiveFrom),
    effectiveTo: r.effectiveTo ? formatScheduleDateYmd(r.effectiveTo) : null,
  }));
}

function formatTimeHHMM(value) {
  const d = new Date(value);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function normalizeAcademicYear(raw) {
  const value = String(raw || '').trim();
  // Hỗ trợ "2025-2026" hoặc "2025/2026"
  const m = /^(\d{4})\s*[-/]\s*(\d{4})$/.exec(value);
  if (!m) {
    throw Object.assign(new Error('academicYear phải theo định dạng YYYY-YYYY'), { status: 400 });
  }
  const start = Number(m[1]);
  const end = Number(m[2]);
  if (end !== start + 1) {
    throw Object.assign(new Error('academicYear không hợp lệ (ví dụ: 2025-2026)'), { status: 400 });
  }
  return `${start}-${end}`;
}

function getDefaultAcademicYear(now = new Date()) {
  const y = now.getFullYear();
  const start = now.getMonth() >= 8 ? y : y - 1;
  return `${start}-${start + 1}`;
}

function inferSemesterNameFromDate(dt) {
  const d = dt instanceof Date ? dt : new Date(dt);
  const m = d.getMonth() + 1;
  return m >= 8 ? 'HK1' : 'HK2';
}

const SCORE_META = {
  ORAL: { category: 'REGULAR', weight: 1 },
  QUIZ_15M: { category: 'REGULAR', weight: 1 },
  ASSIGNMENT: { category: 'REGULAR', weight: 1 },
  DISCUSSION: { category: 'REGULAR', weight: 1 },
  PRESENTATION: { category: 'REGULAR', weight: 1 },
  MIDTERM: { category: 'PERIODIC', weight: 2 },
  FINAL: { category: 'PERIODIC', weight: 3 },
  RESEARCH: { category: 'PROJECT', weight: 1 },
  EXPERIMENT: { category: 'PROJECT', weight: 1 },
  REPORT: { category: 'PROJECT', weight: 1 },
  PRODUCT: { category: 'PROJECT', weight: 1 },
  FINAL_EXAM: { category: 'FINAL_EXAM', weight: 3 },
  ATTITUDE: { category: 'BEHAVIORAL', weight: 1 },
  TEAMWORK: { category: 'BEHAVIORAL', weight: 1 },
  PROBLEM_SOLVING: { category: 'BEHAVIORAL', weight: 1 },
};

function normalizeScoreType(raw) {
  const key = String(raw || '').trim().toUpperCase();
  if (!SCORE_META[key]) {
    throw Object.assign(new Error('scoreType không hợp lệ'), { status: 400 });
  }
  return key;
}

function normalizeScoreValue(raw) {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 10) {
    throw Object.assign(new Error('scoreValue phải trong khoảng 0..10'), { status: 400 });
  }
  return Math.round(value * 100) / 100;
}

function to1Decimal(n) {
  return Math.round(n * 10) / 10;
}

function rankByOverallAverage(avg) {
  if (avg == null) return 'UNRANKED';
  if (avg >= 9) return 'EXCELLENT';
  if (avg >= 8) return 'GOOD';
  if (avg >= 6.5) return 'AVERAGE';
  if (avg >= 5) return 'PASS';
  return 'NEEDS_IMPROVEMENT';
}

function computeWeightedAverage(entries) {
  let num = 0;
  let den = 0;
  for (const e of entries) {
    const meta = SCORE_META[e.scoreType];
    if (!meta || meta.category === 'BEHAVIORAL') continue;
    const w = meta.weight;
    num += Number(e.scoreValue) * w;
    den += w;
  }
  if (!den) return null;
  return to1Decimal(num / den);
}

async function listStudentTimetable(userId, filters = {}) {
  const student = await prisma.student.findUnique({
    where: { userId: Number(userId) },
    select: { classId: true },
  });
  if (!student) {
    throw Object.assign(new Error('Không tìm thấy hồ sơ học sinh'), { status: 404 });
  }
  if (!student.classId) {
    return [];
  }

  const asOf = resolveScheduleAsOfDate(filters);

  const rows = await prisma.schedule.findMany({
    where: {
      classId: student.classId,
      effectiveFrom: { lte: asOf },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: asOf } }],
    },
    include: { subject: true, teacher: true, class: true },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });

  return rows.map((r) => ({
    id: r.id,
    subject: r.subject.name,
    teacher: r.teacher.name,
    classroom: r.room || r.class.room || '',
    dayOfWeek: DAY_ENUM_TO_NUM[r.dayOfWeek],
    startTime: formatTimeHHMM(r.startTime),
    endTime: formatTimeHHMM(r.endTime),
  }));
}

function normalizeScheduleActorUserId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function createSchedule(body, actor = {}) {
  const cls = await prisma.class.findFirst({ where: { name: body.className } });
  const teacher = await prisma.teacher.findFirst({ where: { name: body.teacherName } });
  if (!cls || !teacher) {
    throw Object.assign(new Error('className / teacherName không hợp lệ'), { status: 400 });
  }
  const subjectName = String(body.subjectName || '').trim();
  const subject = await prisma.subject.findFirst({
    where: { name: subjectName, teacherId: teacher.id },
  });
  if (!subject) {
    throw Object.assign(
      new Error(
        `Không có môn "${subjectName}" gán cho giáo viên "${teacher.name}". ` +
          'Với môn nhiều GV: thêm bản ghi môn cùng tên cho từng GV trong Quản lý môn, rồi chọn đúng GV ở form TKB.',
      ),
      { status: 400 },
    );
  }
  const dayEnum = NUM_TO_DAY_ENUM[Number(body.dayOfWeek)];
  if (!dayEnum) throw Object.assign(new Error('dayOfWeek 1–7'), { status: 400 });
  const period = Number(body.period) || 1;
  const { startTime, endTime } = timesForPeriod(period);

  const { from: effFrom, to: effTo } = normalizeScheduleEffectiveRange(body, null, null);

  const actorUserId = normalizeScheduleActorUserId(actor.userId);
  const actorEmail = String(actor.email || '').trim().slice(0, 320);

  return prisma.$transaction(async (tx) => {
    await assertScheduleSlotNoDateOverlap(tx, {
      classId: cls.id,
      teacherId: teacher.id,
      dayEnum,
      period,
      from: effFrom,
      to: effTo,
      excludeId: null,
    });
    const row = await tx.schedule.create({
      data: {
        classId: cls.id,
        subjectId: subject.id,
        teacherId: teacher.id,
        dayOfWeek: dayEnum,
        period,
        room: body.room || null,
        startTime,
        endTime,
        effectiveFrom: effFrom,
        effectiveTo: effTo,
      },
      include: { class: true, subject: true, teacher: true },
    });
    await tx.scheduleHistory.create({
      data: {
        action: 'CREATE',
        scheduleId: row.id,
        actorUserId,
        actorEmail,
        className: row.class.name,
        subjectName: row.subject.name,
        teacherName: row.teacher.name,
        dayOfWeek: DAY_ENUM_TO_NUM[row.dayOfWeek],
        period: row.period,
        room: row.room || row.class.room || '',
        detail: {
          effectiveFrom: formatScheduleDateYmd(row.effectiveFrom),
          effectiveTo: row.effectiveTo ? formatScheduleDateYmd(row.effectiveTo) : null,
        },
      },
    });
    return {
      id: row.id,
      class: row.class.name,
      subject: row.subject.name,
      teacher: row.teacher.name,
      dayOfWeek: DAY_ENUM_TO_NUM[row.dayOfWeek],
      period: row.period,
      room: row.room || row.class.room || '',
      effectiveFrom: formatScheduleDateYmd(row.effectiveFrom),
      effectiveTo: row.effectiveTo ? formatScheduleDateYmd(row.effectiveTo) : null,
    };
  });
}

async function updateSchedule(id, body, actor = {}) {
  const sid = Number(id);
  if (!Number.isInteger(sid) || sid < 1) {
    throw Object.assign(new Error('id tiết học không hợp lệ'), { status: 400 });
  }
  const existing = await prisma.schedule.findUnique({
    where: { id: sid },
    include: { class: true, subject: true, teacher: true },
  });
  if (!existing) {
    throw Object.assign(new Error('Không tìm thấy tiết học'), { status: 404 });
  }

  const className = body.className != null ? String(body.className).trim() : existing.class.name;
  const subjectName = body.subjectName != null ? String(body.subjectName).trim() : existing.subject.name;
  const teacherName = body.teacherName != null ? String(body.teacherName).trim() : existing.teacher.name;

  const cls = await prisma.class.findFirst({ where: { name: className } });
  const teacher = await prisma.teacher.findFirst({ where: { name: teacherName } });
  if (!cls || !teacher) {
    throw Object.assign(new Error('className / teacherName không hợp lệ'), { status: 400 });
  }
  const subject = await prisma.subject.findFirst({
    where: { name: subjectName, teacherId: teacher.id },
  });
  if (!subject) {
    throw Object.assign(
      new Error(
        `Không có môn "${subjectName}" gán cho giáo viên "${teacherName}". ` +
          'Chọn GV trùng với phân công môn trong Quản lý môn học.',
      ),
      { status: 400 },
    );
  }

  const dayOfWeek = Number(body.dayOfWeek ?? DAY_ENUM_TO_NUM[existing.dayOfWeek]);
  const dayEnum = NUM_TO_DAY_ENUM[dayOfWeek];
  if (!dayEnum) throw Object.assign(new Error('dayOfWeek 1–7'), { status: 400 });
  const period = Number(body.period ?? existing.period) || 1;
  const { startTime, endTime } = timesForPeriod(period);

  const { from: effFrom, to: effTo } = normalizeScheduleEffectiveRange(
    body,
    existing.effectiveFrom,
    existing.effectiveTo,
  );

  const before = {
    className: existing.class.name,
    subjectName: existing.subject.name,
    teacherName: existing.teacher.name,
    dayOfWeek: DAY_ENUM_TO_NUM[existing.dayOfWeek],
    period: existing.period,
    room: existing.room || existing.class.room || '',
    effectiveFrom: formatScheduleDateYmd(existing.effectiveFrom),
    effectiveTo: existing.effectiveTo ? formatScheduleDateYmd(existing.effectiveTo) : null,
  };

  const actorUserId = normalizeScheduleActorUserId(actor.userId);
  const actorEmail = String(actor.email || '').trim().slice(0, 320);

  return prisma.$transaction(async (tx) => {
    await assertScheduleSlotNoDateOverlap(tx, {
      classId: cls.id,
      teacherId: teacher.id,
      dayEnum,
      period,
      from: effFrom,
      to: effTo,
      excludeId: sid,
    });
    const row = await tx.schedule.update({
      where: { id: sid },
      data: {
        classId: cls.id,
        subjectId: subject.id,
        teacherId: teacher.id,
        dayOfWeek: dayEnum,
        period,
        room: body.room !== undefined ? body.room || null : existing.room,
        startTime,
        endTime,
        effectiveFrom: effFrom,
        effectiveTo: effTo,
      },
      include: { class: true, subject: true, teacher: true },
    });
    await tx.scheduleHistory.create({
      data: {
        action: 'UPDATE',
        scheduleId: row.id,
        actorUserId,
        actorEmail,
        className: row.class.name,
        subjectName: row.subject.name,
        teacherName: row.teacher.name,
        dayOfWeek: DAY_ENUM_TO_NUM[row.dayOfWeek],
        period: row.period,
        room: row.room || row.class.room || '',
        detail: { before },
      },
    });
    return {
      id: row.id,
      class: row.class.name,
      subject: row.subject.name,
      teacher: row.teacher.name,
      dayOfWeek: DAY_ENUM_TO_NUM[row.dayOfWeek],
      period: row.period,
      room: row.room || row.class.room || '',
      effectiveFrom: formatScheduleDateYmd(row.effectiveFrom),
      effectiveTo: row.effectiveTo ? formatScheduleDateYmd(row.effectiveTo) : null,
    };
  });
}

async function listScheduleHistory(filters = {}) {
  const limit = Math.min(500, Math.max(1, Number(filters.limit) || 120));
  const cn =
    filters.className != null && String(filters.className).trim() !== ''
      ? String(filters.className).trim()
      : null;
  const tn =
    filters.teacherName != null && String(filters.teacherName).trim() !== ''
      ? String(filters.teacherName).trim()
      : null;
  const where = {};
  if (cn) where.className = cn;
  if (tn) where.teacherName = tn;

  const rows = await prisma.scheduleHistory.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return rows.map((r) => ({
    id: r.id,
    createdAt: r.createdAt.toISOString(),
    action: r.action,
    scheduleId: r.scheduleId,
    actorEmail: r.actorEmail,
    actorUserId: r.actorUserId,
    className: r.className,
    subjectName: r.subjectName,
    teacherName: r.teacherName,
    dayOfWeek: r.dayOfWeek,
    period: r.period,
    room: r.room,
    detail: r.detail,
  }));
}

async function createTimetable(body) {
  const classId = Number(body?.classId);
  const teacherId = Number(body?.teacherId);
  const dayOfWeek = Number(body?.dayOfWeek);
  const period = Number(body?.period);
  const subjectCode = String(body?.subjectCode || '').trim().toUpperCase();
  const academicYear = normalizeAcademicYear(body?.academicYear);

  if (!Number.isInteger(classId) || classId < 1) {
    throw Object.assign(new Error('classId không hợp lệ'), { status: 400 });
  }
  if (!Number.isInteger(teacherId) || teacherId < 1) {
    throw Object.assign(new Error('teacherId không hợp lệ'), { status: 400 });
  }
  if (!subjectCode) {
    throw Object.assign(new Error('subjectCode là bắt buộc'), { status: 400 });
  }
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 2 || dayOfWeek > 7) {
    throw Object.assign(new Error('dayOfWeek phải từ 2 đến 7'), { status: 400 });
  }
  if (!Number.isInteger(period) || period < 1 || period > 9) {
    throw Object.assign(new Error('period phải từ 1 đến 9'), { status: 400 });
  }
  if (body?.startTime != null || body?.endTime != null) {
    throw Object.assign(
      new Error('Không được nhập startTime/endTime thủ công. Hệ thống tự gán theo period.'),
      { status: 400 },
    );
  }
  const { startTime, endTime } = timesForPeriod(period);

  const [klass, teacher] = await Promise.all([
    prisma.class.findUnique({ where: { id: classId }, select: { id: true, name: true } }),
    prisma.teacher.findUnique({ where: { id: teacherId }, select: { id: true, name: true } }),
  ]);
  if (!klass) throw Object.assign(new Error('Không tìm thấy lớp học'), { status: 404 });
  if (!teacher) throw Object.assign(new Error('Không tìm thấy giáo viên'), { status: 404 });

  // Validate môn học theo mã để tránh nhập sai mã môn.
  const subject = await prisma.subject.findFirst({
    where: { code: { equals: subjectCode, mode: 'insensitive' } },
    select: { id: true, name: true },
  });
  if (!subject) {
    throw Object.assign(new Error('subjectCode không tồn tại trong hệ thống'), { status: 400 });
  }

  // Conflict: cùng lớp + cùng slot + cùng năm học
  const classConflict = await prisma.timetable.findFirst({
    where: { classId, academicYear, dayOfWeek, period },
    select: { id: true },
  });
  if (classConflict) {
    throw Object.assign(new Error('Class conflict: lớp đã có môn học ở khung giờ này'), { status: 409 });
  }

  // Conflict: cùng giáo viên + cùng slot + cùng năm học
  const teacherConflict = await prisma.timetable.findFirst({
    where: { teacherId, academicYear, dayOfWeek, period },
    select: { id: true },
  });
  if (teacherConflict) {
    throw Object.assign(new Error('Teacher conflict: giáo viên đã dạy lớp khác ở khung giờ này'), { status: 409 });
  }

  const row = await prisma.timetable.create({
    data: {
      classId,
      teacherId,
      subjectCode,
      academicYear,
      dayOfWeek,
      period,
      startTime,
      endTime,
    },
    include: {
      class: { select: { id: true, name: true } },
      teacher: { select: { id: true, name: true } },
    },
  });

  return {
    id: row.id,
    classId: row.classId,
    className: row.class.name,
    teacherId: row.teacherId,
    teacherName: row.teacher.name,
    subjectCode: row.subjectCode,
    subjectName: subject.name,
    academicYear: row.academicYear,
    dayOfWeek: row.dayOfWeek,
    period: row.period,
    startTime: formatTimeHHMM(row.startTime),
    endTime: formatTimeHHMM(row.endTime),
  };
}

async function listTimetables(filters = {}) {
  const where = {};
  if (filters.academicYear != null && String(filters.academicYear).trim() !== '') {
    where.academicYear = normalizeAcademicYear(filters.academicYear);
  }
  if (filters.teacherId != null && String(filters.teacherId).trim() !== '') {
    const teacherId = Number(filters.teacherId);
    if (!Number.isInteger(teacherId) || teacherId < 1) {
      throw Object.assign(new Error('teacherId không hợp lệ'), { status: 400 });
    }
    where.teacherId = teacherId;
  }
  if (filters.classId != null && String(filters.classId).trim() !== '') {
    const classId = Number(filters.classId);
    if (!Number.isInteger(classId) || classId < 1) {
      throw Object.assign(new Error('classId không hợp lệ'), { status: 400 });
    }
    where.classId = classId;
  }

  const rows = await prisma.timetable.findMany({
    where,
    include: {
      class: { select: { id: true, name: true } },
      teacher: { select: { id: true, name: true, teacherCode: true } },
    },
    orderBy: [{ academicYear: 'asc' }, { dayOfWeek: 'asc' }, { period: 'asc' }, { id: 'asc' }],
  });

  return rows.map((r) => ({
    id: r.id,
    classId: r.classId,
    className: r.class.name,
    teacherId: r.teacherId,
    teacherName: r.teacher.name,
    teacherCode: r.teacher.teacherCode,
    subjectCode: r.subjectCode,
    academicYear: r.academicYear,
    dayOfWeek: r.dayOfWeek,
    period: r.period,
    startTime: formatTimeHHMM(r.startTime),
    endTime: formatTimeHHMM(r.endTime),
  }));
}

async function createScoreEntry(body, actorUserId) {
  const studentId = Number(body?.studentId);
  const subjectIdRaw = body?.subjectId;
  const subjectId = subjectIdRaw == null || subjectIdRaw === '' ? null : Number(subjectIdRaw);
  const scoreType = normalizeScoreType(body?.scoreType);
  const scoreValue = normalizeScoreValue(body?.scoreValue);
  const academicYear = body?.academicYear ? normalizeAcademicYear(body.academicYear) : getDefaultAcademicYear();
  const note = body?.note == null ? null : String(body.note).trim() || null;
  const evaluatedAt = body?.evaluatedAt ? new Date(body.evaluatedAt) : new Date();
  const semesterIdRaw = body?.semesterId;
  const semesterIdInput =
    semesterIdRaw == null || semesterIdRaw === '' ? null : Number(semesterIdRaw);

  if (!Number.isInteger(studentId) || studentId < 1) {
    throw Object.assign(new Error('studentId không hợp lệ'), { status: 400 });
  }
  if (subjectId != null && (!Number.isInteger(subjectId) || subjectId < 1)) {
    throw Object.assign(new Error('subjectId không hợp lệ'), { status: 400 });
  }
  if (SCORE_META[scoreType].category !== 'BEHAVIORAL' && subjectId == null) {
    throw Object.assign(new Error('subjectId là bắt buộc với điểm học thuật'), { status: 400 });
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true, class: { select: { grade: true } } },
  });
  if (!student) throw Object.assign(new Error('Không tìm thấy học sinh'), { status: 404 });

  if (subjectId != null) {
    const subject = await prisma.subject.findUnique({ where: { id: subjectId }, select: { id: true, grade: true } });
    if (!subject) throw Object.assign(new Error('Không tìm thấy môn học'), { status: 404 });
    const classGrade = student.class?.grade;
    if (subject.grade != null && classGrade != null && subject.grade !== classGrade) {
      throw Object.assign(
        new Error('Môn học không thuộc khối của lớp học sinh (chỉ nhập điểm môn khối tương ứng hoặc môn chung).'),
        { status: 400 },
      );
    }
  }

  let semester;
  if (semesterIdInput != null) {
    if (!Number.isInteger(semesterIdInput) || semesterIdInput < 1) {
      throw Object.assign(new Error('semesterId không hợp lệ'), { status: 400 });
    }
    semester = await prisma.semester.findUnique({ where: { id: semesterIdInput } });
  } else {
    const m = /^(\d{4})-(\d{4})$/.exec(academicYear);
    const year = m ? Number(m[1]) : null;
    const name = inferSemesterNameFromDate(evaluatedAt);
    semester = year
      ? await prisma.semester.findFirst({
          where: { year, name, status: 'ACTIVE' },
          orderBy: { id: 'desc' },
        })
      : null;
  }
  if (!semester) {
    throw Object.assign(new Error('Không tìm thấy học kỳ ACTIVE để nhập điểm'), { status: 409 });
  }
  if (semester.status !== 'ACTIVE') {
    throw Object.assign(
      new Error(
        semester.status === 'DRAFT'
          ? 'Học kỳ chưa mở nhập điểm (DRAFT). Admin vào «Khóa/Tổng kết kỳ» → «Mở kỳ nhập điểm».'
          : 'Học kỳ đã khóa/tổng kết, không thể nhập điểm',
      ),
      { status: 409 },
    );
  }

  await assertGradeNotLocked(studentId, semester.id);

  let evaluatorTeacherId = null;
  if (Number.isInteger(Number(actorUserId))) {
    const actorTeacher = await prisma.teacher.findUnique({
      where: { userId: Number(actorUserId) },
      select: { id: true },
    });
    evaluatorTeacherId = actorTeacher?.id || null;
  }

  // Upsert theo khóa nghiệp vụ (student + subject + semester + scoreType):
  // nếu đã có thì cập nhật để tránh tạo bản ghi trùng khi người dùng sửa điểm cũ.
  const existing = await prisma.scoreEntry.findFirst({
    where: {
      studentId,
      subjectId,
      semesterId: semester.id,
      scoreType,
    },
    select: { id: true },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
  });
  if (existing) {
    return prisma.scoreEntry.update({
      where: { id: existing.id },
      data: {
        academicYear,
        category: SCORE_META[scoreType].category,
        scoreValue,
        evaluatedAt,
        evaluatorTeacherId,
        note,
      },
    });
  }

  return prisma.scoreEntry.create({
    data: {
      studentId,
      subjectId,
      semesterId: semester.id,
      academicYear,
      scoreType,
      category: SCORE_META[scoreType].category,
      scoreValue,
      evaluatedAt,
      evaluatorTeacherId,
      note,
    },
  });
}

async function updateScoreEntry(id, body, actorUserId, actorRole) {
  const eid = Number(id);
  if (!Number.isInteger(eid) || eid < 1) {
    throw Object.assign(new Error('id bản ghi điểm không hợp lệ'), { status: 400 });
  }
  const existing = await prisma.scoreEntry.findUnique({
    where: { id: eid },
    include: { semester: true },
  });
  if (!existing) {
    throw Object.assign(new Error('Không tìm thấy bản ghi điểm'), { status: 404 });
  }

  await assertGradeNotLocked(existing.studentId, existing.semesterId);

  const st = existing.semester?.status;
  if (!existing.semester) {
    throw Object.assign(new Error('Không tìm thấy học kỳ của bản ghi điểm'), { status: 409 });
  }
  if (st === 'FINALIZED') {
    throw Object.assign(new Error('Học kỳ đã tổng kết, không thể sửa điểm'), { status: 409 });
  }
  if (st === 'DRAFT') {
    throw Object.assign(
      new Error('Học kỳ chưa mở nhập điểm. Admin cần «Mở kỳ nhập điểm» trước khi GV nhập/sửa điểm.'),
      { status: 409 },
    );
  }
  const adminCanEditLocked = (actorRole === 'ADMIN' || actorRole === 'BGH') && st === 'LOCKED';
  const canEditWhileActive =
    st === 'ACTIVE' && (actorRole === 'TEACHER' || actorRole === 'ADMIN' || actorRole === 'BGH');
  if (!canEditWhileActive && !adminCanEditLocked) {
    throw Object.assign(new Error('Học kỳ đã khóa hoặc không được phép sửa điểm'), { status: 409 });
  }

  const scoreValue =
    body?.scoreValue == null || body?.scoreValue === ''
      ? existing.scoreValue
      : normalizeScoreValue(body.scoreValue);
  const note = body?.note !== undefined ? (body.note == null ? null : String(body.note).trim() || null) : existing.note;

  let evaluatorTeacherId = existing.evaluatorTeacherId;
  if (Number.isInteger(Number(actorUserId))) {
    const actorTeacher = await prisma.teacher.findUnique({
      where: { userId: Number(actorUserId) },
      select: { id: true },
    });
    evaluatorTeacherId = actorTeacher?.id || evaluatorTeacherId;
  }

  return prisma.scoreEntry.update({
    where: { id: eid },
    data: {
      scoreValue,
      note,
      evaluatorTeacherId,
      category: SCORE_META[existing.scoreType].category,
    },
  });
}

async function bulkCreateScoreEntries(body, actorUserId, actorRole) {
  const items = Array.isArray(body?.entries) ? body.entries : [];
  if (!items.length) {
    throw Object.assign(new Error('entries phải là mảng không rỗng'), { status: 400 });
  }

  const created = [];
  const updated = [];
  const errors = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i] || {};
    const idRaw = item.id ?? item.entryId;
    const hasId = idRaw != null && String(idRaw).trim() !== '' && Number.isInteger(Number(idRaw)) && Number(idRaw) > 0;
    try {
      if (hasId) {
        const row = await updateScoreEntry(
          Number(idRaw),
          { scoreValue: item.scoreValue, note: item.note },
          actorUserId,
          actorRole,
        );
        updated.push(row);
      } else {
        const row = await createScoreEntry(item, actorUserId);
        created.push(row);
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Dữ liệu không hợp lệ';
      errors.push({ index: i, error: message });
    }
  }

  return {
    total: items.length,
    successCount: created.length + updated.length,
    createdCount: created.length,
    updatedCount: updated.length,
    failedCount: errors.length,
    created,
    updated,
    errors,
  };
}

async function listGradeEntries(filters = {}) {
  const where = {};
  if (filters.semesterId != null && String(filters.semesterId).trim() !== '') {
    const semesterId = Number(filters.semesterId);
    if (!Number.isInteger(semesterId) || semesterId < 1) {
      throw Object.assign(new Error('semesterId không hợp lệ'), { status: 400 });
    }
    where.semesterId = semesterId;
  }
  if (filters.academicYear != null && String(filters.academicYear).trim() !== '') {
    where.academicYear = normalizeAcademicYear(filters.academicYear);
  }
  if (filters.studentId != null && String(filters.studentId).trim() !== '') {
    const studentId = Number(filters.studentId);
    if (!Number.isInteger(studentId) || studentId < 1) {
      throw Object.assign(new Error('studentId không hợp lệ'), { status: 400 });
    }
    where.studentId = studentId;
  }
  if (filters.subjectId != null && String(filters.subjectId).trim() !== '') {
    const subjectId = Number(filters.subjectId);
    if (!Number.isInteger(subjectId) || subjectId < 1) {
      throw Object.assign(new Error('subjectId không hợp lệ'), { status: 400 });
    }
    where.subjectId = subjectId;
  }
  if (filters.scoreType != null && String(filters.scoreType).trim() !== '') {
    where.scoreType = normalizeScoreType(filters.scoreType);
  }

  const rows = await prisma.scoreEntry.findMany({
    where,
    include: {
      student: { include: { class: true } },
      subject: true,
      semester: { select: { id: true, name: true, year: true } },
      evaluator: { select: { id: true, name: true } },
    },
    orderBy: [{ academicYear: 'asc' }, { studentId: 'asc' }, { subjectId: 'asc' }, { evaluatedAt: 'asc' }],
  });

  return rows.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: r.student.name,
    className: r.student.class?.name || '—',
    subjectId: r.subjectId,
    subjectName: r.subject?.name || null,
    academicYear: r.academicYear,
    scoreType: r.scoreType,
    category: r.category,
    scoreValue: r.scoreValue,
    evaluatedAt: r.evaluatedAt.toISOString().slice(0, 10),
    semesterId: r.semesterId,
    semesterName: r.semester?.name || null,
    semesterYear: r.semester?.year || null,
    evaluatorTeacherId: r.evaluatorTeacherId,
    evaluatorName: r.evaluator?.name || null,
    note: r.note,
  }));
}

async function listGrades(filters = {}) {
  const entries = await listGradeEntries(filters);
  const grouped = new Map();

  for (const e of entries) {
    if (e.subjectId == null) continue;
    const key = `${e.studentId}:${e.subjectId}:${e.academicYear}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        studentId: e.studentId,
        studentName: e.studentName,
        className: e.className,
        subjectId: e.subjectId,
        subject: e.subjectName || '—',
        academicYear: e.academicYear,
        items: [],
      });
    }
    grouped.get(key).items.push(e);
  }

  const rows = [];
  for (const g of grouped.values()) {
    const score15minList = g.items
      .filter((x) => x.scoreType === 'QUIZ_15M')
      .map((x) => Number(x.scoreValue));
    const scoreMidList = g.items.filter((x) => x.scoreType === 'MIDTERM').map((x) => Number(x.scoreValue));
    const scoreFinalList = g.items
      .filter((x) => x.scoreType === 'FINAL' || x.scoreType === 'FINAL_EXAM')
      .map((x) => Number(x.scoreValue));

    const avg15 = score15minList.length
      ? to1Decimal(score15minList.reduce((a, b) => a + b, 0) / score15minList.length)
      : null;
    const avgMid = scoreMidList.length
      ? to1Decimal(scoreMidList.reduce((a, b) => a + b, 0) / scoreMidList.length)
      : null;
    const avgFinal = scoreFinalList.length
      ? to1Decimal(scoreFinalList.reduce((a, b) => a + b, 0) / scoreFinalList.length)
      : null;

    rows.push({
      studentId: g.studentId,
      subjectId: g.subjectId,
      studentName: g.studentName,
      className: g.className,
      subject: g.subject,
      academicYear: g.academicYear,
      score15min: avg15,
      scoreMid: avgMid,
      scoreFinal: avgFinal,
      average: computeWeightedAverage(g.items),
      breakdown: g.items,
    });
  }

  return rows.sort(
    (a, b) =>
      a.academicYear.localeCompare(b.academicYear) ||
      a.className.localeCompare(b.className) ||
      a.studentName.localeCompare(b.studentName) ||
      a.subject.localeCompare(b.subject),
  );
}

async function upsertScore(body, actorUserId) {
  const studentId = Number(body?.studentId);
  const subjectId = Number(body?.subjectId);
  if (!Number.isInteger(studentId) || studentId < 1 || !Number.isInteger(subjectId) || subjectId < 1) {
    throw Object.assign(new Error('studentId/subjectId không hợp lệ'), { status: 400 });
  }

  const academicYear = body?.academicYear ? normalizeAcademicYear(body.academicYear) : getDefaultAcademicYear();
  const updates = [
    { key: 'score15min', scoreType: 'QUIZ_15M' },
    { key: 'scoreMid', scoreType: 'MIDTERM' },
    { key: 'scoreFinal', scoreType: 'FINAL' },
  ];

  const result = {};
  for (const u of updates) {
    if (!(u.key in body)) continue;
    const raw = body[u.key];
    const where = {
      studentId,
      subjectId,
      academicYear,
      scoreType: u.scoreType,
    };

    const existing = await prisma.scoreEntry.findFirst({
      where,
      select: { id: true, studentId: true, semesterId: true },
      orderBy: { id: 'asc' },
    });

    if (existing) {
      await assertGradeNotLocked(existing.studentId, existing.semesterId);
    }

    if (raw == null || raw === '') {
      if (existing) {
        await prisma.scoreEntry.delete({ where: { id: existing.id } });
      }
      result[u.key] = null;
      continue;
    }

    const value = normalizeScoreValue(raw);
    if (existing) {
      await prisma.scoreEntry.update({
        where: { id: existing.id },
        data: { scoreValue: value, category: SCORE_META[u.scoreType].category },
      });
      result[u.key] = value;
      continue;
    }

    const created = await createScoreEntry(
      {
        studentId,
        subjectId,
        academicYear,
        scoreType: u.scoreType,
        scoreValue: value,
      },
      actorUserId,
    );
    result[u.key] = created.scoreValue;
  }

  const fresh = await listGrades({ academicYear, studentId, subjectId });
  const row = fresh.find((x) => x.studentId === studentId && x.subjectId === subjectId) || null;
  return { ...result, average: row?.average ?? null };
}

async function getYearSummary(filters = {}) {
  const academicYear = filters.academicYear ? normalizeAcademicYear(filters.academicYear) : getDefaultAcademicYear();
  const entries = await listGradeEntries({ academicYear });
  const subjectMap = new Map();

  for (const e of entries) {
    if (e.subjectId == null) continue;
    const key = `${e.studentId}:${e.subjectId}`;
    if (!subjectMap.has(key)) {
      subjectMap.set(key, {
        studentId: e.studentId,
        studentName: e.studentName,
        className: e.className,
        subjectId: e.subjectId,
        subjectName: e.subjectName || '—',
        academicYear,
        entries: [],
      });
    }
    subjectMap.get(key).entries.push(e);
  }

  const studentMap = new Map();
  for (const x of subjectMap.values()) {
    const avg = computeWeightedAverage(x.entries);
    if (!studentMap.has(x.studentId)) {
      studentMap.set(x.studentId, {
        studentId: x.studentId,
        studentName: x.studentName,
        className: x.className,
        academicYear,
        subjectSummaries: [],
      });
    }
    studentMap.get(x.studentId).subjectSummaries.push({
      subjectId: x.subjectId,
      subjectName: x.subjectName,
      average: avg,
    });
  }

  const rows = [];
  for (const s of studentMap.values()) {
    const subjectAverages = s.subjectSummaries.map((v) => v.average).filter((v) => v != null);
    const overallAverage = subjectAverages.length
      ? to1Decimal(subjectAverages.reduce((a, b) => a + b, 0) / subjectAverages.length)
      : null;
    rows.push({
      studentId: s.studentId,
      studentName: s.studentName,
      className: s.className,
      academicYear: s.academicYear,
      subjectSummaries: s.subjectSummaries,
      overallAverage,
      ranking: rankByOverallAverage(overallAverage),
    });
  }

  return rows.sort(
    (a, b) =>
      a.className.localeCompare(b.className) ||
      (b.overallAverage ?? -1) - (a.overallAverage ?? -1) ||
      a.studentName.localeCompare(b.studentName),
  );
}

async function getBehaviorStats(filters = {}) {
  const where = {};
  if (filters.academicYear != null && String(filters.academicYear).trim() !== '') {
    where.academicYear = normalizeAcademicYear(filters.academicYear);
  }
  where.category = 'BEHAVIORAL';

  if (filters.className != null && String(filters.className).trim() !== '') {
    where.student = { class: { name: String(filters.className).trim() } };
  }

  const entries = await prisma.scoreEntry.findMany({
    where,
    include: {
      student: {
        include: {
          class: true,
        },
      },
    },
    orderBy: [{ studentId: 'asc' }, { scoreType: 'asc' }, { evaluatedAt: 'asc' }],
  });

  const grouped = new Map();
  for (const e of entries) {
    const key = String(e.studentId);
    if (!grouped.has(key)) {
      grouped.set(key, {
        studentId: e.studentId,
        studentName: e.student.name,
        className: e.student.class?.name || '—',
        attitude: [],
        teamwork: [],
        problemSolving: [],
      });
    }
    const row = grouped.get(key);
    if (e.scoreType === 'ATTITUDE') row.attitude.push(Number(e.scoreValue));
    if (e.scoreType === 'TEAMWORK') row.teamwork.push(Number(e.scoreValue));
    if (e.scoreType === 'PROBLEM_SOLVING') row.problemSolving.push(Number(e.scoreValue));
  }

  const students = Array.from(grouped.values()).map((s) => {
    const avgAttitude = s.attitude.length ? to1Decimal(s.attitude.reduce((a, b) => a + b, 0) / s.attitude.length) : null;
    const avgTeamwork = s.teamwork.length ? to1Decimal(s.teamwork.reduce((a, b) => a + b, 0) / s.teamwork.length) : null;
    const avgProblemSolving = s.problemSolving.length
      ? to1Decimal(s.problemSolving.reduce((a, b) => a + b, 0) / s.problemSolving.length)
      : null;
    const parts = [avgAttitude, avgTeamwork, avgProblemSolving].filter((x) => x != null);
    const behaviorAverage = parts.length ? to1Decimal(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
    return {
      studentId: s.studentId,
      studentName: s.studentName,
      className: s.className,
      attitudeAverage: avgAttitude,
      teamworkAverage: avgTeamwork,
      problemSolvingAverage: avgProblemSolving,
      behaviorAverage,
      ranking: rankByOverallAverage(behaviorAverage),
    };
  });

  const classGrouped = new Map();
  for (const s of students) {
    if (!classGrouped.has(s.className)) {
      classGrouped.set(s.className, []);
    }
    classGrouped.get(s.className).push(s);
  }

  const classStats = Array.from(classGrouped.entries()).map(([className, rows]) => {
    const vals = rows.map((r) => r.behaviorAverage).filter((v) => v != null);
    return {
      className,
      studentCount: rows.length,
      behaviorAverage: vals.length ? to1Decimal(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
    };
  });

  return { students, classStats };
}

async function dashboardStats() {
  const [students, teachers, classes, subjects] = await Promise.all([
    prisma.student.count(),
    prisma.teacher.count(),
    prisma.class.count(),
    prisma.subject.count(),
  ]);
  return { students, teachers, classes, subjects };
}

/**
 * Học sinh mới thêm gần đây (theo id giảm dần — khớp thứ tự tạo trong hệ thống).
 * @param {unknown} rawLimit
 */
async function dashboardRecentStudents(rawLimit) {
  let limit = Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1) limit = 8;
  if (limit > 50) limit = 50;
  const rows = await prisma.student.findMany({
    orderBy: { id: 'desc' },
    take: limit,
    select: {
      id: true,
      name: true,
      studentCode: true,
      class: { select: { name: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    studentCode: r.studentCode,
    className: r.class?.name?.trim() ? r.class.name : '—',
  }));
}

async function metaClassNames() {
  const rows = await prisma.class.findMany({ select: { name: true }, orderBy: { name: 'asc' } });
  return rows.map((r) => r.name);
}

/** Cửa sổ chuyển từ "khóa thường" → "khóa vĩnh viễn". */
const GRADE_LOCK_FINALIZE_DAYS = 7;
const GRADE_LOCK_FINALIZE_MS = GRADE_LOCK_FINALIZE_DAYS * 24 * 60 * 60 * 1000;

function isLockMatured(createdAt) {
  if (!createdAt) return false;
  return Date.now() - new Date(createdAt).getTime() >= GRADE_LOCK_FINALIZE_MS;
}

/**
 * Tính snapshot HK cho duy nhất 1 học sinh (avg/conduct/classification) để lưu
 * vào StudentSemesterResult khi khóa chuyển sang trạng thái vĩnh viễn.
 */
async function computeStudentSemesterSnapshot(tx, studentId, semesterId) {
  const semsvc = require('./semesterService');
  const entries = await tx.scoreEntry.findMany({
    where: { studentId, semesterId },
    include: { student: { include: { class: { select: { id: true, name: true, grade: true } } } } },
  });
  if (!entries.length) return null;
  const all = semsvc.buildSemesterSnapshotsFromEntries(entries, semesterId);
  const mine = all.find((s) => s.studentId === studentId);
  if (!mine) return null;
  // Khi chỉ có 1 HS, không xếp hạng được — để rankInClass=null.
  return {
    avgScore: mine.avgScore,
    classification: mine.classification,
    conduct: mine.conduct,
  };
}

/**
 * Quét các bản ghi khóa đã quá 7 ngày kể từ `createdAt` mà chưa có `permanentAt`,
 * đánh dấu vĩnh viễn và snapshot sang `StudentSemesterResult` (idempotent).
 */
async function finalizeMaturedGradeLocks(filters = {}) {
  const cutoff = new Date(Date.now() - GRADE_LOCK_FINALIZE_MS);
  const where = { permanentAt: null, createdAt: { lte: cutoff } };
  if (filters.semesterId != null && String(filters.semesterId).trim() !== '') {
    const sid = Number(filters.semesterId);
    if (Number.isInteger(sid) && sid >= 1) where.semesterId = sid;
  }
  const due = await prisma.studentSemesterGradeLock.findMany({
    where,
    select: { id: true, studentId: true, semesterId: true, createdAt: true },
  });
  if (!due.length) return { count: 0 };

  const now = new Date();
  let count = 0;
  for (const row of due) {
    try {
      await prisma.$transaction(async (tx) => {
        const snap = await computeStudentSemesterSnapshot(tx, row.studentId, row.semesterId);
        if (snap) {
          await tx.studentSemesterResult.create({
            data: {
              studentId: row.studentId,
              semesterId: row.semesterId,
              avgScore: snap.avgScore == null ? 0 : snap.avgScore,
              rankInClass: null,
              classification: snap.classification,
              conduct: snap.conduct,
            },
          });
        }
        await tx.studentSemesterGradeLock.update({
          where: { id: row.id },
          data: { permanentAt: now },
        });
      });
      count += 1;
    } catch (err) {
      logger.error({ err, lockId: row.id }, 'finalizeMaturedGradeLocks: lỗi khi xử lý lock');
    }
  }
  return { count };
}

/**
 * @returns {Promise<{
 *   semesterId: number,
 *   semesterStatus: string,
 *   finalizeWindowDays: number,
 *   locks: Array<{ studentId: number, lockedAt: string, permanentAt: string|null,
 *                  isPermanent: boolean, autoFinalAt: string }>,
 * }>}
 */
async function listGradeLocks(filters = {}) {
  const semesterId = Number(filters.semesterId);
  if (!Number.isInteger(semesterId) || semesterId < 1) {
    throw Object.assign(new Error('semesterId không hợp lệ'), { status: 400 });
  }
  const sem = await prisma.semester.findUnique({
    where: { id: semesterId },
    select: { id: true, status: true },
  });
  if (!sem) throw Object.assign(new Error('Không tìm thấy học kỳ'), { status: 404 });

  // Chốt sổ các lock đã quá hạn 7 ngày trước khi trả về.
  await finalizeMaturedGradeLocks({ semesterId });

  const rows = await prisma.studentSemesterGradeLock.findMany({
    where: { semesterId },
    select: { studentId: true, createdAt: true, permanentAt: true },
    orderBy: { studentId: 'asc' },
  });
  return {
    semesterId,
    semesterStatus: sem.status,
    finalizeWindowDays: GRADE_LOCK_FINALIZE_DAYS,
    locks: rows.map((r) => ({
      studentId: r.studentId,
      lockedAt: r.createdAt,
      permanentAt: r.permanentAt,
      isPermanent: !!r.permanentAt || isLockMatured(r.createdAt),
      autoFinalAt: new Date(new Date(r.createdAt).getTime() + GRADE_LOCK_FINALIZE_MS),
    })),
  };
}

async function addGradeLocks(body, createdByUserId) {
  const semesterId = Number(body?.semesterId);
  if (!Number.isInteger(semesterId) || semesterId < 1) {
    throw Object.assign(new Error('semesterId không hợp lệ'), { status: 400 });
  }
  const sem = await prisma.semester.findUnique({
    where: { id: semesterId },
    select: { id: true, status: true, name: true, year: true },
  });
  if (!sem) throw Object.assign(new Error('Không tìm thấy học kỳ'), { status: 404 });
  if (sem.status !== 'ACTIVE') {
    throw Object.assign(
      new Error(
        `Chỉ khóa được điểm trong học kỳ ACTIVE. Học kỳ ${sem.name} ${sem.year}-${sem.year + 1} đang ở trạng thái ${sem.status}.`,
      ),
      { status: 409 },
    );
  }

  const raw = Array.isArray(body?.studentIds) ? body.studentIds : [];
  const studentIds = [...new Set(raw.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))];
  if (!studentIds.length) {
    throw Object.assign(new Error('studentIds phải là mảng không rỗng'), { status: 400 });
  }

  const uid = Number.isInteger(Number(createdByUserId)) ? Number(createdByUserId) : null;

  await prisma.studentSemesterGradeLock.createMany({
    data: studentIds.map((studentId) => ({
      studentId,
      semesterId,
      createdByUserId: uid,
    })),
    skipDuplicates: true,
  });

  return { semesterId, affectedStudentIds: studentIds };
}

async function removeGradeLocks(body) {
  const semesterId = Number(body?.semesterId);
  if (!Number.isInteger(semesterId) || semesterId < 1) {
    throw Object.assign(new Error('semesterId không hợp lệ'), { status: 400 });
  }
  const sem = await prisma.semester.findUnique({
    where: { id: semesterId },
    select: { id: true, status: true, name: true, year: true },
  });
  if (!sem) throw Object.assign(new Error('Không tìm thấy học kỳ'), { status: 404 });
  if (sem.status !== 'ACTIVE') {
    throw Object.assign(
      new Error('Chỉ mở khóa được điểm trong học kỳ ACTIVE. Học kỳ này đã đổi trạng thái.'),
      { status: 409 },
    );
  }

  const raw = Array.isArray(body?.studentIds) ? body.studentIds : [];
  const studentIds = [...new Set(raw.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))];
  if (!studentIds.length) {
    throw Object.assign(new Error('studentIds phải là mảng không rỗng'), { status: 400 });
  }

  // Cập nhật permanentAt cho những bản đã chín muồi để không lỡ tay xóa nhầm.
  await finalizeMaturedGradeLocks({ semesterId });

  const candidates = await prisma.studentSemesterGradeLock.findMany({
    where: { semesterId, studentId: { in: studentIds } },
    select: { id: true, studentId: true, permanentAt: true, createdAt: true },
  });

  const lockedIds = candidates
    .filter((c) => c.permanentAt != null || isLockMatured(c.createdAt))
    .map((c) => c.studentId);
  const removableIds = candidates
    .filter((c) => c.permanentAt == null && !isLockMatured(c.createdAt))
    .map((c) => c.studentId);

  if (lockedIds.length && !removableIds.length) {
    throw Object.assign(
      new Error(
        `Đã chốt vĩnh viễn (>= ${GRADE_LOCK_FINALIZE_DAYS} ngày) cho ${lockedIds.length} học sinh — không thể mở khóa.`,
      ),
      { status: 409 },
    );
  }

  let removedCount = 0;
  if (removableIds.length) {
    const result = await prisma.studentSemesterGradeLock.deleteMany({
      where: { semesterId, studentId: { in: removableIds } },
    });
    removedCount = result.count;
  }

  return {
    semesterId,
    removedCount,
    permanentSkipped: lockedIds,
  };
}

module.exports = {
  listTeachers,
  getTeacherById,
  getTeacherQrPngBuffer,
  getPublicTeacherProfile,
  recordTeacherCheckIn,
  createTeacher,
  updateTeacher,
  deleteTeacher,
  listSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
  listSchedule,
  listStudentTimetable,
  createSchedule,
  updateSchedule,
  listScheduleHistory,
  listTimetables,
  createTimetable,
  listGradeEntries,
  createScoreEntry,
  updateScoreEntry,
  bulkCreateScoreEntries,
  listGrades,
  upsertScore,
  getYearSummary,
  getBehaviorStats,
  dashboardStats,
  dashboardRecentStudents,
  metaClassNames,
  listGradeLocks,
  addGradeLocks,
  removeGradeLocks,
  finalizeMaturedGradeLocks,
};
