// Umbral de stock bajo compartido con el backend (dashboard y filtro stockBajo).
const STOCK_BAJO = 10;

/** 'out' sin stock · 'low' stock bajo · 'ok' */
export function stockLevel(stock) {
  const value = Number(stock) || 0;
  if (value <= 0) return 'out';
  if (value < STOCK_BAJO) return 'low';
  return 'ok';
}

export function stockLabel(stock) {
  const value = Number(stock) || 0;
  return value <= 0 ? 'Sin stock' : `${value} un.`;
}
