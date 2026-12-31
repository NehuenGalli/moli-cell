const { buildUpdate, createFilters } = require('./queryHelpers');
const fields = ['cliente_nombre', 'cliente_telefono', 'dispositivo', 'falla_descripcion', 'presupuesto_estimado', 'estado'];

module.exports = (db) => ({
    async crearServicioTecnico(data) {
        return (await db.query(`
            INSERT INTO servicio_tecnico (codigo_seguimiento, cliente_nombre, cliente_telefono, dispositivo, falla_descripcion, presupuesto_estimado, estado, fecha_reconocimiento)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *;
        `, [data.codigo_seguimiento, ...fields.map((field) => data[field] ?? null), data.fecha_reconocimiento])).rows[0];
    },
    async actualizarServicioTecnico(id, data) {
        const { set, values } = buildUpdate(data, fields, [id]);
        if (data.fecha_reconocimiento) {
            values.push(data.fecha_reconocimiento);
            set.push(`fecha_reconocimiento = COALESCE(fecha_reconocimiento, $${values.length})`);
        }
        if (!set.length) return this.obtenerServicioTecnicoPorId(id);
        return (await db.query(`UPDATE servicio_tecnico SET ${set.join(', ')} WHERE id = $1 RETURNING *;`, values)).rows[0] || null;
    },
    async eliminarServicioTecnico(id) {
        return (await db.query('DELETE FROM servicio_tecnico WHERE id = $1 RETURNING *;', [id])).rows[0] || null;
    },
    async obtenerServiciosTecnicos({ search, estado, page, limit }) {
        const filters = createFilters();
        if (search) filters.add('(LOWER(st.codigo_seguimiento) LIKE ? OR LOWER(st.cliente_nombre) LIKE ? OR LOWER(st.dispositivo) LIKE ? OR st.cliente_telefono LIKE ?)', `%${search.toLowerCase()}%`);
        // Cantidad por estado con la misma búsqueda, para los chips del panel.
        const { rows: porEstado } = await db.query(`SELECT st.estado, COUNT(*)::int AS total FROM servicio_tecnico st ${filters.where} GROUP BY st.estado;`, filters.values);
        // 'activos' = todo lo que todavía no se entregó.
        if (estado === 'activos') filters.add('st.estado <> ?', 'Entregado');
        else if (estado && estado !== 'todos') filters.add('st.estado = ?', estado);
        const { rows: counts } = await db.query(`SELECT COUNT(*)::int AS total FROM servicio_tecnico st ${filters.where};`, filters.values);
        const values = [...filters.values, limit, (page - 1) * limit];
        const { rows } = await db.query(`SELECT st.* FROM servicio_tecnico st ${filters.where} ORDER BY st.creado_en DESC, st.id DESC LIMIT $${values.length - 1} OFFSET $${values.length};`, values);
        const conteos = Object.fromEntries(porEstado.map((row) => [row.estado, row.total]));
        return { rows, totalItems: counts[0].total, conteos };
    },
    async obtenerServicioTecnicoPorId(id) {
        return (await db.query('SELECT * FROM servicio_tecnico WHERE id = $1;', [id])).rows[0] || null;
    },
    async obtenerServicioTecnicoPorCodigo(codigo) {
        return (await db.query('SELECT * FROM servicio_tecnico WHERE UPPER(codigo_seguimiento) = UPPER($1);', [codigo])).rows[0] || null;
    }
});
