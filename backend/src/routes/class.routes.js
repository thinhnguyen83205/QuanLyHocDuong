const express = require('express');
const ctrl = require('../controllers/class.controller');

const router = express.Router();

router.get('/', ctrl.getAll);
router.get('/:id/students', ctrl.getDetail);
router.get('/:id', ctrl.getDetail);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);
router.patch('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);

module.exports = router;
