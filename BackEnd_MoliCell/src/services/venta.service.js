const crypto = require('crypto');
const { ventaToResponseDTO } = require('../dtos/venta.dto');
const businessError = require('../utils/businessError');
const { normalizarPaginacion, paginationResponse } = require('../utils/pagination');
const { agruparProductos, calcularImportes, importesVentaLibre } = require('../domain/importes');

const montoFiltro = (value) => value !== '' && value !== undefined && Number.isFinite(Number.parseFloat(value))
    ? Number.parseFloat(value) : undefined;

const nuevoCodigo = () => `VEN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

module.exports = ({ ventaRepository, withTransaction }) => ({
    crearVenta(data) {
        return withTransaction(async ({ ventaRepository: sales, productoRepository: products }) => {
            if (data.tipo === 'libre') {
                const sale = await sales.crearVenta({
                    ...importesVentaLibre(data.monto), metodo_pago: data.metodo_pago,
                    codigo_venta: data.codigo_venta || nuevoCodigo()
                });
                return ventaToResponseDTO(await sales.obtenerVentaPorId(sale.id));
            }
            const cantidades = agruparProductos(data.productos);
            const ids = [...cantidades.keys()].sort((a, b) => a - b);
            const rows = await products.obtenerProductosParaOperacion(ids, true);
            if (rows.length !== ids.length) throw businessError('No se puede crear la venta porque uno o más productos no existen.', 404);
            for (const row of rows) {
                if (!row.activo) throw businessError('Uno o más productos no están activos.', 409);
                if (Number(row.stock) < cantidades.get(row.id)) throw businessError('No hay stock suficiente para uno o más productos de la lista.');
            }
            const { precios, costos, ...totales } = calcularImportes(rows, cantidades, data.metodo_pago);
            const sale = await sales.crearVenta({
                ...totales, metodo_pago: data.metodo_pago,
                codigo_venta: data.codigo_venta || nuevoCodigo()
            });
            const quantities = ids.map((id) => cantidades.get(id));
            if (await products.ajustarStock(ids, quantities, -1) !== ids.length) {
                throw businessError('No se pudo actualizar el stock de todos los productos.', 409);
            }
            await sales.insertarDetalles(sale.id, ids, quantities, precios, costos);
            return ventaToResponseDTO(await sales.obtenerVentaPorId(sale.id));
        });
    },
    async obtenerVentas(params = {}) {
        const { page, limit } = normalizarPaginacion(params, 15);
        const { rows, totalItems, summary } = await ventaRepository.obtenerVentas({
            ...params, page, limit, search: params.search?.trim(),
            min_monto: montoFiltro(params.min_monto), max_monto: montoFiltro(params.max_monto)
        });
        return {
            ventas: rows.map(ventaToResponseDTO),
            resumenMesActual: {
                total_recaudado: Number(summary.total_recaudado) || 0,
                total_ventas: Number(summary.total_ventas) || 0,
                productos_vendidos: Number(summary.productos_vendidos) || 0
            },
            pagination: paginationResponse(totalItems, page, limit)
        };
    },
    async obtenerVentaPorId(id) { return ventaToResponseDTO(await ventaRepository.obtenerVentaPorId(id)); },
    eliminarVenta(id) {
        return withTransaction(async ({ ventaRepository: sales, productoRepository: products }) => {
            // Serializar borrados evita reponer el stock dos veces.
            if (!await sales.bloquearVenta(id)) return null;
            const details = await sales.obtenerDetalles(id);
            const quantities = agruparProductos(details);
            const ids = [...quantities.keys()].sort((a, b) => a - b);
            if (ids.length) {
                await products.obtenerProductosParaOperacion(ids, true);
                await products.ajustarStock(ids, ids.map((id) => quantities.get(id)), 1);
            }
            return ventaToResponseDTO(await sales.eliminarVenta(id));
        });
    }
});
