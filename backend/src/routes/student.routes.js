const express = require('express');
const studentController = require('../controllers/studentController');

const router = express.Router();

router.get('/students', studentController.listStudents);
router.post('/students', studentController.createStudent);
router.put('/students/:id', studentController.updateStudent);
router.patch('/students/:id', studentController.updateStudent);
router.delete('/students/:id', studentController.removeStudent);

module.exports = router;
