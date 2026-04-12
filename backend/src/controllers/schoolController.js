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

async function postTeacher(req, res) {
  try {
    const row = await schoolService.createTeacher(req.body);
    res.status(201).json(row);
  } catch (e) {
    if (e.code === 'P2002') return res.status(400).json({ error: 'Email đã tồn tại' });
    sendErr(res, e, 400);
  }
}

async function patchTeacher(req, res) {
  try {
    const row = await schoolService.updateTeacher(req.params.id, req.body);
    if (!row) return res.status(404).json({ error: 'Không tìm thấy' });
    res.json(row);
  } catch (e) {
    if (e.code === 'P2002') return res.status(400).json({ error: 'Email đã tồn tại' });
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
    res.json(await schoolService.listGrades());
  } catch (e) {
    sendErr(res, e);
  }
}

async function putGrade(req, res) {
  try {
    const row = await schoolService.upsertScore(req.body);
    res.json(row);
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
  getDashboardStats,
  getMetaClasses,
};
