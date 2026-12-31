const { buildUpdate, createFilters } = require('./queryHelpers');
const fields = ['name', 'descripcion', 'precio', 'precio_costo', 'descuento', 'descuento_precio', 'destacado', 'stock', 'activo', 'img_url', 'imagenes', 'marca_id', 'especificaciones'];
const effectivePrice = 'CASE WHEN p.descuento AND p.descuento_precio IS NOT NULL THEN p.descuento_precio ELSE p.precio END';
const sortOrders = {
    recent: 'p.id DESC',
    featured: 'p.destacado DESC, p.descuento DESC, p.id DESC',
    'price-asc': `${effectivePrice} ASC, p.id DESC`,
    'price-desc': `${effectivePrice} DESC, p.id DESC`,
    'name-asc': 'p.name ASC, p.id DESC'
};

const productFilters = (options) => {
    const f = createFilters();
    if (options.activo !== undefined) f.add('p.activo = ?', options.activo);
    if (options.conStock) f.conditions.push('p.stock > 0');
    if (options.q) f.add(`(p.name ILIKE ? OR p.descripcion ILIKE ? OR m.name ILIKE ?
        OR EXISTS (SELECT 1 FROM producto_categoria pc_search JOIN categoria c_search ON c_search.id = pc_search.categoria_id
                   WHERE pc_search.producto_id = p.id AND c_search.name ILIKE ?))`, `%${options.q}%`);
    if (options.conDescuento) f.conditions.push('p.descuento = true');
    // Mismo umbral que el dashboard (stock < 10).
    if (options.stockBajo) f.conditions.push('p.stock < 10');
    if (options.destacado) f.conditions.push('p.destacado = true');
    if (options.categoriaIds?.length) f.add('EXISTS (SELECT 1 FROM producto_categoria pc WHERE pc.producto_id = p.id AND pc.categoria_id = ANY(?::int[]))', options.categoriaIds);
    if (options.marcaIds?.length) f.add('p.marca_id = ANY(?::int[])', options.marcaIds);
    if (options.categorias?.length) f.add(`(EXISTS (
        SELECT 1 FROM producto_categoria pc_filter JOIN categoria c_filter ON c_filter.id = pc_filter.categoria_id
        WHERE pc_filter.producto_id = p.id AND LOWER(c_filter.name) = ANY(?::text[])
    ) OR ('general' = ANY(?::text[]) AND NOT EXISTS (SELECT 1 FROM producto_categoria pc_none WHERE pc_none.producto_id = p.id)))`, options.categorias.map((name) => name.toLowerCase()));
    if (options.marcas?.length) f.add("LOWER(COALESCE(m.name, 'Otras')) = ANY(?::text[])", options.marcas.map((name) => name.toLowerCase()));
    if (options.precioMax !== undefined) f.add(`${effectivePrice} <= ?`, options.precioMax);
    if (options.excluirId) f.add('p.id <> ?', options.excluirId);
    return f;
};

const categoriesJoin = `
    LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object('id', c.id, 'name', c.name) ORDER BY c.id) AS categorias
        FROM producto_categoria pc JOIN categoria c ON c.id = pc.categoria_id
        WHERE pc.producto_id = p.id
    ) cats ON true
`;

