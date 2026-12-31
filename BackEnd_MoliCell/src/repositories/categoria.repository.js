module.exports = (db) => ({
    async crearCategoria({ name }) {
        return (await db.query('INSERT INTO categoria (name) VALUES ($1) RETURNING *;', [name])).rows[0];
    },
    async obtenerCategorias() { return (await db.query('SELECT * FROM categoria ORDER BY id;')).rows; },
    async contarProductosActivos(id) {
        const { rows } = await db.query(`
            SELECT COUNT(*)::int AS cantidad FROM producto_categoria pc
            JOIN producto p ON p.id = pc.producto_id
            WHERE pc.categoria_id = $1 AND p.activo = true;
        `, [id]);
        return rows[0].cantidad;
    },
    async eliminarCategoria(id) {
        return (await db.query('DELETE FROM categoria WHERE id = $1 RETURNING *;', [id])).rows[0] || null;
    },
    async actualizarCategoria(id, { name }) {
        return (await db.query('UPDATE categoria SET name = $2 WHERE id = $1 RETURNING *;', [id, name])).rows[0] || null;
    }
});
