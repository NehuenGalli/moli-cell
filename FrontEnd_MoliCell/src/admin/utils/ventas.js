// Lectura de una venta del backend, compartida por Ventas, Nueva venta y el ticket.

export const saleCode = (sale) => sale?.codigo_venta || `VEN-${1000 + Number(sale?.id || 0)}`;
export const saleDate = (sale) => sale?.creado_en || sale?.fecha;
export const saleProducts = (sale) => (Array.isArray(sale?.productos) ? sale.productos : []);
export const saleUnits = (sale) => saleProducts(sale).reduce((sum, item) => sum + (Number(item.cantidad) || 1), 0);

/** Venta libre: solo tiene el monto cobrado, sin productos. */
export const isFreeSale = (sale) => (sale?.tipo ? sale.tipo === 'libre' : saleProducts(sale).length === 0);

/** "Auricular JBL y 2 más", o "Venta libre". */
export function saleTitle(sale) {
  if (isFreeSale(sale)) return 'Venta libre';
  const [first, ...others] = saleProducts(sale);
  const name = first?.name || `Producto #${first?.producto_id}`;
  return others.length ? `${name} y ${others.length} más` : name;
}

export const saleCost = (sale) =>
  sale?.costo_total ?? saleProducts(sale).reduce((sum, item) => sum + (Number(item.precio_costo) || 0) * (Number(item.cantidad) || 1), 0);

export const saleProfit = (sale) => Number(sale?.ganancia ?? (Number(sale?.monto) || 0) - Number(saleCost(sale)));

export const units = (count) => `${count} ${count === 1 ? 'unidad' : 'unidades'}`;
