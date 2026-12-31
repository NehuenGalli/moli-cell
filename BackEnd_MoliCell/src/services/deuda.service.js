const { deudaToResponseDTO, pagoToResponseDTO } = require('../dtos/deuda.dto');
const businessError = require('../utils/businessError');
const { normalizarPaginacion, paginationResponse } = require('../utils/pagination');

const estadoDeuda = (paid, total) => paid === 0 ? 'Pendiente' : (paid >= total ? 'Pagada' : 'Parcial');
const normalizarDatos = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value === '' ? null : value]));
// Comparar en centavos evita rechazar un pago exacto por el redondeo binario.
const centavos = (value) => Math.round(Number(value) * 100);

module.exports = ({ deudaRepository, withTransaction }) => ({
    async crearDeuda(data) {
        return deudaToResponseDTO(await deudaRepository.crearDeuda(normalizarDatos(data)));
    },
    async listarDeudas(params = {}) {
        const { page, limit } = normalizarPaginacion(params);
        const row = await deudaRepository.listarDeudas({ ...params, page, limit });
        const totalItems = Number(row.cantidad) || 0;
        return {
            deudas: row.deudas.map(deudaToResponseDTO),
            resumen: {
                cantidad: totalItems,
                total_original: Number(row.total_original) || 0,
                total_cobrado: Number(row.total_cobrado) || 0,
                total_pendiente: Number(row.total_pendiente) || 0
            },
            pagination: paginationResponse(totalItems, page, limit)
        };
    },
    async obtenerDeuda(id) {
        return deudaToResponseDTO(await deudaRepository.obtenerDeuda(id));
    },
    actualizarDeuda(id, data) {
        return withTransaction(async ({ deudaRepository: debts }) => {
            const current = await debts.bloquearDeuda(id);
            if (!current) return null;
            const paid = centavos(await debts.obtenerMontoPagado(id));
            const total = centavos(data.monto_total ?? current.monto_total);
            if (total < paid) throw businessError('El monto total no puede ser menor que lo ya cobrado.');
            await debts.actualizarDeuda(id, { ...normalizarDatos(data), estado: estadoDeuda(paid, total) });
            return deudaToResponseDTO(await debts.obtenerDeuda(id));
        });
    },
    registrarPago(id, data) {
        return withTransaction(async ({ deudaRepository: debts }) => {
            const debt = await debts.bloquearDeuda(id);
            if (!debt) return null;
            const paid = centavos(await debts.obtenerMontoPagado(id));
            const total = centavos(debt.monto_total);
            const amount = centavos(data.monto);
            if (amount <= 0) throw businessError('El pago debe ser mayor que cero.');
            if (amount > total - paid) throw businessError('El pago no puede superar el saldo pendiente.');
            const payment = await debts.registrarPago(id, normalizarDatos(data));
            await debts.actualizarDeuda(id, { estado: estadoDeuda(paid + amount, total) });
            return pagoToResponseDTO(payment);
        });
    },
    eliminarPago(deudaId, pagoId) {
        return withTransaction(async ({ deudaRepository: debts }) => {
            const debt = await debts.bloquearDeuda(deudaId);
            if (!debt) return null;
            const payment = await debts.eliminarPago(deudaId, pagoId);
            if (!payment) return null;
            const paid = centavos(await debts.obtenerMontoPagado(deudaId));
            await debts.actualizarDeuda(deudaId, { estado: estadoDeuda(paid, centavos(debt.monto_total)) });
            return pagoToResponseDTO(payment);
        });
    },
    async eliminarDeuda(id) {
        return deudaToResponseDTO(await deudaRepository.eliminarDeuda(id));
    }
});
