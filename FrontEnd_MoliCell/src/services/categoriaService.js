import apiClient, { cachedGet, invalidateGetCache } from './apiClient';

/**
 * Servicio para consumir la API de Categorías del Backend
 */
export const categoriaService = {
  /**
   * Obtener todas las categorías
   * GET /categoria
   */
  obtenerCategorias: async () => {
    return await cachedGet('/categoria', {}, 60000);
  },

  /**
   * Crear nueva categoría (Admin)
   * POST /categoria
   */
  crearCategoria: async (datos) => {
    const payload = typeof datos === 'string' ? { name: datos } : datos;
    const result = await apiClient.post('/categoria', payload);
    invalidateGetCache('/categoria');
    return result;
  },

  /**
   * Actualizar categoría por ID (Admin)
   * PUT /categoria/:id
   */
  actualizarCategoria: async (id, datos) => {
    const payload = typeof datos === 'string' ? { name: datos } : datos;
    const result = await apiClient.put(`/categoria/${id}`, payload);
    invalidateGetCache('/categoria');
    invalidateGetCache('/producto');
    return result;
  },

  /**
   * Eliminar categoría por ID (Admin)
   * DELETE /categoria/:id
   */
  eliminarCategoria: async (id) => {
    const result = await apiClient.delete(`/categoria/${id}`);
    invalidateGetCache('/categoria');
    return result;
  }
};
