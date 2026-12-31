const { buildUpdate, createFilters } = require('./queryHelpers');
const fields = ['categoria', 'descripcion', 'monto', 'fecha', 'proveedor', 'comprobante', 'notas'];

module.exports = (db) => ({
    async crearGasto(data) {
        return (await db.query(`INSERT INTO gasto (${fields.join(', ')}) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *;`, fields.map((field) => data[field] ?? null))).rows[0];
    },
    async listarGastos({ desde, hasta, categoria, search, page, limit }) {
        const filters = createFilters(['fecha BETWEEN $1 AND $2'], [desde, hasta]);
        if (categoria && categoria !== 'todas') filters.add('categoria = ?', categoria);
        if (search) filters.add("(LOWER(descripcion) LIKE ? OR LOWER(COALESCE(proveedor, '')) LIKE ? OR LOWER(COALESCE(comprobante, '')) LIKE ?)", `%${search.toLowerCase()}%`);
        const { rows: summary } = await db.query(`SELECT COUNT(*)::int AS total_items, COALESCE(SUM(monto), 0) AS total_monto FROM gasto ${filters.where};`, filters.values);
        const values = [...filters.values, limit, (page - 1) * limit];
        const { rows } = await db.query(`SELECT * FROM gasto ${filters.where} ORDER BY fecha DESC, id DESC LIMIT $${values.length - 1} OFFSET $${values.length};`, values);
        return { rows, summary: summary[0] };
    },
    async actualizarGasto(id, data) {
        const { set, values } = buildUpdate(data, fields, [id]);
        if (!set.length) return (await db.query('SELECT * FROM gasto WHERE id = $1;', [id])).rows[0] || null;
        return (await db.query(`UPDATE gasto SET ${set.join(', ')}, actualizado_en = NOW() WHERE id = $1 RETURNING *;`, values)).rows[0] || null;
    },
    async eliminarGasto(id) {
        return (await db.query('DELETE FROM gasto WHERE id = $1 RETURNING *;', [id])).rows[0] || null;
    }
});
