const { ventaService } = require('../container');
const registrarError = require('../utils/registrarError');
const parsearIdParam = require('../utils/parsearIdParam');

const crearVenta = async (req, res) => {
    try {
        const venta = await ventaService.crearVenta(req.body);
        return res.status(201).json({ message: 'Venta agregada exitosamente', data: venta });
    } catch (error) {
        registrarError(req, error);
        if (error.status) {
            return res.status(error.status).json({ error: error.message });
        }
        return res.status(500).json({
            error: 'Ocurrió un error inesperado al procesar la venta.'
        });
    }
};

const obtenerVentas = async (req, res) => {
    try {
        const { ventas, pagination, resumenMesActual } = await ventaService.obtenerVentas(req.query);
        return res.status(200).json({ data: ventas, pagination, resumen_mes_actual: resumenMesActual });
    } catch (error) {
        registrarError(req, error);
        return res.status(500).json({ error: 'Error al obtener ventas' });
    }
};

const obtenerVentaPorId = async (req, res) => {
    try {
        const id = parsearIdParam(req.params.id);
        if (!id) return res.status(400).json({ error: 'ID de venta inválido' });
        const venta = await ventaService.obtenerVentaPorId(id);
        if (!venta) {
            return res.status(404).json({ error: 'Venta no encontrada' });
        }
        return res.status(200).json({ data: venta });
    } catch (error) {
        registrarError(req, error);
        return res.status(500).json({ error: 'Error al obtener venta' });
    }
};

const eliminarVenta = async (req, res) => {
    try {
        const id = parsearIdParam(req.params.id);
        if (!id) return res.status(400).json({ error: 'ID de venta inválido' });
        const venta = await ventaService.eliminarVenta(id);
        if (!venta) {
            return res.status(404).json({ error: 'Venta no encontrada' });
        }
        return res.status(200).json({ message: 'Venta eliminada exitosamente', data: venta });
    } catch (error) {
        registrarError(req, error);
        return res.status(500).json({ error: 'Error al eliminar venta' });
    }
};

module.exports = { crearVenta, obtenerVentas, obtenerVentaPorId, eliminarVenta };
