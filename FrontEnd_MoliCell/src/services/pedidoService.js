import apiClient, { cachedGet, invalidateGetCache } from './apiClient';

const invalidate = () => {
  invalidateGetCache('/pedido');
  invalidateGetCache('/venta');
  invalidateGetCache('/producto');
  invalidateGetCache('/dashboard');
  invalidateGetCache('/ganancia');
};

export const pedidoService = {
  obtenerPedidos: (params = {}) => cachedGet('/pedido', { params }, 2000),
  crearPedido: async (data) => {
    const result = await apiClient.post('/pedido', data);
    invalidate();
    return result?.data || result;
  },
  actualizarEstado: async (id, estado) => {
    const result = await apiClient.patch(`/pedido/${id}/estado`, { estado });
    invalidate();
    return result?.data || result;
  },
};
