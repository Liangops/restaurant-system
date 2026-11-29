const express = require('express');
const controller = require('../controllers/inventario.controller');

const router = express.Router();

router.get('/movimientos', controller.listar);
router.post('/movimientos', controller.crear);

module.exports = router;