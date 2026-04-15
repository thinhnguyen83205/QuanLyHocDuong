/**
 * CCCD/CMND là duy nhất giữa học sinh và giáo viên.
 * @param {import('@prisma/client').PrismaClient | import('@prisma/client').Prisma.TransactionClient} db
 * @param {string} cccd chỉ chữ số
 * @param {{ excludeTeacherId?: number }} [opts]
 */
async function assertCccdGloballyAvailable(db, cccd, opts = {}) {
  const excludeTeacherId = opts.excludeTeacherId;
  const stu = await db.student.findUnique({ where: { cccd }, select: { id: true } });
  if (stu) {
    throw Object.assign(new Error('Số CCCD đã được dùng cho học sinh'), { status: 400 });
  }
  const tea = await db.teacher.findFirst({
    where: {
      cccd,
      ...(excludeTeacherId != null ? { id: { not: excludeTeacherId } } : {}),
    },
    select: { id: true },
  });
  if (tea) {
    throw Object.assign(new Error('Số CCCD đã được dùng cho giáo viên khác'), { status: 400 });
  }
}

module.exports = { assertCccdGloballyAvailable };
