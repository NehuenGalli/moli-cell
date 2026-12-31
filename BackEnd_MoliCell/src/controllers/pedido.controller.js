const { pedidoService } = require('../container');
const registrarError = require('../utils/registrarError');
const parsearIdParam = require('../utils/parsearIdParam');

const respondError = (res, error, fallback) => {
    registrarError(res.req, error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : fallback });
};

const crear = async (req, res) => {
    try { return res.status(201).json({ data: await pedidoService.crearPedido(req.body) }); }
    catch (error) { return respondError(res, error, 'No se pudo registrar el pedido.'); }
};
const listar = async (req, res) => {
    try { return res.json(await pedidoService.listarPedidos(req.validatedQuery)); }
    catch (error) { return respondError(res, error, 'No se pudieron obtener los pedidos.'); }
};
const obtener = async (req, res) => {
    try {
        const id = parsearIdParam(req.params.id);
        if (!id) return res.status(400).json({ error: 'ID de pedido inválido.' });
        const data = await pedidoService.obtenerPedido(id);
        return data ? res.json({ data }) : res.status(404).json({ error: 'Pedido no encontrado.' });
    } catch (error) { return respondError(res, error, 'No se pudo obtener el pedido.'); }
};
const actualizarEstado = async (req, res) => {
    try {
        const id = parsearIdParam(req.params.id);
        if (!id) return res.status(400).json({ error: 'ID de pedido inválido.' });
        const data = await pedidoService.actualizarEstado(id, req.body.estado);
        return data ? res.json({ data }) : res.status(404).json({ error: 'Pedido no encontrado.' });
    } catch (error) { return respondError(res, error, 'No se pudo actualizar el pedido.'); }
};

module.exports = { crear, listar, obtener, actualizarEstado };
