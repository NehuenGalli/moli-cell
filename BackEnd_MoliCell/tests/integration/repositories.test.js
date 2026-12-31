const pool = require('../../src/config/db');
const createDebtRepository = require('../../src/repositories/deuda.repository');
const { deudaService } = require('../../src/container');
const fs = require('node:fs');
const path = require('node:path');

describe('consultas de deudas e índices', () => {
    const params = { estado: 'todas', origen: 'todos', page: 1, limit: 1 };
    let first, second;
    beforeAll(async () => {
        const create = (nombre, origen, monto) => deudaService.crearDeuda({ persona_nombre: nombre, concepto: 'Resumen filtrado', origen, monto_total: monto, fecha: '2034-01-10' });
        first = await create('Filtro Uno', 'Venta', 100);
        second = await create('Filtro Dos', 'Servicio', 200);
        const third = await create('Filtro Tres', 'Venta', 300);
        await deudaService.registrarPago(first.id, { monto: 40, fecha: '2034-01-11' });
        await deudaService.registrarPago(third.id, { monto: 300, fecha: '2034-01-11' });
    });

    test('resumen y página usan una sola consulta y resumen abarca todas las coincidencias', async () => {
        const db = { query: jest.fn((...args) => pool.query(...args)) };
        const result = await createDebtRepository(db).listarDeudas({ ...params, estado: 'activas', search: 'Filtro' });
        expect(db.query).toHaveBeenCalledTimes(1);
        expect(result).toMatchObject({ cantidad: 2, total_original: '300.00', total_cobrado: '40.00', total_pendiente: '260.00' });
        expect(result.deudas).toHaveLength(1);
        expect(result.deudas[0].id).toBe(second.id);
        expect(result.deudas[0].fecha).toBeInstanceOf(Date);
    });

    test('combina búsqueda, origen y estado sin contaminar los totales', async () => {
        const result = await deudaService.listarDeudas({ ...params, search: 'Filtro', origen: 'Venta', estado: 'Parcial' });
        expect(result.resumen).toEqual({ cantidad: 1, total_original: 100, total_cobrado: 40, total_pendiente: 60 });
        expect(result.deudas.map((debt) => debt.id)).toEqual([first.id]);
    });

    test('página fuera de rango conserva resumen y metadata', async () => {
        const result = await deudaService.listarDeudas({ ...params, search: 'Filtro', page: 99 });
        expect(result.deudas).toEqual([]);
        expect(result.resumen).toMatchObject({ cantidad: 3, total_original: 600, total_cobrado: 340, total_pendiente: 260 });
        expect(result.pagination).toEqual({ totalItems: 3, totalPages: 3, currentPage: 99, limit: 1 });
    });

    test('sin coincidencias devuelve lista y resumen vacíos', async () => {
        const result = await deudaService.listarDeudas({ ...params, search: 'Inexistente' });
        expect(result.deudas).toEqual([]);
        expect(result.resumen).toEqual({ cantidad: 0, total_original: 0, total_cobrado: 0, total_pendiente: 0 });
        expect(result.pagination.totalPages).toBe(1);
    });

    test('listado y detalle conservan tipos de fechas y valores financieros', async () => {
        const list = await deudaService.listarDeudas({ ...params, search: 'Filtro Uno' });
        const detail = await deudaService.obtenerDeuda(first.id);
        expect(list.deudas[0].fecha).toEqual(detail.fecha);
        expect(list.deudas[0].creado_en).toEqual(detail.creado_en);
        expect(list.deudas[0].monto_pagado).toBe(detail.monto_pagado);
    });

    test('detalle y pagos se leen en una sola consulta conservando fechas nativas', async () => {
        const db = { query: jest.fn((...args) => pool.query(...args)) };
        const result = await createDebtRepository(db).obtenerDeuda(first.id);
        expect(db.query).toHaveBeenCalledTimes(1);
        expect(result.monto_pagado).toBe('40.00');
        expect(result.pagos).toHaveLength(1);
        expect(result.pagos[0].fecha).toBeInstanceOf(Date);
        expect(result.pagos[0].creado_en).toBeInstanceOf(Date);
        expect(result).not.toHaveProperty('pago_id');
    });

    test('init.sql crea los índices canónicos sin duplicados históricos', async () => {
        const { rows } = await pool.query('SELECT indexname FROM pg_indexes WHERE schemaname = current_schema();');
        const names = rows.map((row) => row.indexname);
        const schema = fs.readFileSync(path.join(__dirname, '../../src/config/init.sql'), 'utf8');
        const canonical = [...schema.matchAll(/^CREATE INDEX (\w+)/gm)].map((match) => match[1]);
        expect(names).toEqual(expect.arrayContaining(canonical));
        expect(names).not.toContain('idx_producto_categoria_composite');
        expect(names).not.toContain('idx_venta_detalle_venta_id');
        expect(names).not.toContain('idx_pedido_detalle_pedido');
    });
});