module.exports = (db) => ({
    async listarIdsPublicos() {
        const { rows } = await db.query('SELECT id FROM producto WHERE activo = true AND stock > 0 ORDER BY id;');
        return rows.map((row) => row.id);
    },
    async crearProducto(data) {
        const placeholders = fields.map((_, i) => `$${i + 1}`).join(', ');
        return (await db.query(`INSERT INTO producto (${fields.join(', ')}) VALUES (${placeholders}) RETURNING id;`, fields.map((field) => data[field] ?? null))).rows[0];
    },
    async bloquearProducto(id) {
        return (await db.query('SELECT id FROM producto WHERE id = $1 FOR UPDATE;', [id])).rows[0] || null;
    },
    async actualizarProducto(id, data) {
        const { set, values } = buildUpdate(data, fields, [id]);
        if (set.length) await db.query(`UPDATE producto SET ${set.join(', ')} WHERE id = $1;`, values);
    },
    async reemplazarCategorias(id, categorias) {
        await db.query('DELETE FROM producto_categoria WHERE producto_id = $1;', [id]);
        if (categorias.length) await db.query('INSERT INTO producto_categoria (producto_id, categoria_id) SELECT $1, unnest($2::int[]);', [id, categorias]);
    },
    async cambiarActivo(id, activo) {
        return (await db.query('UPDATE producto SET activo = $2 WHERE id = $1 RETURNING *;', [id, activo])).rows[0] || null;
    },
    async contarProductos(options) {
        const f = productFilters(options);
        return (await db.query(`SELECT COUNT(*)::int AS total FROM producto p LEFT JOIN marca m ON m.id = p.marca_id ${f.where};`, f.values)).rows[0].total;
    },
    async listarProductos(options) {
        const f = productFilters(options);
        const values = [...f.values, options.limit, options.offset || 0];
        const order = sortOrders[options.orden] || sortOrders.recent;
        const { rows } = await db.query(`
            WITH pagina AS (
                SELECT p.*, m.name AS marca FROM producto p LEFT JOIN marca m ON m.id = p.marca_id
                ${f.where} ORDER BY ${order} LIMIT $${values.length - 1} OFFSET $${values.length}
            )
            SELECT p.*, COALESCE(cats.categorias, '[]'::json) AS categorias
            FROM pagina p ${categoriesJoin} ORDER BY ${order};
        `, values);
        return rows;
    },
    async obtenerFacetasCatalogo() {
        const { rows } = await db.query(`
            WITH disponibles AS MATERIALIZED (
                SELECT id, marca_id FROM producto WHERE activo = true AND stock > 0
            ), categorias AS (
                SELECT COALESCE(c.name, 'General') AS name, COUNT(DISTINCT p.id)::int AS count
                FROM disponibles p LEFT JOIN producto_categoria pc ON pc.producto_id = p.id
                LEFT JOIN categoria c ON c.id = pc.categoria_id GROUP BY COALESCE(c.name, 'General')
            ), marcas AS (
                SELECT COALESCE(m.name, 'Otras') AS name, COUNT(*)::int AS count
                FROM disponibles p LEFT JOIN marca m ON m.id = p.marca_id GROUP BY COALESCE(m.name, 'Otras')
            )
            SELECT COALESCE((SELECT json_agg(c ORDER BY c.name) FROM categorias c), '[]'::json) AS categorias,
                   COALESCE((SELECT json_agg(m ORDER BY m.name) FROM marcas m), '[]'::json) AS marcas;
        `);
        return rows[0];
    },
    async obtenerProductoPorId(id, soloActivos = false) {
        const { rows } = await db.query(`
            SELECT p.*, m.name AS marca, COALESCE(cats.categorias, '[]'::json) AS categorias
            FROM producto p LEFT JOIN marca m ON m.id = p.marca_id ${categoriesJoin}
            WHERE p.id = $1 ${soloActivos ? 'AND p.activo = true' : ''};
        `, [id]);
        return rows[0] || null;
    },
    async obtenerProductosParaOperacion(ids, bloquear = false) {
        const { rows } = await db.query(`
            SELECT id, name, precio, precio_costo, descuento, descuento_precio, stock, activo
            FROM producto WHERE id = ANY($1::int[]) ORDER BY id ${bloquear ? 'FOR UPDATE' : ''};
        `, [ids]);
        return rows;
    },
    async ajustarStock(ids, cantidades, signo) {
        const result = await db.query(`
            UPDATE producto p SET stock = p.stock + item.cantidad * $3::int
            FROM unnest($1::int[], $2::int[]) AS item(producto_id, cantidad)
            WHERE p.id = item.producto_id;
        `, [ids, cantidades, signo]);
        return result.rowCount;
    }
});
