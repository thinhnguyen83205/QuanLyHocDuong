const express = require('express');
const studentController = require('../controllers/studentController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { OFFICE_READ, ACADEMIC_WRITE } = require('../constants/roles');
const { excelUpload, studentProfileUpload } = require('../middleware/upload');
const { validateRequest } = require('../middleware/validateRequest');
const { validateCreateStudent, validateCreateStudentComplete, validateUpdateStudent } = require('../validators/student.validator');

const router = express.Router();

const staffRead = [requireAuth, requireRoles(...OFFICE_READ)];
const staffWrite = [requireAuth, requireRoles(...ACADEMIC_WRITE)];

router.get('/students', ...staffRead, studentController.listStudents);
router.get('/students/by-year', ...staffRead, studentController.listStudentsByYear);
router.post('/students/record', ...staffWrite, studentController.upsertStudentYearRecord);
router.get('/students/me', requireAuth, requireRoles('STUDENT'), studentController.getMyStudentProfile);
router.post('/students', ...staffWrite, validateRequest(validateCreateStudent), studentController.createStudent);
router.post(
  '/students/complete',
  ...staffWrite,
  studentProfileUpload.fields([
    { name: 'graduationCertificate', maxCount: 1 },
    { name: 'birthCertificate', maxCount: 1 },
    { name: 'idCardFront', maxCount: 1 },
    { name: 'idCardBack', maxCount: 1 },
    { name: 'avatar', maxCount: 1 },
  ]),
  validateRequest(validateCreateStudentComplete),
  studentController.createStudentComplete,
);
router.post('/students/import', ...staffWrite, excelUpload.single('file'), studentController.importStudentsExcel);
router.get('/students/:id/qr', ...staffRead, studentController.getStudentQrPng);
router.get('/students/:id', ...staffRead, studentController.getStudent);
router.put('/students/:id', ...staffWrite, validateRequest(validateUpdateStudent), studentController.updateStudent);
router.patch('/students/:id', ...staffWrite, validateRequest(validateUpdateStudent), studentController.updateStudent);
router.delete('/students/:id', ...staffWrite, studentController.removeStudent);

module.exports = router;
