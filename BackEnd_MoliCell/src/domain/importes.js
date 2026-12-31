const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

const agruparProductos = (productos) => {
    const cantidades = new Map();
    for (const item of productos) {
        cantidades.set(item.producto_id, (cantidades.get(item.producto_id) || 0) + item.cantidad);
    }
    return cantidades;
};

const calcularImportes = (productos, cantidades, metodoPago) => {
    const precios = productos.map((p) => Number(p.descuento && p.descuento_precio != null ? p.descuento_precio : p.precio));
    const costos = productos.map((p) => Number(p.precio_costo) || 0);
    const subtotal = roundMoney(productos.reduce((sum, p, i) => sum + precios[i] * cantidades.get(p.id), 0));
    const descuento_porcentaje = metodoPago === 'Efectivo' ? 15 : 0;
    // En efectivo no se cobran centavos: el total se redondea a pesos y el
    // descuento absorbe la diferencia.
    const monto = descuento_porcentaje > 0
        ? Math.round(subtotal * (100 - descuento_porcentaje) / 100)
        : subtotal;
    const descuento_monto = roundMoney(subtotal - monto);
    return { subtotal, descuento_porcentaje, descuento_monto, monto, precios, costos };
};

// El monto de una venta libre es lo que se cobró: no lleva el descuento en efectivo.
const importesVentaLibre = (monto) => ({
    subtotal: roundMoney(monto), descuento_porcentaje: 0, descuento_monto: 0, monto: roundMoney(monto)
});

module.exports = { importesVentaLibre, agruparProductos, calcularImportes };
