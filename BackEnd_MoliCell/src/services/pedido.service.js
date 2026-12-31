const crypto = require('crypto');
const { pedidoToResponseDTO } = require('../dtos/pedido.dto');
const { obtenerRangoFinanciero } = require('../utils/periodoFinanciero');
const businessError = require('../utils/businessError');
const { normalizarPaginacion, paginationResponse } = require('../utils/pagination');
const { agruparProductos, calcularImportes } = require('../domain/importes');

module.exports = ({ pedidoRepository, withTransaction }) => ({
    async obtenerPedido(id) { return pedidoToResponseDTO(await pedidoRepository.obtenerPedido(id)); },
    crearPedido(data) {
        return withTransaction(async ({ pedidoRepository: orders, productoRepository: products }) => {
            const cantidades = agruparProductos(data.productos);
            const ids = [...cantidades.keys()].sort((a, b) => a - b);
            const rows = await products.obtenerProductosParaOperacion(ids);
            if (rows.length !== ids.length) throw businessError('Uno o más productos no existen.', 404);
            for (const row of rows) {
                if (!row.activo) throw businessError(`El producto "${row.name}" no está activo.`);
                if (Number(row.stock) < cantidades.get(row.id)) throw businessError(`No hay stock suficiente de "${row.name}".`);
            }
            const { precios, costos, ...totales } = calcularImportes(rows, cantidades, data.metodo_pago);
            const row = await orders.crearPedido({
                ...data, ...totales,
                codigo_pedido: data.codigo_pedido || `PED-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
                cliente_telefono: data.cliente_telefono || null,
                direccion_entrega: data.tipo_entrega === 'Envío' ? data.direccion_entrega : null,
                notas: data.notas || null
            });
            await orders.insertarDetalles(row.id, ids, ids.map((id) => cantidades.get(id)), precios, costos);
            return pedidoToResponseDTO(await orders.obtenerPedido(row.id));
        });
    },
    async listarPedidos(params = {}) {
        const rango = obtenerRangoFinanciero(params);
        const { page, limit } = normalizarPaginacion(params);
        const { rows, summary } = await pedidoRepository.listarPedidos({ ...params, ...rango, page, limit });
        const totalItems = Number(summary.cantidad) || 0;
        return {
            pedidos: rows.map(pedidoToResponseDTO),
            resumen: {
                ...rango, cantidad: totalItems, total: Number(summary.total) || 0,
                pendientes: Number(summary.pendientes) || 0,
                preparados: Number(summary.preparados) || 0,
                entregados: Number(summary.entregados) || 0
            },
            pagination: paginationResponse(totalItems, page, limit)
        };
    },
    actualizarEstado(id, nextStatus) {
        return withTransaction(async ({ pedidoRepository: orders, ventaRepository: sales, productoRepository: products }) => {
            const current = await orders.bloquearPedido(id);
            if (!current) return null;
            if (!['Pendiente', 'Preparado', 'Entregado'].includes(nextStatus)) throw businessError('Estado de pedido inválido.');
            if (current.estado === 'Entregado') {
                if (nextStatus === 'Entregado') return pedidoToResponseDTO(await orders.obtenerPedido(id));
                throw businessError('Un pedido entregado no puede volver a un estado anterior.');
            }
            if (nextStatus !== 'Entregado') {
                await orders.actualizarEstado(id, nextStatus);
                return pedidoToResponseDTO(await orders.obtenerPedido(id));
            }
            const details = await orders.obtenerDetallesParaEntrega(id);
            if (!details.length) throw businessError('El pedido no contiene productos.');
            for (const detail of details) {
                if (Number(detail.stock) < Number(detail.cantidad)) {
                    throw businessError(`No hay stock suficiente de "${detail.name}" para entregar el pedido.`);
                }
            }
            const sale = await sales.crearVenta({
                codigo_venta: `VEN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
                monto: current.monto, subtotal: current.subtotal,
                descuento_porcentaje: current.descuento_porcentaje,
                descuento_monto: current.descuento_monto, metodo_pago: current.metodo_pago
            });
            const ids = details.map((detail) => detail.producto_id);
            const quantities = details.map((detail) => detail.cantidad);
            if (await products.ajustarStock(ids, quantities, -1) !== ids.length) throw businessError('No se pudo actualizar el stock de todos los productos.', 409);
            await sales.copiarDetallesPedido(sale.id, id);
            await orders.actualizarEstado(id, 'Entregado', sale.id);
            return pedidoToResponseDTO(await orders.obtenerPedido(id));
        });
    }
});
