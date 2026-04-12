const studentService = require('../services/studentService');
const { asyncHandler } = require('../middleware/asyncHandler');

const listStudents = asyncHandler(async (req, res) => {
  const data = await studentService.listStudents();
  res.json(data);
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

module.exports = {
  listStudents,
  createStudent,
  updateStudent,
  removeStudent,
};
