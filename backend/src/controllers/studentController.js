const studentService = require('../services/studentService');
const { asyncHandler } = require('../middleware/asyncHandler');

const listStudents = asyncHandler(async (req, res) => {
  const data = await studentService.listStudents();
  res.json(data);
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
  getStudent,
  getMyStudentProfile,
  createStudent,
  updateStudent,
  removeStudent,
  getStudentQrPng,
  importStudentsExcel,
};
