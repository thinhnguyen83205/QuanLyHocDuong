/**
 * Email trường: lastname + initials + studentCode + @student.edu.vn
 * - Họ: từ đầu tiên (chuẩn hóa không dấu, chữ thường)
 * - Initials: chữ cái đầu (đã chuẩn hóa) của từng từ đệm + tên
 */

function slugifyLetter(ch) {
  const s = String(ch || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/Đ/g, 'd');
  const m = /[a-z]/i.exec(s);
  return m ? m[0].toLowerCase() : '';
}

function slugifyWord(word) {
  return String(word || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

/**
 * @param {string} fullName họ và tên đầy đủ
 */
function nameToLastnameAndInitials(fullName) {
  const parts = String(fullName)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return { last: '', initials: '' };
  }
  const last = slugifyWord(parts[0]);
  const rest = parts.slice(1);
  const initials = rest.map((w) => slugifyLetter(w.charAt(0))).join('');
  return { last, initials };
}

/**
 * @param {string} fullName
 * @param {string} studentCode ví dụ HS26CNTT0001
 */
function buildStudentSchoolEmailLocalPart(fullName, studentCode) {
  const { last, initials } = nameToLastnameAndInitials(fullName);
  const code = String(studentCode || '').trim().toLowerCase();
  if (!last || !code) {
    throw new Error('Không tạo được email — thiếu họ hoặc mã học sinh');
  }
  return `${last}${initials}${code}`;
}

const DOMAIN = 'student.edu.vn';

/**
 * @param {import('@prisma/client').PrismaClient | import('@prisma/client').Prisma.TransactionClient} db
 */
async function allocateUniqueSchoolEmail(db, fullName, studentCode) {
  let local = buildStudentSchoolEmailLocalPart(fullName, studentCode);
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
  throw new Error('Không cấp phát được email duy nhất');
}

module.exports = {
  DOMAIN,
  nameToLastnameAndInitials,
  buildStudentSchoolEmailLocalPart,
  allocateUniqueSchoolEmail,
};
