/** Formas de pago que se ofrecen al cargar una venta o un pedido. */
export const PAYMENT_METHODS = [
  { value: 'Efectivo', label: 'Efectivo' },
  { value: 'Transferencia', label: 'Transferencia' },
  { value: 'Mercado Pago', label: 'Mercado Pago' },
  { value: 'Tarjeta de Débito', label: 'Débito' },
  { value: 'Tarjeta de Crédito', label: 'Crédito' },
];

export const paymentLabel = (value) => PAYMENT_METHODS.find((method) => method.value === value)?.label || value || 'Efectivo';

/** Precio al que se vende: el de oferta si tiene. */
export const salePrice = (product) =>
  Number(product.descuento && product.descuento_precio ? product.descuento_precio : product.precio) || 0;
