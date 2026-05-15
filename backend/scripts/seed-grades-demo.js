/**
 * Tạo dữ liệu mẫu cho Quản lý điểm số:
 *   - Học kỳ HK1 + HK2 cho 2 năm gần nhất (auto detect từ năm hiện tại).
 *   - Điểm chi tiết (oral, 15p, bài tập, giữa kỳ, thi cuối kỳ, hành vi)
 *     cho mọi HS × mọi môn × mỗi học kỳ.
 *   - Tổng kết học kỳ + tổng kết năm (snapshot) qua semesterService.finalize.
 *   - Vài thành tích cá nhân (cấp trường/huyện/tỉnh/quốc gia).
 *
 * Idempotent: chạy lại sẽ xoá dữ liệu cũ (trong các học kỳ này) rồi gen lại.
 */
const prisma = require('../src/lib/prisma');
const semesterService = require('../src/services/semesterService');

const SEM_NAMES = ['HK1', 'HK2'];

const SCORE_DEFS = [
  { type: 'ORAL', category: 'REGULAR', count: 2, monthOffset: 0 },
  { type: 'QUIZ_15M', category: 'REGULAR', count: 1, monthOffset: 1 },
  { type: 'ASSIGNMENT', category: 'REGULAR', count: 1, monthOffset: 1 },
  { type: 'MIDTERM', category: 'PERIODIC', count: 1, monthOffset: 2 },
  { type: 'FINAL_EXAM', category: 'FINAL_EXAM', count: 1, monthOffset: 3 },
];

const BEHAVIOR_TYPES = ['ATTITUDE', 'TEAMWORK', 'PROBLEM_SOLVING'];

const ACHIEVEMENT_TPL = [
  { title: 'Học sinh giỏi cấp trường', level: 'SCHOOL', reward: 'Giải Nhất', org: 'Nhà trường' },
  { title: 'Olympic Toán cấp Huyện', level: 'DISTRICT', reward: 'Giải Nhì', org: 'Phòng GD-ĐT' },
  { title: 'Hội khỏe Phù Đổng cấp Tỉnh', level: 'PROVINCE', reward: 'Huy chương Vàng', org: 'Sở GD-ĐT' },
  { title: 'HSG quốc gia môn Tin học', level: 'NATIONAL', reward: 'Giải Khuyến khích', org: 'Bộ GD-ĐT' },
];

/** RNG tuyến tính đơn giản — deterministic theo seed. */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pickScore(rng, base) {
  const v = base + (rng() - 0.5) * 1.6;
  return Math.max(0, Math.min(10, Math.round(v * 10) / 10));
}

async function ensureSemesterReady(name, year) {
  let sem = await prisma.semester.findFirst({ where: { name, year } });
  if (!sem) {
    sem = await prisma.semester.create({
      data: { name, year, status: 'DRAFT' },
    });
  }
  if (sem.status === 'FINALIZED' || sem.status === 'LOCKED') {
    await prisma.studentSemesterResult.deleteMany({ where: { semesterId: sem.id } });
    await prisma.studentYearResult.deleteMany({ where: { year } });
    await prisma.semester.update({
      where: { id: sem.id },
      data: { status: 'ACTIVE' },
    });
  } else if (sem.status === 'DRAFT') {
    await prisma.semester.update({
      where: { id: sem.id },
      data: { status: 'ACTIVE' },
    });
  }
  await prisma.scoreEntry.deleteMany({ where: { semesterId: sem.id } });
  return sem.id;
}

