const express = require('express');
const menuController = require('../controllers/menuController');

const router = express.Router();

router.get('/menu', menuController.getMenu);
router.get('/menu/:id', menuController.getMenuItemById);
router.post('/menu', menuController.createMenuItem);

module.exports = router;
