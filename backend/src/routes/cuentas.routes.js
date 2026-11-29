const express = require('express');
const controller = require('../controllers/cuentas.controller');

const router = express.Router();

router.get('/', controller.listar);
router.post('/', controller.crear);
router.get('/:id', controller.obtener);
router.put('/:id', controller.actualizar);

router.post('/:id/items', controller.agregarItem);
router.put('/:id/items/:itemId', controller.actualizarItem);
router.delete('/:id/items/:itemId', controller.quitarItem);

router.post('/:id/mover', controller.mover);
router.post('/:id/cancelar', controller.cancelar);

module.exports = router;