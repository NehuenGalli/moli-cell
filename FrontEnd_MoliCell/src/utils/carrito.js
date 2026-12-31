const CLAVE = 'molicell_carrito';

const esItemValido = (item) => item && item.id != null && Number.isFinite(item.precio)
  && Number.isInteger(item.cantidad) && item.cantidad > 0;

// localStorage puede no estar disponible (modo privado, almacenamiento bloqueado):
// en ese caso el carrito funciona igual, pero solo en memoria.
export const leerCarrito = () => {
  try {
    const items = JSON.parse(localStorage.getItem(CLAVE));
    return Array.isArray(items) ? items.filter(esItemValido) : [];
  } catch {
    return [];
  }
};

export const guardarCarrito = (items) => {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(items));
  } catch {
    // Sin almacenamiento: no hay nada que recuperar.
  }
};

export const limitarAlStock = (cantidad, stock) => (
  Number.isFinite(stock) ? Math.min(cantidad, stock) : cantidad
);

const precioVigente = (producto) => (
  producto.descuento && producto.descuento_precio && producto.descuento_precio < producto.precio
    ? producto.descuento_precio
    : producto.precio
);

/**
 * Pone al día un carrito guardado: precio y stock actuales, sin los productos dados
 * de baja o agotados. Si una consulta falla por otro motivo, conserva el item.
 */
export const actualizarCarrito = async (items, obtenerProducto) => {
  const resultados = await Promise.allSettled(items.map((item) => obtenerProducto(item.id)));
  const cambios = new Map();
  resultados.forEach((resultado, i) => {
    const id = String(items[i].id);
    if (resultado.status === 'fulfilled' && resultado.value) {
      const stock = Number(resultado.value.stock);
      cambios.set(id, stock > 0 ? { precio: precioVigente(resultado.value), stock } : null);
    } else if (resultado.reason?.status === 404) {
      cambios.set(id, null);
    }
  });
  return cambios;
};

export const aplicarCambios = (items, cambios) => items.flatMap((item) => {
  const cambio = cambios.get(String(item.id));
  if (cambio === undefined) return [item];
  if (cambio === null) return [];
  return [{ ...item, ...cambio, cantidad: limitarAlStock(item.cantidad, cambio.stock) }];
});
