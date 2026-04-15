const express = require('express');
const studentController = require('../controllers/studentController');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { excelUpload, studentProfileUpload } = require('../middleware/upload');

const router = express.Router();

const staffOnly = [requireAuth, requireRoles('ADMIN', 'TEACHER')];

router.get('/students', ...staffOnly, studentController.listStudents);
router.get('/students/me', requireAuth, requireRoles('STUDENT'), studentController.getMyStudentProfile);
router.post('/students', ...staffOnly, studentController.createStudent);
router.post(
  '/students/complete',
  ...staffOnly,
  studentProfileUpload.fields([
    { name: 'graduationCertificate', maxCount: 1 },
    { name: 'birthCertificate', maxCount: 1 },
    { name: 'idCardFront', maxCount: 1 },
    { name: 'idCardBack', maxCount: 1 },
    { name: 'avatar', maxCount: 1 },
  ]),
  studentController.createStudentComplete,
);
router.post('/students/import', ...staffOnly, excelUpload.single('file'), studentController.importStudentsExcel);
router.get('/students/:id/qr', ...staffOnly, studentController.getStudentQrPng);
router.get('/students/:id', ...staffOnly, studentController.getStudent);
router.put('/students/:id', ...staffOnly, studentController.updateStudent);
router.patch('/students/:id', ...staffOnly, studentController.updateStudent);
router.delete('/students/:id', ...staffOnly, studentController.removeStudent);

module.exports = router;
