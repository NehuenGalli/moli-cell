const toNumber = (value) => Number(value) || 0;

const pedidoToResponseDTO = (pedido) => {
    if (!pedido) return null;
    return {
        id: pedido.id,
        codigo_pedido: pedido.codigo_pedido,
        cliente_nombre: pedido.cliente_nombre,
        cliente_telefono: pedido.cliente_telefono,
        estado: pedido.estado,
        tipo_entrega: pedido.tipo_entrega,
        direccion_entrega: pedido.direccion_entrega,
        metodo_pago: pedido.metodo_pago,
        subtotal: toNumber(pedido.subtotal),
        descuento_porcentaje: toNumber(pedido.descuento_porcentaje),
        descuento_monto: toNumber(pedido.descuento_monto),
        monto: toNumber(pedido.monto),
        fecha: pedido.fecha,
        notas: pedido.notas,
        venta_id: pedido.venta_id,
        creado_en: pedido.creado_en,
        actualizado_en: pedido.actualizado_en,
        productos: Array.isArray(pedido.productos) ? pedido.productos.map((producto) => ({
            producto_id: producto.producto_id,
            name: producto.name,
            img_url: producto.img_url || null,
            cantidad: toNumber(producto.cantidad),
            precio: toNumber(producto.precio),
            precio_costo: toNumber(producto.precio_costo)
        })) : []
    };
};

module.exports = { pedidoToResponseDTO };
