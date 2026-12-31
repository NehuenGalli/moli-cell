const crypto = require('crypto');
const { servicioTecnicoToResponseDTO, servicioTecnicoPublicoDTO } = require('../dtos/servicioTecnico.dto');
const { normalizarPaginacion, paginationResponse } = require('../utils/pagination');

module.exports = ({ tecnicoRepository, now = () => new Date() }) => ({
    async crearServicioTecnico(data) {
        const estado = data.estado || 'Pendiente';
        const row = await tecnicoRepository.crearServicioTecnico({
            ...data, estado,
            codigo_seguimiento: data.codigo_seguimiento || `MC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
            fecha_reconocimiento: ['Listo', 'Entregado'].includes(estado) ? now() : null
        });
        return servicioTecnicoToResponseDTO(row);
    },
    async actualizarServicioTecnico(id, data) {
        const changes = { ...data };
        if (['Listo', 'Entregado'].includes(data.estado)) changes.fecha_reconocimiento = now();
        return servicioTecnicoToResponseDTO(await tecnicoRepository.actualizarServicioTecnico(id, changes));
    },
    async eliminarServicioTecnico(id) { return servicioTecnicoToResponseDTO(await tecnicoRepository.eliminarServicioTecnico(id)); },
    async obtenerServiciosTecnicos(params = {}) {
        const { page, limit } = normalizarPaginacion(params);
        const { rows, totalItems, conteos = {} } = await tecnicoRepository.obtenerServiciosTecnicos({ ...params, search: params.search?.trim(), page, limit });
        return { servicios: rows.map(servicioTecnicoToResponseDTO), pagination: paginationResponse(totalItems, page, limit), conteos };
    },
    async obtenerServicioTecnicoPorId(id) { return servicioTecnicoToResponseDTO(await tecnicoRepository.obtenerServicioTecnicoPorId(id)); },
    async obtenerServicioTecnicoPorCodigo(codigo) { return servicioTecnicoPublicoDTO(await tecnicoRepository.obtenerServicioTecnicoPorCodigo(codigo)); }
});
