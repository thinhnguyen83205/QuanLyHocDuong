const schoolService = require('../services/schoolService');

async function getPublicTeacher(req, res) {
  try {
    const data = await schoolService.getPublicTeacherProfile(req.params.teacherCode);
    res.json(data);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Không tải được thông tin' });
  }
}

module.exports = { getPublicTeacher };
