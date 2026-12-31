import apiClient, { cachedGet, invalidateGetCache } from './apiClient';

/**
 * Servicio para consumir la API de Ventas / Registros de compra del Backend
 */
export const ventaService = {
  /**
   * Obtener historial de ventas registradas (Admin)
   * GET /venta
   * Params opcionales: { filtro: 'semana'|'mes', fecha: 'YYYY-MM-DD', tipo: 'productos'|'libre' }
   */
  obtenerVentas: async (params = {}) => {
    return await cachedGet('/venta', { params }, 2000);
  },

  /**
   * Registrar una nueva venta (Cobro / Checkout)
   * POST /venta
   * Con productos: { monto, metodo_pago, productos: [ { producto_id, cantidad } ] }
   * Venta libre:   { tipo: 'libre', monto, metodo_pago }
   */
  crearVenta: async (datosVenta) => {
    const result = await apiClient.post('/venta', datosVenta);
    invalidateGetCache('/venta');
    invalidateGetCache('/producto');
    invalidateGetCache('/dashboard');
    invalidateGetCache('/ganancia');
    return result;
  },

  eliminarVenta: async (id) => {
    const result = await apiClient.delete(`/venta/${id}`);
    invalidateGetCache('/venta');
    invalidateGetCache('/producto');
    invalidateGetCache('/dashboard');
    invalidateGetCache('/ganancia');
    return result?.data || result;
  },
};
