/* eslint-disable no-console */
const prisma = require("../src/lib/prisma");

async function ensureSemester(year) {
  const existing = await prisma.semester.findFirst({
    where: { year, name: "HK1" },
    select: { id: true, status: true },
  });
  if (existing) {
    if (existing.status === "DRAFT") {
      await prisma.semester.update({ where: { id: existing.id }, data: { status: "ACTIVE" } });
    }
    return existing.id;
  }
  const created = await prisma.semester.create({
    data: { name: "HK1", year, status: "ACTIVE" },
    select: { id: true },
  });
  return created.id;
}

async function seedScoreEntries(academicYear, semesterId, students, subjects, baseYear) {
  const templates = [
    { ORAL: [8.5, 7.5], QUIZ_15M: [8.0], MIDTERM: [7.8], FINAL: [8.4] },
    { ORAL: [6.8, 7.1], QUIZ_15M: [7.0], MIDTERM: [7.2], FINAL: [7.0] },
    { ORAL: [9.1, 8.9], QUIZ_15M: [9.0], MIDTERM: [8.8], FINAL: [9.2] },
    { ORAL: [7.6, 7.2], QUIZ_15M: [7.4], MIDTERM: [7.3], FINAL: [7.5] },
    { ORAL: [8.2, 8.0], QUIZ_15M: [8.1], MIDTERM: [8.3], FINAL: [8.4] },
  ];

  for (let i = 0; i < students.length; i += 1) {
    const student = students[i];
    const tpl = templates[i % templates.length];
    for (let j = 0; j < subjects.length; j += 1) {
      const subject = subjects[j];
      for (const score of tpl.ORAL) {
        await prisma.scoreEntry.create({
          data: {
            studentId: student.id,
            subjectId: subject.id,
            semesterId,
            academicYear,
            scoreType: "ORAL",
            category: "REGULAR",
            scoreValue: score,
            evaluatedAt: new Date(baseYear, 8, 10 + j),
            note: "Demo data",
          },
        });
      }
      for (const score of tpl.QUIZ_15M) {
        await prisma.scoreEntry.create({
          data: {
            studentId: student.id,
            subjectId: subject.id,
            semesterId,
            academicYear,
            scoreType: "QUIZ_15M",
            category: "REGULAR",
            scoreValue: score,
            evaluatedAt: new Date(baseYear, 9, 2 + j),
            note: "Demo data",
          },
        });
      }
      for (const score of tpl.MIDTERM) {
        await prisma.scoreEntry.create({
          data: {
            studentId: student.id,
            subjectId: subject.id,
            semesterId,
            academicYear,
            scoreType: "MIDTERM",
            category: "PERIODIC",
            scoreValue: score,
            evaluatedAt: new Date(baseYear, 10, 5 + j),
            note: "Demo data",
          },
        });
      }
      for (const score of tpl.FINAL) {
        await prisma.scoreEntry.create({
          data: {
            studentId: student.id,
            subjectId: subject.id,
            semesterId,
            academicYear,
            scoreType: "FINAL",
            category: "PERIODIC",
            scoreValue: score,
            evaluatedAt: new Date(baseYear, 11, 12 + j),
            note: "Demo data",
          },
        });
      }
    }

    await prisma.scoreEntry.create({
      data: {
        studentId: student.id,
        subjectId: null,
        semesterId,
        academicYear,
        scoreType: "ATTITUDE",
        category: "BEHAVIORAL",
        scoreValue: 8.0,
        evaluatedAt: new Date(baseYear, 11, 20),
        note: "Behavior demo",
      },
    });
    await prisma.scoreEntry.create({
      data: {
        studentId: student.id,
        subjectId: null,
        semesterId,
        academicYear,
        scoreType: "TEAMWORK",
        category: "BEHAVIORAL",
        scoreValue: 8.2,
        evaluatedAt: new Date(baseYear, 11, 20),
        note: "Behavior demo",
      },
    });
  }
}

async function seedAchievements(students, actorId, baseYear) {
  const levels = ["SCHOOL", "DISTRICT", "PROVINCE", "NATIONAL"];
  for (let i = 0; i < students.length; i += 1) {
    const student = students[i];
    for (let k = 0; k < levels.length; k += 1) {
      await prisma.achievement.create({
        data: {
          student: { connect: { id: student.id } },
          createdBy: { connect: { id: actorId } },
          title: `Cuoc thi hoc sinh gioi cap ${levels[k].toLowerCase()}`,
          type: "COMPETITION",
          level: levels[k],
          reward: k === 0 ? "Giai Nhat" : k === 1 ? "Giai Nhi" : k === 2 ? "Giai Ba" : "Khuyen khich",
          year: baseYear + (k % 2),
          description: "Demo achievement for merged report",
          organization:
            k === 0 ? "Nha truong" : k === 1 ? "Phong GD-DT" : k === 2 ? "So GD-DT" : "Bo GD-DT",
          issuedDate: new Date(baseYear + (k % 2), 3 + k, 15),
        },
      });
    }
  }
}

async function main() {
  const now = new Date();
  const baseYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const academicYear = `${baseYear}-${baseYear + 1}`;

  const students = await prisma.student.findMany({
    where: { classId: { not: null } },
    select: { id: true, studentCode: true, name: true },
    take: 5,
    orderBy: { id: "asc" },
  });
  const subjects = await prisma.subject.findMany({
    select: { id: true, name: true },
    take: 4,
    orderBy: { id: "asc" },
  });
  const actor = await prisma.user.findFirst({
    where: { role: { name: { in: ["ADMIN", "TEACHER"] } } },
    select: { id: true, email: true },
    orderBy: { id: "asc" },
  });

  if (!students.length || !subjects.length || !actor) {
    console.log("SEED_SKIPPED", {
      hasStudents: students.length > 0,
      hasSubjects: subjects.length > 0,
      hasActor: Boolean(actor),
    });
    return;
  }

  const semesterId = await ensureSemester(baseYear);
  await seedScoreEntries(academicYear, semesterId, students, subjects, baseYear);
  await seedAchievements(students, actor.id, baseYear);

  console.log("SEEDED_DEMO_REPORT_DATA", {
    academicYear,
    semesterId,
    students: students.map((s) => `${s.id}-${s.studentCode}`),
    subjectCount: subjects.length,
    actor: actor.email,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma["$disconnect"]();
  });
