const businessError = require('../utils/businessError');

module.exports = ({ categoriaRepository }) => ({
    crearCategoria: (data) => categoriaRepository.crearCategoria(data),
    obtenerCategorias: () => categoriaRepository.obtenerCategorias(),
    actualizarCategoria: (id, data) => categoriaRepository.actualizarCategoria(id, data),
    async eliminarCategoria(id) {
        const count = await categoriaRepository.contarProductosActivos(id);
        if (count > 0) throw businessError(`No se puede eliminar la categoría porque hay ${count} producto(s) asignado(s) a ella.`);
        return categoriaRepository.eliminarCategoria(id);
    }
});
