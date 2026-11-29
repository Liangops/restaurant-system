const express = require('express');
const controller = require('../controllers/facturas.controller');

const router = express.Router();

// Secuencias de e-NCF (deben ir antes de /:id)
router.get('/secuencias', controller.listarSecuencias);
router.post('/secuencias', controller.crearSecuencia);

// Facturas
router.get('/', controller.listar);
router.post('/', controller.facturar);
router.get('/:id', controller.obtener);
router.post('/:id/anular', controller.anular);

module.exports = router;