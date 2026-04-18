const prisma = require('../lib/prisma');
const { AppError } = require('../errors/AppError');

function toDateOnlyISO(d) {
  return d.toISOString().slice(0, 10);
}

function buildPeriodRange(periodType, periodValue) {
  if (periodType === 'calendar_year') {
    const year = Number(periodValue);
    return {
      periodLabel: String(year),
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
      year,
    };
  }
  if (periodType === 'academic_year') {
    const [startRaw, endRaw] = String(periodValue).split('-');
    const start = Number(startRaw);
    const end = Number(endRaw);
    if (!Number.isInteger(start) || !Number.isInteger(end) || end !== start + 1) {
      throw new AppError('periodValue năm học không hợp lệ', 400);
    }
    // Chuẩn VN thường: năm học từ 01/09 -> 31/08 năm sau
    return {
      periodLabel: `${start}-${end}`,
      startDate: `${start}-09-01`,
      endDate: `${end}-08-31`,
      startYear: start,
      endYear: end,
    };
  }
  throw new AppError('periodType không hợp lệ', 400);
}

async function getOverview({ periodType, periodValue }) {
  const range = buildPeriodRange(periodType, periodValue);
  const [totalStudents, totalTeachers, totalClasses] = await Promise.all([
    prisma.student.count(),
    prisma.teacher.count(),
    prisma.class.count(),
  ]);

  const attendanceCount = await prisma.attendance.count({
    where: {
      date: {
        gte: new Date(range.startDate),
        lte: new Date(range.endDate),
      },
    },
  });

  if (periodType === 'academic_year') {
    const [studentRows, teacherRows, classRows, timetableSlotCount, semesterCount, achievementsCount] = await Promise.all([
      prisma.studentRecord.findMany({
        where: { academicYear: range.periodLabel },
        distinct: ['studentId'],
        select: { studentId: true },
      }),
      prisma.timetable.findMany({
        where: { academicYear: range.periodLabel },
        distinct: ['teacherId'],
        select: { teacherId: true },
      }),
      prisma.timetable.findMany({
        where: { academicYear: range.periodLabel },
        distinct: ['classId'],
        select: { classId: true },
      }),
      prisma.timetable.count({
        where: { academicYear: range.periodLabel },
      }),
      prisma.semester.count({
        where: { year: { in: [range.startYear, range.endYear] } },
      }),
      prisma.achievement.count({
        where: { year: { in: [range.startYear, range.endYear] }, deletedAt: null },
      }),
    ]);

    return {
      periodType,
      periodValue: range.periodLabel,
      range: { startDate: range.startDate, endDate: range.endDate },
      totals: { students: totalStudents, teachers: totalTeachers, classes: totalClasses },
      periodStats: {
        studentCount: studentRows.length,
        teacherCount: teacherRows.length,
        classCount: classRows.length,
        timetableSlotCount,
        attendanceCount,
        semesterCount,
        achievementsCount,
      },
      generatedAt: toDateOnlyISO(new Date()),
    };
  }

  const [studentCount, teacherCount, semesterCount, finalizedSemesterCount, yearResultCount, achievementsCount] = await Promise.all([
    prisma.student.count({ where: { intakeYear: range.year } }),
    prisma.teacher.count({ where: { intakeYear: range.year } }),
    prisma.semester.count({ where: { year: range.year } }),
    prisma.semester.count({ where: { year: range.year, status: 'FINALIZED' } }),
    prisma.studentYearResult.count({ where: { year: range.year } }),
    prisma.achievement.count({ where: { year: range.year, deletedAt: null } }),
  ]);

  return {
    periodType,
    periodValue: range.periodLabel,
    range: { startDate: range.startDate, endDate: range.endDate },
    totals: { students: totalStudents, teachers: totalTeachers, classes: totalClasses },
    periodStats: {
      studentCount,
      teacherCount,
      attendanceCount,
      semesterCount,
      finalizedSemesterCount,
      yearResultCount,
      achievementsCount,
    },
    generatedAt: toDateOnlyISO(new Date()),
  };
}

module.exports = { getOverview };
