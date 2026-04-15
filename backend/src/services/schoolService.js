const prisma = require('../lib/prisma');
const { hashPassword } = require('../utils/password');
const { generateUniqueTeacherCode, parseIntakeYear, parseMajorCode } = require('../utils/codes');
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
  computeAverage,
} = require('../utils/schoolMappers');
const {
  publicUrlForStoredPath,
  persistTeacherUploads,
  removeTeacherUploadDir,
  writeTeacherQrPng,
  getTeacherQrPngBuffer: buildTeacherQrPngBuffer,
} = require('../utils/teacherFiles');
const { getPublicTeacherCardUrl } = require('../utils/teacherQr');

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
        console.error('ensureTeacherQr', e);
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
      console.error('ensureTeacherQr getTeacherById', e);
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
  if (!role) throw Object.assign(new Error('Role TEACHER missing — run seed'), { status: 500 });

  let cccd;
  try {
    cccd = parseAndValidateCccd(body.cccd);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'CCCD không hợp lệ';
    throw Object.assign(new Error(msg), { status: 400 });
  }

  let intakeYear;
  let majorCode;
  try {
    intakeYear = parseIntakeYear(body.intakeYear);
    majorCode = parseMajorCode(body.majorCode);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Năm tuyển dụng / mã ngành không hợp lệ';
    throw Object.assign(new Error(msg), { status: 400 });
  }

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
    console.error('writeTeacherQrPng', e);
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
      console.error('writeTeacherQr on update', e);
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
    console.error('removeTeacherUploadDir', e);
  }
  await prisma.user.delete({ where: { id: t.userId } });
  return true;
}

async function listSubjects() {
  const rows = await prisma.subject.findMany({
    include: { teacher: true },
    orderBy: { id: 'asc' },
  });
  return rows.map(formatSubject);
}

async function createSubject(body) {
  const teacher = await prisma.teacher.findFirst();
  if (!teacher) throw Object.assign(new Error('Chưa có giáo viên — seed dữ liệu'), { status: 400 });

  const tId = body.teacherId
    ? Number(body.teacherId)
    : (await prisma.teacher.findFirst({ where: { name: body.teacherName } }))?.id || teacher.id;

  const s = await prisma.subject.create({
    data: {
      name: String(body.name || '').trim(),
      code: body.code || '',
      description: body.description || '',
      credits: body.credits != null ? Number(body.credits) : 2,
      color: body.color || 'blue',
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

  const s = await prisma.subject.update({
    where: { id: sid },
    data: {
      ...(body.name != null && { name: String(body.name).trim() }),
      ...(body.code !== undefined && { code: body.code || '' }),
      ...(body.description !== undefined && { description: body.description || '' }),
      ...(body.credits != null && { credits: Number(body.credits) }),
      ...(body.color !== undefined && { color: body.color || 'blue' }),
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
  const where = {};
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
  }));
}

function formatTimeHHMM(value) {
  const d = new Date(value);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

async function listStudentTimetable(userId) {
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

  const rows = await prisma.schedule.findMany({
    where: { classId: student.classId },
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

async function createSchedule(body) {
  const cls = await prisma.class.findFirst({ where: { name: body.className } });
  const subject = await prisma.subject.findFirst({ where: { name: body.subjectName } });
  const teacher = await prisma.teacher.findFirst({ where: { name: body.teacherName } });
  if (!cls || !subject || !teacher) {
    throw Object.assign(new Error('className / subjectName / teacherName không hợp lệ'), { status: 400 });
  }
  const dayEnum = NUM_TO_DAY_ENUM[Number(body.dayOfWeek)];
  if (!dayEnum) throw Object.assign(new Error('dayOfWeek 1–7'), { status: 400 });
  const period = Number(body.period) || 1;
  const { startTime, endTime } = timesForPeriod(period);

  const row = await prisma.schedule.create({
    data: {
      classId: cls.id,
      subjectId: subject.id,
      teacherId: teacher.id,
      dayOfWeek: dayEnum,
      period,
      room: body.room || null,
      startTime,
      endTime,
    },
    include: { class: true, subject: true, teacher: true },
  });
  return {
    id: row.id,
    class: row.class.name,
    subject: row.subject.name,
    teacher: row.teacher.name,
    dayOfWeek: DAY_ENUM_TO_NUM[row.dayOfWeek],
    period: row.period,
    room: row.room || row.class.room || '',
  };
}

async function listGrades() {
  const rows = await prisma.score.findMany({
    include: {
      student: { include: { class: true } },
      subject: true,
    },
    orderBy: [{ studentId: 'asc' }, { subjectId: 'asc' }],
  });
  return rows.map((r) => ({
    studentId: r.studentId,
    subjectId: r.subjectId,
    studentName: r.student.name,
    className: r.student.class?.name || '—',
    subject: r.subject.name,
    score15min: r.score15,
    scoreMid: r.scoreMid,
    scoreFinal: r.scoreFinal,
    average: r.average,
  }));
}

async function upsertScore(body) {
  const avg = computeAverage(body.score15min, body.scoreMid, body.scoreFinal);
  const student = await prisma.student.findUnique({ where: { id: Number(body.studentId) } });
  const subject = await prisma.subject.findUnique({ where: { id: Number(body.subjectId) } });
  if (!student || !subject) throw Object.assign(new Error('studentId/subjectId không hợp lệ'), { status: 400 });

  return prisma.score.upsert({
    where: {
      studentId_subjectId: { studentId: student.id, subjectId: subject.id },
    },
    create: {
      studentId: student.id,
      subjectId: subject.id,
      score15: body.score15min ?? null,
      scoreMid: body.scoreMid ?? null,
      scoreFinal: body.scoreFinal ?? null,
      average: avg,
    },
    update: {
      score15: body.score15min ?? null,
      scoreMid: body.scoreMid ?? null,
      scoreFinal: body.scoreFinal ?? null,
      average: avg,
    },
  });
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

async function metaClassNames() {
  const rows = await prisma.class.findMany({ select: { name: true }, orderBy: { name: 'asc' } });
  return rows.map((r) => r.name);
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
  listGrades,
  upsertScore,
  dashboardStats,
  metaClassNames,
};
