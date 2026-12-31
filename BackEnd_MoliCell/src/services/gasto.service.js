const { gastoToResponseDTO } = require('../dtos/gasto.dto');
const { obtenerRangoFinanciero } = require('../utils/periodoFinanciero');
const { normalizarPaginacion, paginationResponse } = require('../utils/pagination');
const normalizarDatos = (data) => Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value === '' ? null : value]));

module.exports = ({ gastoRepository }) => ({
    async crearGasto(data) { return gastoToResponseDTO(await gastoRepository.crearGasto(normalizarDatos(data))); },
    async listarGastos(params = {}) {
        const rango = obtenerRangoFinanciero(params);
        const { page, limit } = normalizarPaginacion(params);
        const { rows, summary } = await gastoRepository.listarGastos({ ...params, ...rango, page, limit });
        const totalItems = Number(summary.total_items) || 0;
        const total = Number(summary.total_monto) || 0;
        return {
            gastos: rows.map(gastoToResponseDTO),
            resumen: { total_monto: total, cantidad: totalItems, promedio: totalItems ? total / totalItems : 0, ...rango },
            pagination: paginationResponse(totalItems, page, limit)
        };
    },
    async actualizarGasto(id, data) { return gastoToResponseDTO(await gastoRepository.actualizarGasto(id, normalizarDatos(data))); },
    async eliminarGasto(id) { return gastoToResponseDTO(await gastoRepository.eliminarGasto(id)); }
});
