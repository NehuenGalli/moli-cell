const express = require('express');
const rateLimit = require('express-rate-limit');
const request = require('supertest');
const app = require('../../index');
const pool = require('../../src/config/db');
const ipCliente = require('../../src/utils/ipCliente');
require('../setup');

describe('preparación para producción', () => {
    it('GET /health responde sin contar para el límite de solicitudes', async () => {
        const res = await request(app).get('/health');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ status: 'ok' });
        expect(res.headers).not.toHaveProperty('ratelimit');
    });

    it('las conexiones usan la fecha de Argentina', async () => {
        const { rows } = await pool.query("SELECT current_setting('TimeZone') AS zona, ('2026-12-27 22:00-03'::timestamptz)::date::text AS fecha");
        expect(rows[0]).toEqual({ zona: 'America/Argentina/Buenos_Aires', fecha: '2026-12-27' });
    });

    it('en el seguimiento público muestra el presupuesto sin datos personales', async () => {
        await pool.query(`INSERT INTO servicio_tecnico (codigo_seguimiento, cliente_nombre, cliente_telefono, dispositivo, falla_descripcion, presupuesto_estimado)
            VALUES ('MC-PROD01', 'Ana', '1122334455', 'Moto G', 'Pantalla', 25000)`);
        const res = await request(app).get('/tecnico/seguimiento/MC-PROD01');
        expect(res.status).toBe(200);
        expect(Number(res.body.presupuesto_estimado)).toBe(25000);
        expect(res.body).not.toHaveProperty('cliente_nombre');
        expect(res.body).not.toHaveProperty('cliente_telefono');
    });

    describe('límite de solicitudes por visitante', () => {
        const crearApp = () => express()
            .use(rateLimit({ windowMs: 60000, limit: 1, keyGenerator: ipCliente }))
            .get('/', (req, res) => res.end());
        const pedir = (server, ip) => request(server).get('/').set('CF-Connecting-IP', ip);
        afterEach(() => { delete process.env.RENDER; });

        it('en Render separa a los visitantes que llegan por el mismo proxy', async () => {
            process.env.RENDER = 'true';
            const server = crearApp();
            expect((await pedir(server, '190.0.0.1')).status).toBe(200);
            expect((await pedir(server, '190.0.0.2')).status).toBe(200);
            expect((await pedir(server, '190.0.0.1')).status).toBe(429);
        });

        it('fuera de Render ignora el header, que el cliente puede falsificar', async () => {
            const server = crearApp();
            expect((await pedir(server, '190.0.0.1')).status).toBe(200);
            expect((await pedir(server, '190.0.0.2')).status).toBe(429);
        });
    });
});