async function generateEntries({ semesterId, semesterName, year, students, subjects, academicYear }) {
  const rows = [];
  const semOffset = semesterName === 'HK1' ? 0 : 1;
  for (const stu of students) {
    const rng = makeRng(stu.id * 31 + year * 7 + semOffset);
    const studentLevel = 6.5 + ((stu.id * 13) % 30) / 10;

    for (const subj of subjects) {
      const subjectBias = ((subj.id * 7) % 11) / 20 - 0.25;
      const baseForSubject = Math.max(4, Math.min(10, studentLevel + subjectBias));

      for (const def of SCORE_DEFS) {
        for (let k = 0; k < def.count; k += 1) {
          rows.push({
            studentId: stu.id,
            subjectId: subj.id,
            semesterId,
            academicYear,
            scoreType: def.type,
            category: def.category,
            scoreValue: pickScore(rng, baseForSubject),
            evaluatedAt: new Date(year + (semesterName === 'HK2' ? 1 : 0), (semesterName === 'HK1' ? 8 : 1) + def.monthOffset, 5 + k * 4),
            note: null,
          });
        }
      }
    }

    for (const bt of BEHAVIOR_TYPES) {
      rows.push({
        studentId: stu.id,
        subjectId: null,
        semesterId,
        academicYear,
        scoreType: bt,
        category: 'BEHAVIORAL',
        scoreValue: pickScore(rng, 8.0),
        evaluatedAt: new Date(year + (semesterName === 'HK2' ? 1 : 0), semesterName === 'HK1' ? 11 : 4, 25),
        note: null,
      });
    }
  }
  if (rows.length) {
    await prisma.scoreEntry.createMany({ data: rows });
  }
  return rows.length;
}

async function lockAndFinalize(semesterId) {
  await prisma.semester.update({ where: { id: semesterId }, data: { status: 'LOCKED' } });
  await semesterService.finalizeSemester(semesterId);
}

async function seedAchievements({ students, actorId, years }) {
  let idx = 0;
  for (const stu of students) {
    const tpl = ACHIEVEMENT_TPL[idx % ACHIEVEMENT_TPL.length];
    const year = years[idx % years.length];
    const dup = await prisma.achievement.findFirst({
      where: { studentId: stu.id, title: tpl.title, year, deletedAt: null },
    });
    if (!dup) {
      await prisma.achievement.create({
        data: {
          studentId: stu.id,
          createdById: actorId,
          title: tpl.title,
          type: 'COMPETITION',
          level: tpl.level,
          reward: tpl.reward,
          year,
          description: 'Thành tích minh hoạ — sinh tự động.',
          organization: tpl.org,
          issuedDate: new Date(year + 1, 3, 15),
        },
      });
    }
    idx += 1;
  }
}

async function main() {
  const now = new Date();
  const baseYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const years = [baseYear - 1, baseYear];

  const students = await prisma.student.findMany({
    where: { classId: { not: null } },
    select: { id: true, name: true, classId: true },
    orderBy: { id: 'asc' },
  });
  const subjects = await prisma.subject.findMany({
    select: { id: true, name: true },
    orderBy: { id: 'asc' },
  });
  const adminUser = await prisma.user.findFirst({
    where: { role: { name: 'ADMIN' } },
    select: { id: true },
  });

  if (!students.length || !subjects.length || !adminUser) {
    console.log('SEED_GRADES_SKIPPED', {
      students: students.length,
      subjects: subjects.length,
      hasAdmin: Boolean(adminUser),
    });
    return;
  }

  /** HK2 của năm hiện tại (baseYear) sẽ giữ trạng thái ACTIVE để admin/giáo viên có thể tiếp tục nhập điểm. */
  const currentYear = baseYear;
  let totalEntries = 0;
  for (const year of years) {
    const academicYear = `${year}-${year + 1}`;
    for (const semName of SEM_NAMES) {
      const isCurrentActive = year === currentYear && semName === 'HK2';
      const semesterId = await ensureSemesterReady(semName, year);
      const count = await generateEntries({
        semesterId,
        semesterName: semName,
        year,
        students,
        subjects,
        academicYear,
      });
      if (isCurrentActive) {
        // giữ ACTIVE — chỉ tạo entries mẫu để minh hoạ "đang nhập điểm"
        console.log(`  ✓ ${semName} ${academicYear}: ${count} điểm, giữ ACTIVE (đang nhập)`);
      } else {
        await lockAndFinalize(semesterId);
        console.log(`  ✓ ${semName} ${academicYear}: ${count} điểm, đã FINALIZED`);
      }
      totalEntries += count;
    }
  }

  await seedAchievements({
    students: students.slice(0, Math.min(12, students.length)),
    actorId: adminUser.id,
    years,
  });

  console.log('SEEDED_GRADES_DEMO', {
    years,
    students: students.length,
    subjects: subjects.length,
    totalEntries,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
