const schoolService = require('../services/schoolService');

function sendErr(res, err, fallback = 500) {
  const status = err.status || fallback;
  res.status(status).json({ error: err.message || 'Lỗi server' });
}

// --- Teachers ---
async function getTeachers(req, res) {
  try {
    res.json(await schoolService.listTeachers());
  } catch (e) {
    sendErr(res, e);
  }
}

async function postTeacherCheckIn(req, res) {
  try {
    const row = await schoolService.recordTeacherCheckIn(req.body || {}, req.user.id);
    res.status(201).json(row);
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function getTeacherQrPng(req, res) {
  try {
    const buf = await schoolService.getTeacherQrPngBuffer(req.params.id);
    if (!buf) return res.status(404).json({ error: 'Không tìm thấy giáo viên' });
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'private, max-age=120');
    res.send(buf);
  } catch (e) {
    sendErr(res, e);
  }
}

async function getTeacher(req, res) {
  try {
    const row = await schoolService.getTeacherById(req.params.id);
    if (!row) return res.status(404).json({ error: 'Không tìm thấy' });
    res.json(row);
  } catch (e) {
    sendErr(res, e);
  }
}

async function postTeacher(req, res) {
  try {
    const f = req.files || {};
    const files = {
      bachelorDegree: f.bachelorDegree?.[0],
      masterDegree: f.masterDegree?.[0],
      phdDegree: f.phdDegree?.[0],
      idCardFront: f.idCardFront?.[0],
      idCardBack: f.idCardBack?.[0],
      avatar: f.avatar?.[0],
    };
    const row = await schoolService.createTeacher(req.body, files);
    res.status(201).json(row);
  } catch (e) {
    if (e.code === 'P2002') {
      const target = e.meta?.target;
      if (Array.isArray(target) && target.includes('cccd')) {
        return res.status(400).json({ error: 'Số CCCD đã tồn tại' });
      }
      return res.status(400).json({ error: 'Dữ liệu trùng (email hoặc mã)' });
    }
    sendErr(res, e, 400);
  }
}

async function patchTeacher(req, res) {
  try {
    const f = req.files || {};
    const files = {
      bachelorDegree: f.bachelorDegree?.[0],
      masterDegree: f.masterDegree?.[0],
      phdDegree: f.phdDegree?.[0],
      idCardFront: f.idCardFront?.[0],
      idCardBack: f.idCardBack?.[0],
      avatar: f.avatar?.[0],
    };
    const row = await schoolService.updateTeacher(req.params.id, req.body, files);
    if (!row) return res.status(404).json({ error: 'Không tìm thấy' });
    res.json(row);
  } catch (e) {
    if (e.code === 'P2002') {
      const target = e.meta?.target;
      if (Array.isArray(target) && target.includes('cccd')) {
        return res.status(400).json({ error: 'Số CCCD đã tồn tại' });
      }
      return res.status(400).json({ error: 'Email hoặc dữ liệu trùng' });
    }
    sendErr(res, e, 400);
  }
}

async function removeTeacher(req, res) {
  try {
    const ok = await schoolService.deleteTeacher(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Không tìm thấy' });
    res.status(204).send();
  } catch (e) {
    sendErr(res, e);
  }
}

// --- Subjects ---
async function getSubjects(req, res) {
  try {
    res.json(await schoolService.listSubjects());
  } catch (e) {
    sendErr(res, e);
  }
}

async function postSubject(req, res) {
  try {
    const row = await schoolService.createSubject(req.body);
    res.status(201).json(row);
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function patchSubject(req, res) {
  try {
    const row = await schoolService.updateSubject(req.params.id, req.body);
    if (!row) return res.status(404).json({ error: 'Không tìm thấy' });
    res.json(row);
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function removeSubject(req, res) {
  try {
    const ok = await schoolService.deleteSubject(req.params.id);
    if (!ok) return res.status(404).json({ error: 'Không tìm thấy hoặc còn ràng buộc' });
    res.status(204).send();
  } catch (e) {
    sendErr(res, e);
  }
}

// --- Schedule ---
async function getSchedule(req, res) {
  try {
    res.json(
      await schoolService.listSchedule({
        className: req.query.className,
        teacherName: req.query.teacherName,
      }),
    );
  } catch (e) {
    sendErr(res, e);
  }
}

async function postSchedule(req, res) {
  try {
    const row = await schoolService.createSchedule(req.body);
    res.status(201).json(row);
  } catch (e) {
    if (e.code === 'P2002') return res.status(400).json({ error: 'Tiết đã tồn tại (trùng lớp/thứ/giờ)' });
    sendErr(res, e, 400);
  }
}

// --- Grades ---
async function getGrades(req, res) {
  try {
    res.json(
      await schoolService.listGrades({
        academicYear: req.query.academicYear,
        studentId: req.query.studentId,
        subjectId: req.query.subjectId,
      }),
    );
  } catch (e) {
    sendErr(res, e);
  }
}

async function putGrade(req, res) {
  try {
    const row = await schoolService.upsertScore(req.body, req.user?.id);
    res.json(row);
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function getGradeEntries(req, res) {
  try {
    res.json(
      await schoolService.listGradeEntries({
        semesterId: req.query.semesterId,
        academicYear: req.query.academicYear,
        studentId: req.query.studentId,
        subjectId: req.query.subjectId,
        scoreType: req.query.scoreType,
      }),
    );
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function postGradeEntry(req, res) {
  try {
    const row = await schoolService.createScoreEntry(req.body || {}, req.user?.id);
    res.status(201).json(row);
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function postGrade(req, res) {
  try {
    const row = await schoolService.createScoreEntry(req.body || {}, req.user?.id);
    res.status(201).json(row);
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function putGradeById(req, res) {
  try {
    const row = await schoolService.updateScoreEntry(req.params.id, req.body || {}, req.user?.id, req.user?.role);
    res.json(row);
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function postGradeEntriesBulk(req, res) {
  try {
    const result = await schoolService.bulkCreateScoreEntries(req.body || {}, req.user?.id);
    res.status(201).json(result);
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function getGradeYearSummary(req, res) {
  try {
    res.json(await schoolService.getYearSummary({ academicYear: req.query.academicYear }));
  } catch (e) {
    sendErr(res, e, 400);
  }
}

async function getGradeBehaviorStats(req, res) {
  try {
    const result = await schoolService.getBehaviorStats({
      academicYear: req.query.academicYear,
      className: req.query.className,
    });
    res.json(result);
  } catch (e) {
    sendErr(res, e, 400);
  }
}

// --- Meta / dashboard ---
async function getDashboardStats(req, res) {
  try {
    res.json(await schoolService.dashboardStats());
  } catch (e) {
    sendErr(res, e);
  }
}

async function getMetaClasses(req, res) {
  try {
    res.json(await schoolService.metaClassNames());
  } catch (e) {
    sendErr(res, e);
  }
}

module.exports = {
  getTeachers,
  postTeacherCheckIn,
  getTeacherQrPng,
  getTeacher,
  postTeacher,
  patchTeacher,
  removeTeacher,
  getSubjects,
  postSubject,
  patchSubject,
  removeSubject,
  getSchedule,
  postSchedule,
  getGrades,
  putGrade,
  getGradeEntries,
  postGrade,
  putGradeById,
  postGradeEntry,
  postGradeEntriesBulk,
  getGradeYearSummary,
  getGradeBehaviorStats,
  getDashboardStats,
  getMetaClasses,
};
