const request = require('supertest');
const app = require('../../index');
const pool = require('../../src/config/db');
const { loginComoAdmin, crearMarcaAux, crearProductoAux, crearServicioAux } = require('../helpers');
require('../setup');

describe('GET /dashboard/resumen', () => {
    it('consolida métricas en una sola respuesta acotada', async () => {
        const token = await loginComoAdmin();
        const marca = await crearMarcaAux(token, 'Dashboard');
        await crearProductoAux(token, marca.id, { name: 'Stock bajo', stock: 2 });
        await crearServicioAux(token, { dispositivo: 'Equipo dashboard' });

        const res = await request(app)
            .get('/dashboard/resumen')
            .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.data.productos_activos).toBeGreaterThanOrEqual(1);
        expect(res.body.data.productos_stock_bajo).toBeGreaterThanOrEqual(1);
        expect(res.body.data.alertas_stock.length).toBeLessThanOrEqual(5);
        expect(res.body.data.reparaciones_recientes.length).toBeLessThanOrEqual(5);
        expect(res.body.data).toEqual(expect.objectContaining({
            ventas_hoy_cantidad: expect.any(Number),
            pedidos_pendientes: expect.any(Number)
        }));
        expect(Number(res.body.data.ventas_hoy_monto)).not.toBeNaN();
        expect(res.body.data).toHaveProperty('ventas_totales');
    });

    it('requiere autenticación', async () => {
        expect((await request(app).get('/dashboard/resumen')).status).toBe(401);
    });

    it('cuenta ventas del día y limita alertas y recientes con desempate estable', async () => {
        const token = await loginComoAdmin();
        const before = (await request(app).get('/dashboard/resumen').set('Authorization', `Bearer ${token}`)).body.data;
        await pool.query(`
            INSERT INTO producto (name, precio, stock, activo)
            SELECT 'Alerta ' || n, 100, n, true FROM generate_series(0, 6) n;
        `);
        await pool.query("INSERT INTO producto (name, precio, stock, activo) VALUES ('Inactivo', 100, 0, false);");
        await pool.query(`
            INSERT INTO venta (monto, subtotal, metodo_pago, fecha)
            VALUES (100,100,'Tarjeta',CURRENT_DATE),(40,40,'Tarjeta',CURRENT_DATE),(20,20,'Tarjeta',CURRENT_DATE - 1);
        `);
        const repairs = await pool.query(`
            INSERT INTO servicio_tecnico (codigo_seguimiento, dispositivo, estado, creado_en)
            SELECT 'DASH-' || n, 'Reciente ' || n, 'Pendiente', '2040-01-01T12:00:00Z'::timestamptz
            FROM generate_series(1, 7) n RETURNING id;
        `);
        const result = (await request(app).get('/dashboard/resumen').set('Authorization', `Bearer ${token}`)).body.data;
        expect(result.productos_activos).toBe(before.productos_activos + 7);
        expect(result.productos_stock_bajo).toBe(before.productos_stock_bajo + 7);
        expect(result.alertas_stock).toHaveLength(5);
        expect(result.alertas_stock.map((p) => p.stock)).toEqual([0, 1, 2, 2, 3]);
        expect(result.reparaciones_recientes.map((r) => r.id)).toEqual(repairs.rows.map((r) => r.id).sort((a, b) => b - a).slice(0, 5));
        expect(result.ventas_totales).toBe(before.ventas_totales + 3);
        expect(result.ventas_hoy_cantidad).toBe(before.ventas_hoy_cantidad + 2);
        expect(Number(result.ventas_hoy_monto)).toBe(Number(before.ventas_hoy_monto) + 140);
    });
});
