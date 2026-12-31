const { buildUpdate, createFilters } = require('./queryHelpers');
const fields = ['persona_nombre', 'telefono', 'concepto', 'origen', 'referencia', 'monto_total', 'fecha', 'vencimiento', 'notas', 'estado'];

module.exports = (db) => ({
    async crearDeuda(data) {
        const { rows } = await db.query(`
            INSERT INTO deuda (persona_nombre, telefono, concepto, origen, referencia, monto_total, fecha, vencimiento, notas)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *, 0::numeric AS monto_pagado;
        `, fields.slice(0, -1).map((field) => data[field] ?? null));
        return rows[0];
    },
    async listarDeudas({ estado, origen, search, page, limit }) {
        const filters = createFilters();
        if (estado === 'activas') filters.conditions.push("d.estado <> 'Pagada'");
        else if (estado && estado !== 'todas') filters.add('d.estado = ?', estado);
        if (origen && origen !== 'todos') filters.add('d.origen = ?', origen);
        if (search) filters.add(`(LOWER(d.persona_nombre) LIKE ? OR LOWER(d.concepto) LIKE ? OR LOWER(COALESCE(d.telefono,'')) LIKE ? OR LOWER(COALESCE(d.referencia,'')) LIKE ?)`, `%${search.toLowerCase()}%`);
        const values = [...filters.values, limit, (page - 1) * limit];
        // Un único snapshot para listado y resumen. Sólo se agregan pagos de las
        // deudas filtradas; los campos de detalle se cargan después de paginar.
        const { rows } = await db.query(`
            WITH filtradas AS MATERIALIZED (
                SELECT d.id, d.fecha, d.monto_total FROM deuda d ${filters.where}
            ), pagos_filtrados AS (
                SELECT dp.deuda_id, SUM(dp.monto) AS monto_pagado
                FROM deuda_pago dp JOIN filtradas f ON f.id = dp.deuda_id
                GROUP BY dp.deuda_id
            ), saldos AS MATERIALIZED (
                SELECT f.*, COALESCE(p.monto_pagado, 0) AS monto_pagado
                FROM filtradas f LEFT JOIN pagos_filtrados p ON p.deuda_id = f.id
            ), pagina AS (
                SELECT id, monto_pagado FROM saldos ORDER BY fecha DESC, id DESC
                LIMIT $${values.length - 1} OFFSET $${values.length}
            ), resumen AS (
                SELECT COUNT(*)::int AS cantidad,
                   COALESCE(SUM(monto_total), 0) AS total_original,
                   COALESCE(SUM(monto_pagado), 0) AS total_cobrado,
                   COALESCE(SUM(GREATEST(monto_total - monto_pagado, 0)), 0) AS total_pendiente
                FROM saldos
            )
            SELECT r.*, d.*, p.monto_pagado FROM resumen r
            LEFT JOIN pagina p ON true LEFT JOIN deuda d ON d.id = p.id
            ORDER BY d.fecha DESC, d.id DESC;
        `, values);
        const { cantidad, total_original, total_cobrado, total_pendiente } = rows[0];
        return {
            cantidad, total_original, total_cobrado, total_pendiente,
            deudas: rows.filter((row) => row.id !== null).map(({ cantidad, total_original, total_cobrado, total_pendiente, ...deuda }) => deuda)
        };
    },
    async obtenerDeuda(id) {
        const { rows } = await db.query(`
            SELECT d.*, COALESCE(SUM(dp.monto) OVER (), 0) AS monto_pagado,
                   dp.id AS pago_id, dp.deuda_id AS pago_deuda_id, dp.monto AS pago_monto,
                   dp.fecha AS pago_fecha, dp.notas AS pago_notas, dp.creado_en AS pago_creado_en
            FROM deuda d LEFT JOIN deuda_pago dp ON dp.deuda_id = d.id
            WHERE d.id = $1 ORDER BY dp.fecha DESC, dp.id DESC;
        `, [id]);
        if (!rows[0]) return null;
        const { pago_id, pago_deuda_id, pago_monto, pago_fecha, pago_notas, pago_creado_en, ...deuda } = rows[0];
        return {
            ...deuda,
            pagos: rows.filter((row) => row.pago_id !== null).map((row) => ({
                id: row.pago_id, deuda_id: row.pago_deuda_id, monto: row.pago_monto,
                fecha: row.pago_fecha, notas: row.pago_notas, creado_en: row.pago_creado_en
            }))
        };
    },
    async bloquearDeuda(id) {
        return (await db.query('SELECT id, monto_total, estado FROM deuda WHERE id = $1 FOR UPDATE;', [id])).rows[0] || null;
    },
    async obtenerMontoPagado(id) {
        const { rows } = await db.query('SELECT COALESCE(SUM(monto), 0) AS monto_pagado FROM deuda_pago WHERE deuda_id = $1;', [id]);
        return rows[0].monto_pagado;
    },
    async actualizarDeuda(id, data) {
        const { set, values } = buildUpdate(data, fields, [id]);
        if (!set.length) return;
        await db.query(`UPDATE deuda SET ${set.join(', ')}, actualizado_en = NOW() WHERE id = $1;`, values);
    },
    async registrarPago(id, { monto, fecha, notas }) {
        return (await db.query('INSERT INTO deuda_pago (deuda_id, monto, fecha, notas) VALUES ($1,$2,$3,$4) RETURNING *;', [id, monto, fecha, notas ?? null])).rows[0];
    },
    async eliminarPago(deudaId, pagoId) {
        return (await db.query('DELETE FROM deuda_pago WHERE id = $1 AND deuda_id = $2 RETURNING *;', [pagoId, deudaId])).rows[0] || null;
    },
    async eliminarDeuda(id) {
        return (await db.query('DELETE FROM deuda WHERE id = $1 RETURNING *;', [id])).rows[0] || null;
    }
});
