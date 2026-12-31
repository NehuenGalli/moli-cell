const { createFilters } = require('./queryHelpers');

const productsJoin = `
    LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object(
            'producto_id', p.id, 'name', p.name, 'img_url', p.img_url, 'precio', vd.precio_unitario,
            'precio_costo', vd.costo_unitario, 'cantidad', vd.cantidad
        ) ORDER BY vd.id) AS productos
        FROM venta_detalle vd JOIN producto p ON p.id = vd.producto_id
        WHERE vd.venta_id = v.id
    ) details ON true
`;

module.exports = (db) => ({
    async crearVenta(data) {
        const { rows } = await db.query(`
            INSERT INTO venta (codigo_venta, monto, subtotal, descuento_porcentaje, descuento_monto, metodo_pago)
            VALUES ($1,$2,$3,$4,$5,$6) RETURNING *;
        `, [data.codigo_venta, data.monto, data.subtotal, data.descuento_porcentaje, data.descuento_monto, data.metodo_pago]);
        return rows[0];
    },
    async insertarDetalles(ventaId, ids, cantidades, precios, costos) {
        await db.query(`
            INSERT INTO venta_detalle (venta_id, producto_id, cantidad, precio_unitario, costo_unitario)
            SELECT $1, producto_id, cantidad, precio_unitario, costo_unitario
            FROM unnest($2::int[], $3::int[], $4::numeric[], $5::numeric[])
                AS detalle(producto_id, cantidad, precio_unitario, costo_unitario);
        `, [ventaId, ids, cantidades, precios, costos]);
    },
    async copiarDetallesPedido(ventaId, pedidoId) {
        await db.query(`
            INSERT INTO venta_detalle (venta_id, producto_id, cantidad, precio_unitario, costo_unitario)
            SELECT $1, producto_id, cantidad, precio_unitario, costo_unitario FROM pedido_detalle WHERE pedido_id = $2;
        `, [ventaId, pedidoId]);
    },
    async obtenerVentas({ filtro, fecha, metodo_pago, tipo, min_monto, max_monto, search, page, limit }) {
        const f = createFilters();
        if (fecha) f.add('v.fecha = ?', fecha);
        else if (filtro === 'semana') f.conditions.push("v.fecha >= CURRENT_DATE - INTERVAL '7 days'");
        else if (filtro === 'mes') f.conditions.push("v.fecha >= CURRENT_DATE - INTERVAL '30 days'");
        if (metodo_pago && metodo_pago !== 'todos') f.add('LOWER(v.metodo_pago) = LOWER(?)', metodo_pago);
        if (tipo === 'libre') f.conditions.push('NOT EXISTS (SELECT 1 FROM venta_detalle d WHERE d.venta_id = v.id)');
        else if (tipo === 'productos') f.conditions.push('EXISTS (SELECT 1 FROM venta_detalle d WHERE d.venta_id = v.id)');
        if (min_monto !== undefined) f.add('v.monto >= ?', min_monto);
        if (max_monto !== undefined) f.add('v.monto <= ?', max_monto);
        if (search) f.add(`(LOWER(v.codigo_venta) LIKE ? OR LOWER(v.metodo_pago) LIKE ? OR v.id::text LIKE ? OR EXISTS (
            SELECT 1 FROM venta_detalle d JOIN producto p ON p.id = d.producto_id
            WHERE d.venta_id = v.id AND LOWER(p.name) LIKE ?))`, `%${search.toLowerCase()}%`);
        const { rows: counts } = await db.query(`SELECT COUNT(*)::int AS total FROM venta v ${f.where};`, f.values);
        const { rows: summary } = await db.query(`
            WITH mes AS MATERIALIZED (
                SELECT id, monto FROM venta
                WHERE fecha >= DATE_TRUNC('month', CURRENT_DATE)::date
                  AND fecha < (DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month')::date
            )
            SELECT COALESCE(SUM(monto), 0) AS total_recaudado, COUNT(*)::int AS total_ventas,
                   COALESCE((SELECT SUM(vd.cantidad)::int FROM venta_detalle vd JOIN mes ON mes.id = vd.venta_id), 0) AS productos_vendidos
            FROM mes;
        `);
        const values = [...f.values, limit, (page - 1) * limit];
        const { rows } = await db.query(`
            WITH pagina AS (
                SELECT v.* FROM venta v ${f.where} ORDER BY v.creado_en DESC, v.id DESC
                LIMIT $${values.length - 1} OFFSET $${values.length}
            )
            SELECT v.*, COALESCE(details.productos, '[]'::json) AS productos
            FROM pagina v ${productsJoin} ORDER BY v.creado_en DESC, v.id DESC;
        `, values);
        return { rows, totalItems: counts[0].total, summary: summary[0] };
    },
    async obtenerVentaPorId(id) {
        return (await db.query(`SELECT v.*, COALESCE(details.productos, '[]'::json) AS productos FROM venta v ${productsJoin} WHERE v.id = $1;`, [id])).rows[0] || null;
    },
    async bloquearVenta(id) {
        return (await db.query('SELECT id FROM venta WHERE id = $1 FOR UPDATE;', [id])).rows[0] || null;
    },
    async obtenerDetalles(id) {
        return (await db.query('SELECT producto_id, cantidad FROM venta_detalle WHERE venta_id = $1 ORDER BY producto_id;', [id])).rows;
    },
    async eliminarVenta(id) {
        return (await db.query('DELETE FROM venta WHERE id = $1 RETURNING *;', [id])).rows[0] || null;
    }
});
