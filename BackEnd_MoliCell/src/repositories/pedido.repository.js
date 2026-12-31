const { createFilters } = require('./queryHelpers');

const productsJoin = `
    LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object(
            'producto_id', pd.producto_id, 'name', p.name, 'img_url', p.img_url, 'cantidad', pd.cantidad,
            'precio', pd.precio_unitario, 'precio_costo', pd.costo_unitario
        ) ORDER BY pd.id) AS productos
        FROM pedido_detalle pd LEFT JOIN producto p ON p.id = pd.producto_id
        WHERE pd.pedido_id = pe.id
    ) details ON true
`;

module.exports = (db) => ({
    async obtenerPedido(id) {
        return (await db.query(`SELECT pe.*, COALESCE(details.productos, '[]'::json) AS productos FROM pedido pe ${productsJoin} WHERE pe.id = $1;`, [id])).rows[0] || null;
    },
    async crearPedido(data) {
        return (await db.query(`
            INSERT INTO pedido (codigo_pedido, cliente_nombre, cliente_telefono, tipo_entrega, direccion_entrega,
                metodo_pago, subtotal, descuento_porcentaje, descuento_monto, monto, fecha, notas)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id;
        `, [data.codigo_pedido, data.cliente_nombre, data.cliente_telefono, data.tipo_entrega, data.direccion_entrega,
            data.metodo_pago, data.subtotal, data.descuento_porcentaje, data.descuento_monto, data.monto, data.fecha, data.notas])).rows[0];
    },
    async insertarDetalles(pedidoId, ids, cantidades, precios, costos) {
        await db.query(`
            INSERT INTO pedido_detalle (pedido_id, producto_id, cantidad, precio_unitario, costo_unitario)
            SELECT $1, producto_id, cantidad, precio_unitario, costo_unitario
            FROM unnest($2::int[], $3::int[], $4::numeric[], $5::numeric[])
                AS detalle(producto_id, cantidad, precio_unitario, costo_unitario);
        `, [pedidoId, ids, cantidades, precios, costos]);
    },
    async listarPedidos({ desde, hasta, estado, tipo_entrega, search, page, limit }) {
        const f = createFilters(['pe.fecha BETWEEN $1::date AND $2::date'], [desde, hasta]);
        if (estado && estado !== 'todos') f.add('pe.estado = ?', estado);
        if (tipo_entrega && tipo_entrega !== 'todos') f.add('pe.tipo_entrega = ?', tipo_entrega);
        if (search) f.add("(LOWER(pe.codigo_pedido) LIKE ? OR LOWER(pe.cliente_nombre) LIKE ? OR LOWER(COALESCE(pe.cliente_telefono,'')) LIKE ?)", `%${search.toLowerCase()}%`);
        const { rows: summary } = await db.query(`
            SELECT COUNT(*)::int AS cantidad, COALESCE(SUM(monto), 0) AS total,
                   COUNT(*) FILTER (WHERE estado = 'Pendiente')::int AS pendientes,
                   COUNT(*) FILTER (WHERE estado = 'Preparado')::int AS preparados,
                   COUNT(*) FILTER (WHERE estado = 'Entregado')::int AS entregados
            FROM pedido pe ${f.where};
        `, f.values);
        const values = [...f.values, limit, (page - 1) * limit];
        const { rows } = await db.query(`
            WITH pagina AS (
                SELECT pe.* FROM pedido pe ${f.where} ORDER BY pe.fecha DESC, pe.id DESC
                LIMIT $${values.length - 1} OFFSET $${values.length}
            )
            SELECT pe.*, COALESCE(details.productos, '[]'::json) AS productos
            FROM pagina pe ${productsJoin} ORDER BY pe.fecha DESC, pe.id DESC;
        `, values);
        return { rows, summary: summary[0] };
    },
    async bloquearPedido(id) {
        return (await db.query('SELECT * FROM pedido WHERE id = $1 FOR UPDATE;', [id])).rows[0] || null;
    },
    async actualizarEstado(id, estado, ventaId) {
        if (ventaId === undefined) {
            await db.query('UPDATE pedido SET estado = $2, actualizado_en = NOW() WHERE id = $1;', [id, estado]);
        } else {
            await db.query('UPDATE pedido SET estado = $2, venta_id = $3, actualizado_en = NOW() WHERE id = $1;', [id, estado, ventaId]);
        }
    },
    async obtenerDetallesParaEntrega(id) {
        return (await db.query(`
            SELECT pd.producto_id, pd.cantidad, pd.precio_unitario, pd.costo_unitario, p.name, p.stock
            FROM pedido_detalle pd JOIN producto p ON p.id = pd.producto_id
            WHERE pd.pedido_id = $1 ORDER BY p.id FOR UPDATE OF p;
        `, [id])).rows;
    }
});
