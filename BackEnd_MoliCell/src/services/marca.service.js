const businessError = require('../utils/businessError');

module.exports = ({ marcaRepository }) => ({
    crearMarca: (data) => marcaRepository.crearMarca(data),
    obtenerMarcas: () => marcaRepository.obtenerMarcas(),
    actualizarMarca: (id, data) => marcaRepository.actualizarMarca(id, data),
    async eliminarMarca(id) {
        const count = await marcaRepository.contarProductosActivos(id);
        if (count > 0) throw businessError(`No se puede eliminar la marca porque hay ${count} producto(s) asignado(s) a ella.`);
        return marcaRepository.eliminarMarca(id);
    }
});
