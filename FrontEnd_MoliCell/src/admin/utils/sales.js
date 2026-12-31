// Cálculos de la venta en caja. Debe coincidir con calcularImportes del backend.

const CASH_DISCOUNT = 15;

/** Mismo cálculo que el backend: en efectivo el total se redondea a pesos. */
export function calcularTotalesVenta(items, metodoPago) {
  const subtotal = items.reduce((sum, item) => sum + item.precio * item.cantidad, 0);
  const rate = metodoPago === 'Efectivo' ? CASH_DISCOUNT : 0;
  const total = rate > 0 ? Math.round(subtotal * (100 - rate) / 100) : Math.round(subtotal * 100) / 100;
  return { subtotal, rate, discount: Math.round((subtotal - total) * 100) / 100, total };
}

