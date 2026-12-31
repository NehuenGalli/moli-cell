module.exports = (db) => ({
    async obtenerResumen() {
        const { rows } = await db.query(`
            WITH productos_resumen AS (
                SELECT COUNT(*)::int AS productos_activos,
                       COUNT(*) FILTER (WHERE stock < 10)::int AS productos_stock_bajo
                FROM producto WHERE activo = true
            ), ventas_hoy AS (
                SELECT COUNT(*)::int AS cantidad, COALESCE(SUM(monto), 0) AS monto
                FROM venta WHERE fecha = CURRENT_DATE
            ), stock_bajo AS (
                SELECT id, name, stock, img_url FROM producto
                WHERE activo = true AND stock < 10
                ORDER BY stock ASC, id DESC LIMIT 5
            ), reparaciones_recientes AS (
                SELECT id, codigo_seguimiento, cliente_nombre, dispositivo, estado, creado_en
                FROM servicio_tecnico ORDER BY creado_en DESC, id DESC LIMIT 5
            )
            SELECT pr.productos_activos, pr.productos_stock_bajo,
                   COALESCE((
                       SELECT json_agg(p ORDER BY p.stock ASC, p.id DESC)
                       FROM (
                           SELECT sb.*, COALESCE((
                               SELECT json_agg(json_build_object('id', c.id, 'name', c.name) ORDER BY c.id)
                               FROM producto_categoria pc JOIN categoria c ON c.id = pc.categoria_id
                               WHERE pc.producto_id = sb.id
                           ), '[]'::json) AS categorias
                           FROM stock_bajo sb
                       ) p
                   ), '[]'::json) AS alertas_stock,
                   (SELECT COUNT(*)::int FROM servicio_tecnico WHERE estado <> 'Entregado') AS reparaciones_activas,
                   COALESCE((SELECT json_agg(r ORDER BY r.creado_en DESC, r.id DESC) FROM reparaciones_recientes r), '[]'::json) AS reparaciones_recientes,
                   (SELECT COUNT(*)::int FROM venta) AS ventas_totales,
                   vh.cantidad AS ventas_hoy_cantidad, vh.monto AS ventas_hoy_monto,
                   (SELECT COUNT(*)::int FROM pedido WHERE estado <> 'Entregado') AS pedidos_pendientes
            FROM productos_resumen pr CROSS JOIN ventas_hoy vh;
        `);
        return rows[0];
    }
});
