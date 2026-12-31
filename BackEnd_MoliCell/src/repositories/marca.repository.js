module.exports = (db) => ({
    async crearMarca({ name }) {
        return (await db.query('INSERT INTO marca (name) VALUES ($1) RETURNING *;', [name])).rows[0];
    },
    async obtenerMarcas() { return (await db.query('SELECT * FROM marca ORDER BY id;')).rows; },
    async contarProductosActivos(id) {
        const { rows } = await db.query('SELECT COUNT(*)::int AS cantidad FROM producto WHERE marca_id = $1 AND activo = true;', [id]);
        return rows[0].cantidad;
    },
    async eliminarMarca(id) {
        return (await db.query('DELETE FROM marca WHERE id = $1 RETURNING *;', [id])).rows[0] || null;
    },
    async actualizarMarca(id, { name }) {
        return (await db.query('UPDATE marca SET name = $2 WHERE id = $1 RETURNING *;', [id, name])).rows[0] || null;
    }
});
