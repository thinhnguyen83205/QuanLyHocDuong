const { nameToLastnameAndInitials } = require('./studentEmail');

/** Ví dụ: nguyenva.gv26cntt0001.teacher@school.edu.vn */
const DOMAIN = 'school.edu.vn';

/**
 * @param {string} fullName
 * @param {string} teacherCode ví dụ GV26CNTT0001
 */
function buildTeacherSchoolEmailLocalPart(fullName, teacherCode) {
  const { last, initials } = nameToLastnameAndInitials(fullName);
  const code = String(teacherCode || '').trim().toLowerCase();
  if (!last || !code) {
    throw new Error('Không tạo được email — thiếu họ hoặc mã giáo viên');
  }
  return `${last}${initials}.${code}.teacher`;
}

/**
 * @param {import('@prisma/client').PrismaClient | import('@prisma/client').Prisma.TransactionClient} db
 * @param {string} fullName
 * @param {string} teacherCode
 */
async function allocateUniqueTeacherSchoolEmail(db, fullName, teacherCode) {
  let local = buildTeacherSchoolEmailLocalPart(fullName, teacherCode);
  if (local.length > 64) {
    local = local.slice(0, 64);
  }
  let candidate = `${local}@${DOMAIN}`;
  let n = 0;
  while (n < 50) {
    const exists = await db.user.findUnique({ where: { email: candidate }, select: { id: true } });
    if (!exists) return candidate;
    n += 1;
    const suffix = String(n);
    const maxLocal = 64 - suffix.length - 1;
    candidate = `${local.slice(0, Math.max(1, maxLocal))}${suffix}@${DOMAIN}`;
  }
  throw new Error('Không cấp phát được email giáo viên duy nhất');
}

module.exports = {
  DOMAIN,
  buildTeacherSchoolEmailLocalPart,
  allocateUniqueTeacherSchoolEmail,
};
