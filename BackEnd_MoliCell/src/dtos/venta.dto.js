const ventaToResponseDTO = (venta) => {
    if (!venta) return null;

    const productos = Array.isArray(venta.productos)
        ? venta.productos.map(p => ({
            producto_id: p.producto_id,
            name: p.name,
            img_url: p.img_url || null,
            precio: Number(p.precio) || 0,
            precio_costo: Number(p.precio_costo) || 0,
            cantidad: Number(p.cantidad) || 1
        }))
        : [];

    const monto = Number(venta.monto) || 0;
    const subtotal = venta.subtotal === undefined || venta.subtotal === null
        ? productos.reduce((sum, p) => sum + p.precio * p.cantidad, 0)
        : Number(venta.subtotal);
    const descuento_porcentaje = Number(venta.descuento_porcentaje) || 0;
    const descuento_monto = Number(venta.descuento_monto) || 0;
    const costo_total = productos.reduce((sum, p) => sum + ((Number(p.precio_costo) || 0) * (Number(p.cantidad) || 1)), 0);
    const ganancia = monto - costo_total;

    return {
        id: venta.id,
        // Una venta sin detalle es una venta libre: solo tiene el monto cobrado.
        tipo: productos.length ? 'productos' : 'libre',
        codigo_venta: venta.codigo_venta || `VEN-${1000 + Number(venta.id)}`,
        monto,
        subtotal,
        descuento_porcentaje,
        descuento_monto,
        costo_total,
        ganancia,
        metodo_pago: venta.metodo_pago,
        fecha: venta.fecha,
        creado_en: venta.creado_en,
        productos
    };
};


module.exports = { ventaToResponseDTO };
