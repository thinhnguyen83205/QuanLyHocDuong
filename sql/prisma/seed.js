require('../../backend/load-env');
const { PrismaClient } = require('@prisma/client');
const { hashPassword } = require('../../backend/src/utils/password');
const { timesForPeriod, computeAverage } = require('../../backend/src/utils/schoolMappers');
const { generateUniqueStudentCode, generateUniqueTeacherCode } = require('../../backend/src/utils/codes');
const { writeTeacherQrPng } = require('../../backend/src/utils/teacherFiles');

const prisma = new PrismaClient();

async function main() {
  const upsertRole = (name) =>
    prisma.role.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  const upsertUser = (email, password, roleId, extra = {}) =>
    prisma.user.upsert({
      where: { email },
      update: { password, roleId, ...extra },
      create: { email, password, roleId, ...extra },
    });

  const adminHash = await hashPassword('admin123');
  /** Giáo viên demo đầu — khớp nút "Demo nhanh" trên trang đăng nhập (teacher123). Các GV khác vẫn đăng nhập bằng số CCCD. */
  const teacherDemoAccountHash = await hashPassword('teacher123');
  const studentHash = await hashPassword('student123');
  const demoStudentEmail = 'student@school.edu.vn';
  const legacyDemoStudentEmail = 'student.@school.edu.vn';
  const seedIntakeYear = 2026;
  const seedMajorCode = 'CNTT';

  const roleAdmin = await upsertRole('ADMIN');
  const roleTeacher = await upsertRole('TEACHER');
  const roleStudent = await upsertRole('STUDENT');
  const roleParent = await upsertRole('PARENT');
  const roleBgh = await upsertRole('BGH');
  const roleAccountant = await upsertRole('ACCOUNTANT');
  const roleStaff = await upsertRole('STAFF');

  await upsertUser('admin@school.edu.vn', adminHash, roleAdmin.id);

  const teacherDefs = [
    {
      email: 'teacher@school.edu.vn',
      name: 'Nguyễn Văn An',
      phone: '0901234567',
      subject: 'Toán',
      gender: 'MALE',
      dob: new Date('1985-05-15'),
      address: '123 Lê Lợi, Q1, TP.HCM',
      qualifications: 'Thạc sĩ Toán học',
      cccd: '001122334455',
    },
    {
      email: 'tranthibinh@school.edu.vn',
      name: 'Trần Thị Bình',
      phone: '0907654321',
      subject: 'Văn',
      gender: 'FEMALE',
      dob: new Date('1988-08-20'),
      address: '456 Nguyễn Huệ, Q1, TP.HCM',
      qualifications: 'Cử nhân Ngữ văn',
      cccd: '002233445566',
    },
    {
      email: 'levancuong@school.edu.vn',
      name: 'Lê Văn Cường',
      phone: '0909876543',
      subject: 'Tiếng Anh',
      gender: 'MALE',
      dob: new Date('1990-03-10'),
      address: '789 Hai Bà Trưng, Q3, TP.HCM',
      qualifications: 'Thạc sĩ Ngôn ngữ Anh',
      cccd: '003344556677',
    },
    {
      email: 'phamthidung@school.edu.vn',
      name: 'Phạm Thị Dung',
      phone: '0908765432',
      subject: 'Vật lý',
      gender: 'FEMALE',
      dob: new Date('1987-12-25'),
      address: '321 Trần Hưng Đạo, Q5, TP.HCM',
      qualifications: 'Tiến sĩ Vật lý',
      cccd: '004455667788',
    },
  ];

  const teachers = [];
  for (const t of teacherDefs) {
    const passHash =
      t.email === 'teacher@school.edu.vn' ? teacherDemoAccountHash : await hashPassword(t.cccd);
    const user = await upsertUser(t.email, passHash, roleTeacher.id, {
      mustChangePassword: true,
    });
    const existingRow = await prisma.teacher.findUnique({
      where: { userId: user.id },
      select: { teacherCode: true },
    });
    const teacherCode =
      existingRow?.teacherCode ||
      (await generateUniqueTeacherCode(prisma, { intakeYear: seedIntakeYear, majorCode: seedMajorCode }));
    const teacher = await prisma.teacher.upsert({
      where: { userId: user.id },
      update: {
        name: t.name,
        email: t.email,
        phone: t.phone,
        dateOfBirth: t.dob,
        gender: t.gender,
        address: t.address,
        qualifications: t.qualifications,
        intakeYear: seedIntakeYear,
        majorCode: seedMajorCode,
        cccd: t.cccd,
      },
      create: {
        teacherCode,
        userId: user.id,
        name: t.name,
        email: t.email,
        phone: t.phone,
        dateOfBirth: t.dob,
        gender: t.gender,
        address: t.address,
        qualifications: t.qualifications,
        intakeYear: seedIntakeYear,
        majorCode: seedMajorCode,
        cccd: t.cccd,
      },
    });
    let sub = await prisma.subject.findFirst({ where: { teacherId: teacher.id } });
    if (!sub) {
      sub = await prisma.subject.create({
        data: {
          name: t.subject,
          teacherId: teacher.id,
          code: t.subject.slice(0, 4).toUpperCase().replace(/\s/g, ''),
          description: `Môn ${t.subject}`,
          credits: 3,
          color: 'blue',
        },
      });
    } else {
      await prisma.subject.update({
        where: { id: sub.id },
        data: { name: t.subject },
      });
    }
    try {
      const rel = await writeTeacherQrPng(teacher.id, teacher.teacherCode);
      await prisma.teacher.update({ where: { id: teacher.id }, data: { qrCodePath: rel } });
    } catch (e) {
      console.error('seed teacher QR', e);
    }
    teachers.push(teacher);
  }

  const [t1, t2, t3, t4] = teachers;

  // Mỗi lớp có đúng 1 GVCN (teacherId) — khớp với giáo viên trong hệ thống
  const classDefs = [
    { name: '10A1', grade: 10, teacherId: t1.id, room: 'Phòng 101' },
    { name: '10A2', grade: 10, teacherId: t2.id, room: 'Phòng 102' },
    { name: '10B1', grade: 10, teacherId: t3.id, room: 'Phòng 103' },
    { name: '11B2', grade: 11, teacherId: t3.id, room: 'Phòng 202' },
    { name: '12A3', grade: 12, teacherId: t4.id, room: 'Phòng 301' },
  ];

  for (const c of classDefs) {
    const row = await prisma.class.findFirst({ where: { name: c.name } });
    if (row) {
      await prisma.class.update({
        where: { id: row.id },
        data: { grade: c.grade, teacherId: c.teacherId, room: c.room, capacity: 40 },
      });
    } else {
      await prisma.class.create({
        data: {
          name: c.name,
          grade: c.grade,
          teacherId: c.teacherId,
          room: c.room,
          capacity: 40,
        },
      });
    }
  }

  const class10A1 = await prisma.class.findFirst({ where: { name: '10A1' } });
  const subjToan = await prisma.subject.findFirst({ where: { name: 'Toán' } });

  if (class10A1 && subjToan && t1) {
    const { startTime, endTime } = timesForPeriod(1);
    const exists = await prisma.schedule.findFirst({
      where: {
        classId: class10A1.id,
        dayOfWeek: 'MONDAY',
        startTime,
      },
    });
    if (!exists) {
      await prisma.schedule.create({
        data: {
          classId: class10A1.id,
          subjectId: subjToan.id,
          teacherId: t1.id,
          dayOfWeek: 'MONDAY',
          period: 1,
          room: '101',
          startTime,
          endTime,
        },
      });
    }
  }

  /**
   * Học sinh: tên riêng, không trùng tên giáo viên; mỗi lớp có đủ HS minh họa.
   * GVCN từng lớp: 10A1→An, 10A2→Bình, 10B1 & 11B2→Cường, 12A3→Dung
   */
  const studentDefs = [
    // 10A1 (GVCN: Nguyễn Văn An)
    {
      email: demoStudentEmail,
      name: 'Nguyễn Minh Tuấn',
      className: '10A1',
      gender: 'MALE',
      dob: new Date('2010-05-15'),
      address: '123 Lê Lợi, Q1, TP.HCM',
      phone: '0901112233',
      parentName: 'Nguyễn Văn Hùng',
      parentPhone: '0912345678',
    },
    {
      email: 'tranthibinh@student.edu.vn',
      name: 'Trần Thị Mai',
      className: '10A1',
      gender: 'FEMALE',
      dob: new Date('2010-08-20'),
      address: '456 Nguyễn Huệ, Q1, TP.HCM',
      phone: '0902223344',
      parentName: 'Trần Văn Nam',
      parentPhone: '0923456789',
    },
    {
      email: 'lyconghau@student.edu.vn',
      name: 'Lý Công Hậu',
      className: '10A1',
      gender: 'MALE',
      dob: new Date('2010-11-02'),
      address: '12 Pasteur, Q1, TP.HCM',
      phone: '0903334455',
      parentName: 'Lý Thị Lan',
      parentPhone: '0933445566',
    },
    // 10A2 (GVCN: Trần Thị Bình)
    {
      email: 'vuthiba@student.edu.vn',
      name: 'Vũ Thị Hà',
      className: '10A2',
      gender: 'FEMALE',
      dob: new Date('2010-03-12'),
      address: '88 Lý Tự Trọng, Q1, TP.HCM',
      phone: '0904445566',
      parentName: 'Vũ Văn Thành',
      parentPhone: '0944556677',
    },
    {
      email: 'danglong@student.edu.vn',
      name: 'Đặng Hoàng Long',
      className: '10A2',
      gender: 'MALE',
      dob: new Date('2010-09-25'),
      address: '15 Nam Kỳ Khởi Nghĩa, Q1, TP.HCM',
      phone: '0905556677',
      parentName: 'Đặng Thị Yến',
      parentPhone: '0955667788',
    },
    // 10B1 (GVCN: Lê Văn Cường)
    {
      email: 'hoangvanem@student.edu.vn',
      name: 'Hoàng Gia Bảo',
      className: '10B1',
      gender: 'MALE',
      dob: new Date('2010-07-18'),
      address: '654 Võ Thị Sáu, Q3, TP.HCM',
      phone: '0906667788',
      parentName: 'Hoàng Minh Tuấn',
      parentPhone: '0966778899',
    },
    {
      email: 'buithilan@student.edu.vn',
      name: 'Bùi Thị Lan',
      className: '10B1',
      gender: 'FEMALE',
      dob: new Date('2010-01-30'),
      address: '200 Nguyễn Thị Minh Khai, Q3, TP.HCM',
      phone: '0907778899',
      parentName: 'Bùi Văn Sơn',
      parentPhone: '0977889900',
    },
    // 11B2 (GVCN: Lê Văn Cường)
    {
      email: 'levancuong@student.edu.vn',
      name: 'Lê Thảo Vy',
      className: '11B2',
      gender: 'FEMALE',
      dob: new Date('2009-03-10'),
      address: '789 Hai Bà Trưng, Q3, TP.HCM',
      phone: '0908889900',
      parentName: 'Lê Hoàng Phúc',
      parentPhone: '0988990011',
    },
    {
      email: 'ngovankiet@student.edu.vn',
      name: 'Ngô Văn Kiệt',
      className: '11B2',
      gender: 'MALE',
      dob: new Date('2009-06-08'),
      address: '45 Cách Mạng Tháng 8, Q10, TP.HCM',
      phone: '0909990011',
      parentName: 'Ngô Thị Hồng',
      parentPhone: '0999001122',
    },
    // 12A3 (GVCN: Phạm Thị Dung)
    {
      email: 'phamthidung@student.edu.vn',
      name: 'Phạm Đức Thịnh',
      className: '12A3',
      gender: 'MALE',
      dob: new Date('2008-12-25'),
      address: '321 Trần Hưng Đạo, Q5, TP.HCM',
      phone: '0910001122',
      parentName: 'Phạm Văn Lợi',
      parentPhone: '0910112233',
    },
    {
      email: 'duonghuong@student.edu.vn',
      name: 'Dương Thị Hương',
      className: '12A3',
      gender: 'FEMALE',
      dob: new Date('2008-04-14'),
      address: '90 An Dương Vương, Q5, TP.HCM',
      phone: '0911223344',
      parentName: 'Dương Minh Khang',
      parentPhone: '0922334455',
    },

    // 10A1 — bổ sung
    {
      email: 'buithanhha@student.edu.vn',
      name: 'Bùi Thanh Hà',
      className: '10A1',
      gender: 'FEMALE',
      dob: new Date('2010-02-11'),
      address: '12 Pasteur, Q1, TP.HCM',
      phone: '0903334455',
      parentName: 'Bùi Quang Minh',
      parentPhone: '0913344556',
    },
    {
      email: 'voquanganh@student.edu.vn',
      name: 'Võ Quang Anh',
      className: '10A1',
      gender: 'MALE',
      dob: new Date('2010-09-30'),
      address: '78 Hai Bà Trưng, Q1, TP.HCM',
      phone: '0903335566',
      parentName: 'Võ Văn Tùng',
      parentPhone: '0913355667',
    },

    // 10A2 — bổ sung
    {
      email: 'dothilinh@student.edu.vn',
      name: 'Đỗ Thị Linh',
      className: '10A2',
      gender: 'FEMALE',
      dob: new Date('2010-07-05'),
      address: '15 Trần Quốc Toản, Q3, TP.HCM',
      phone: '0904445566',
      parentName: 'Đỗ Quốc Hưng',
      parentPhone: '0914455667',
    },
    {
      email: 'phankienhuy@student.edu.vn',
      name: 'Phan Kiến Huy',
      className: '10A2',
      gender: 'MALE',
      dob: new Date('2010-11-22'),
      address: '60 Cao Thắng, Q3, TP.HCM',
      phone: '0904456677',
      parentName: 'Phan Trung Dũng',
      parentPhone: '0914556677',
    },
    {
      email: 'nguyenkhanhvy@student.edu.vn',
      name: 'Nguyễn Khánh Vy',
      className: '10A2',
      gender: 'FEMALE',
      dob: new Date('2010-04-18'),
      address: '210 Lý Chính Thắng, Q3, TP.HCM',
      phone: '0904467788',
      parentName: 'Nguyễn Hoàng Long',
      parentPhone: '0914667788',
    },

    // 10B1 — bổ sung
    {
      email: 'truonghaidang@student.edu.vn',
      name: 'Trương Hải Đăng',
      className: '10B1',
      gender: 'MALE',
      dob: new Date('2010-03-09'),
      address: '88 Nguyễn Trãi, Q5, TP.HCM',
      phone: '0905556677',
      parentName: 'Trương Bá Lộc',
      parentPhone: '0915566778',
    },
    {
      email: 'haithilam@student.edu.vn',
      name: 'Hà Thị Lam',
      className: '10B1',
      gender: 'FEMALE',
      dob: new Date('2010-12-01'),
      address: '47 Lương Nhữ Học, Q5, TP.HCM',
      phone: '0905667788',
      parentName: 'Hà Văn Thắng',
      parentPhone: '0915677889',
    },
    {
      email: 'lethanhtruc@student.edu.vn',
      name: 'Lê Thanh Trúc',
      className: '10B1',
      gender: 'FEMALE',
      dob: new Date('2010-06-27'),
      address: '199 Hậu Giang, Q6, TP.HCM',
      phone: '0905778899',
      parentName: 'Lê Đình Khoa',
      parentPhone: '0915788990',
    },

    // 11B2 — bổ sung
    {
      email: 'maingocphuong@student.edu.vn',
      name: 'Mai Ngọc Phương',
      className: '11B2',
      gender: 'FEMALE',
      dob: new Date('2009-01-19'),
      address: '320 Sư Vạn Hạnh, Q10, TP.HCM',
      phone: '0906667788',
      parentName: 'Mai Đăng Hậu',
      parentPhone: '0916678899',
    },
    {
      email: 'trangiabach@student.edu.vn',
      name: 'Trần Gia Bách',
      className: '11B2',
      gender: 'MALE',
      dob: new Date('2009-08-08'),
      address: '11 Tô Hiến Thành, Q10, TP.HCM',
      phone: '0906778899',
      parentName: 'Trần Quang Hùng',
      parentPhone: '0916789900',
    },
    {
      email: 'huynhmyduyen@student.edu.vn',
      name: 'Huỳnh Mỹ Duyên',
      className: '11B2',
      gender: 'FEMALE',
      dob: new Date('2009-10-14'),
      address: '55 Thành Thái, Q10, TP.HCM',
      phone: '0906889900',
      parentName: 'Huỳnh Thanh Phong',
      parentPhone: '0916899011',
    },

    // 12A3 — bổ sung
    {
      email: 'dangminhkhoa@student.edu.vn',
      name: 'Đặng Minh Khoa',
      className: '12A3',
      gender: 'MALE',
      dob: new Date('2008-03-22'),
      address: '17 Nguyễn Thị Minh Khai, Q1, TP.HCM',
      phone: '0907889900',
      parentName: 'Đặng Văn Tài',
      parentPhone: '0917890011',
    },
    {
      email: 'caothithanh@student.edu.vn',
      name: 'Cao Thị Thanh',
      className: '12A3',
      gender: 'FEMALE',
      dob: new Date('2008-09-02'),
      address: '230 Nguyễn Văn Cừ, Q5, TP.HCM',
      phone: '0907990011',
      parentName: 'Cao Hoàng Phúc',
      parentPhone: '0917900112',
    },
    {
      email: 'vuhoanglong@student.edu.vn',
      name: 'Vũ Hoàng Long',
      className: '12A3',
      gender: 'MALE',
      dob: new Date('2008-11-11'),
      address: '8 Trần Phú, Q5, TP.HCM',
      phone: '0908001122',
      parentName: 'Vũ Đăng Khôi',
      parentPhone: '0918001223',
    },
    {
      email: 'tothanhthao@student.edu.vn',
      name: 'Tô Thanh Thảo',
      className: '12A3',
      gender: 'FEMALE',
      dob: new Date('2008-07-19'),
      address: '64 Nguyễn Tri Phương, Q5, TP.HCM',
      phone: '0908112233',
      parentName: 'Tô Văn Hậu',
      parentPhone: '0918112334',
    },
  ];

  for (const s of studentDefs) {
    const cls = await prisma.class.findFirst({ where: { name: s.className } });
    const loginEmail = s.email === legacyDemoStudentEmail ? demoStudentEmail : s.email;
    const user = await upsertUser(loginEmail, studentHash, roleStudent.id);
    // Backward-compat: migrate old typo demo account (student.@school.edu.vn) to canonical account.
    if (loginEmail === demoStudentEmail) {
      await prisma.user.deleteMany({
        where: { email: legacyDemoStudentEmail },
      });
    }
    const existingStu = await prisma.student.findUnique({
      where: { userId: user.id },
      select: { studentCode: true },
    });
    const studentCode = existingStu
      ? existingStu.studentCode
      : await generateUniqueStudentCode(prisma, {
          intakeYear: seedIntakeYear,
          majorCode: seedMajorCode,
        });
    await prisma.student.upsert({
      where: { userId: user.id },
      update: {
        name: s.name,
        dob: s.dob,
        gender: s.gender,
        address: s.address,
        phone: s.phone,
        parentName: s.parentName,
        parentPhone: s.parentPhone,
        classId: cls?.id ?? null,
      },
      create: {
        studentCode,
        intakeYear: seedIntakeYear,
        majorCode: seedMajorCode,
        userId: user.id,
        name: s.name,
        dob: s.dob,
        gender: s.gender,
        address: s.address,
        phone: s.phone,
        parentName: s.parentName,
        parentPhone: s.parentPhone,
        classId: cls?.id ?? null,
      },
    });
  }

  const stu1 = await prisma.student.findFirst({
    where: { user: { email: demoStudentEmail } },
  });
  const stu2 = await prisma.student.findFirst({
    where: { user: { email: 'tranthibinh@student.edu.vn' } },
  });

  const parentHash = await hashPassword('parent123');
  const parentUser = await upsertUser('parent@school.edu.vn', parentHash, roleParent.id);
  const demoParent = await prisma.parent.upsert({
    where: { userId: parentUser.id },
    update: { fullName: 'Phụ huynh (demo)', phone: '0900000001' },
    create: {
      userId: parentUser.id,
      fullName: 'Phụ huynh (demo)',
      phone: '0900000001',
    },
  });
  if (stu1) {
    await prisma.parentStudent.upsert({
      where: { parentId_studentId: { parentId: demoParent.id, studentId: stu1.id } },
      update: { relation: 'Phụ huynh' },
      create: {
        parentId: demoParent.id,
        studentId: stu1.id,
        relation: 'Phụ huynh',
        isPrimary: true,
      },
    });
  }

  const officeHash = await hashPassword('office123');
  for (const [email, roleId] of [
    ['bgh@school.edu.vn', roleBgh.id],
    ['accountant@school.edu.vn', roleAccountant.id],
    ['staff@school.edu.vn', roleStaff.id],
  ]) {
    await upsertUser(email, officeHash, roleId);
  }
  const subjVan = await prisma.subject.findFirst({ where: { name: 'Văn' } });
  const subjAnh = await prisma.subject.findFirst({ where: { name: 'Tiếng Anh' } });

  if (stu1 && subjToan && subjVan && subjAnh) {
    const rows = [
      { s15: 8.5, mid: 9, fin: 9.5, sub: subjToan.id },
      { s15: 7, mid: 7.5, fin: 8, sub: subjVan.id },
      { s15: 9, mid: 9.5, fin: 9.5, sub: subjAnh.id },
    ];
    for (const r of rows) {
      const avg = computeAverage(r.s15, r.mid, r.fin);
      await prisma.score.upsert({
        where: { studentId_subjectId: { studentId: stu1.id, subjectId: r.sub } },
        update: { score15: r.s15, scoreMid: r.mid, scoreFinal: r.fin, average: avg },
        create: {
          studentId: stu1.id,
          subjectId: r.sub,
          score15: r.s15,
          scoreMid: r.mid,
          scoreFinal: r.fin,
          average: avg,
        },
      });
    }
  }

  if (stu2 && subjToan) {
    const avg = computeAverage(9, 9.5, 9.5);
    await prisma.score.upsert({
      where: { studentId_subjectId: { studentId: stu2.id, subjectId: subjToan.id } },
      update: { score15: 9, scoreMid: 9.5, scoreFinal: 9.5, average: avg },
      create: {
        studentId: stu2.id,
        subjectId: subjToan.id,
        score15: 9,
        scoreMid: 9.5,
        scoreFinal: 9.5,
        average: avg,
      },
    });
  }

  for (const name of ['Starter', 'Main', 'Dessert']) {
    await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  console.log('Seed OK');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
