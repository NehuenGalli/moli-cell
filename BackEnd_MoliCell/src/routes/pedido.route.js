const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { requireAdmin } = require('../middlewares/authMiddleware');
const validarSchema = require('../middlewares/validarSchema');
const validarQuery = require('../middlewares/validarQuery');
const controller = require('../controllers/pedido.controller');
const { crearPedidoSchema, actualizarEstadoPedidoSchema, listarPedidosSchema } = require('../validators/pedidoValidator');

const router = express.Router();
router.use(authMiddleware, requireAdmin);
router.get('/', validarQuery(listarPedidosSchema), controller.listar);
router.post('/', validarSchema(crearPedidoSchema), controller.crear);
router.get('/:id', controller.obtener);
router.patch('/:id/estado', validarSchema(actualizarEstadoPedidoSchema), controller.actualizarEstado);

module.exports = router;
