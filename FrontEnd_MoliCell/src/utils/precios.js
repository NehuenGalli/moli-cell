export const DESCUENTO_EFECTIVO = 15;

export const formatearPrecio = (monto) => new Intl.NumberFormat('es-AR', {
  style: 'currency', currency: 'ARS', maximumFractionDigits: 0,
}).format(monto ?? 0);

/** Mismo cálculo que el backend: en efectivo el total se redondea a pesos. */
export const precioEnEfectivo = (precio) => Math.round(Number(precio) * (100 - DESCUENTO_EFECTIVO) / 100);

/** Precio vigente y, si hay una oferta real, el precio anterior y el porcentaje. */
export function calcularPrecio(product) {
  const promo = product.descuento_precio;
  const original = product.precioOriginal;
  const hayOferta = Boolean(product.descuento && (
    (promo && promo < product.precio) || (original && original > product.precio)
  ));
  if (!hayOferta) return { precio: product.precio, anterior: null, porcentaje: null };
  const precio = promo || product.precio;
  const anterior = original || (product.precio > precio ? product.precio : null);
  const porcentaje = product.descuentoPorcentaje || (anterior ? Math.round(((anterior - precio) / anterior) * 100) : null);
  return { precio, anterior, porcentaje };
}
