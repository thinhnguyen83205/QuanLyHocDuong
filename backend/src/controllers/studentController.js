const studentService = require('../services/studentService');
const { asyncHandler } = require('../middleware/asyncHandler');

const listStudents = asyncHandler(async (req, res) => {
  const data = await studentService.listStudents();
  res.json(data);
});

const listStudentsByYear = asyncHandler(async (req, res) => {
  const data = await studentService.listStudentsByAcademicYear({
    academicYear: req.query.academicYear,
    className: req.query.className,
  });
  res.json(data);
});

const upsertStudentYearRecord = asyncHandler(async (req, res) => {
  const row = await studentService.upsertStudentRecord(req.body || {});
  res.status(201).json(row);
});

const getStudent = asyncHandler(async (req, res) => {
  const row = await studentService.getStudentById(req.params.id);
  if (!row) {
    return res.status(404).json({ error: 'Không tìm thấy' });
  }
  res.json(row);
});

const getMyStudentProfile = asyncHandler(async (req, res) => {
  const row = await studentService.getStudentByUserId(req.user.id);
  if (!row) {
    return res.status(404).json({ error: 'Không tìm thấy hồ sơ học sinh' });
  }
  res.json(row);
});

const createStudent = asyncHandler(async (req, res) => {
  const row = await studentService.createStudent(req.body);
  res.status(201).json(row);
});

/** multipart/form-data: hồ sơ đầy đủ + giấy tờ; email & mã nội bộ tự sinh; mật khẩu = CCCD (hash) */
const createStudentComplete = asyncHandler(async (req, res) => {
  const f = req.files || {};
  const files = {
    graduationCertificate: f.graduationCertificate?.[0],
    birthCertificate: f.birthCertificate?.[0],
    idCardFront: f.idCardFront?.[0],
    idCardBack: f.idCardBack?.[0],
    avatar: f.avatar?.[0],
  };
  const row = await studentService.createStudentWithProfile(req.body, files);
  res.status(201).json(row);
});

const updateStudent = asyncHandler(async (req, res) => {
  const row = await studentService.updateStudent(req.params.id, req.body);
  if (!row) {
    return res.status(404).json({ error: 'Không tìm thấy' });
  }
  res.json(row);
});

const removeStudent = asyncHandler(async (req, res) => {
  const ok = await studentService.deleteStudent(req.params.id);
  if (!ok) {
    return res.status(404).json({ error: 'Không tìm thấy' });
  }
  res.status(204).send();
});

const getStudentQrPng = asyncHandler(async (req, res) => {
  const buf = await studentService.getStudentQrPngBuffer(req.params.id);
  if (!buf) {
    return res.status(404).end();
  }
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.send(buf);
});

const importStudentsExcel = asyncHandler(async (req, res) => {
  if (!req.file?.buffer) {
    return res.status(400).json({ error: 'Thiếu file Excel (field name: file)' });
  }
  const result = await studentService.importStudentsFromBuffer(req.file.buffer);
  res.status(200).json(result);
});

module.exports = {
  listStudents,
  listStudentsByYear,
  upsertStudentYearRecord,
  getStudent,
  getMyStudentProfile,
  createStudent,
  createStudentComplete,
  updateStudent,
  removeStudent,
  getStudentQrPng,
  importStudentsExcel,
};
