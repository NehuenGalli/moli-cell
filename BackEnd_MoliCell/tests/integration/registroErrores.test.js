const request = require('supertest');
const pool = require('../../src/config/db');
const app = require('../../index');
const { productoService } = require('../../src/container');
require('../setup');

describe('registro de errores', () => {
    let error;
    let warn;
    beforeEach(() => {
        error = jest.spyOn(console, 'error').mockImplementation(() => {});
        warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => jest.restoreAllMocks());
    const registrado = (espia) => espia.mock.calls.flat().join('\n');

    it('registra el motivo de una falla sin mostrárselo al cliente ni guardar datos de la fila', async () => {
        jest.spyOn(productoService, 'obtenerProductoPorId').mockRejectedValue(
            Object.assign(new Error('relation "categoria" does not exist'), { code: '42P01', detail: 'telefono=1122334455' })
        );
        const res = await request(app).get('/producto/7');
        expect(res.status).toBe(500);
        expect(res.body).toEqual({ error: 'Error al obtener el producto' });
        expect(registrado(error)).toContain('[ERROR] GET /producto/:id [42P01] Error: relation "categoria" does not exist');
        expect(registrado(error)).not.toContain('1122334455');
    });

    it('no registra como falla un error normal del usuario', async () => {
        expect((await request(app).get('/producto/99999')).status).toBe(404);
        expect((await request(app).get('/categoria').set('Origin', 'https://otro-sitio.com')).status).toBe(403);
        expect(error).not.toHaveBeenCalled();
    });

    it('un JSON roto en el login no deja la contraseña en los logs', async () => {
        const res = await request(app).post('/auth/login').set('Content-Type', 'application/json').send('{"password":"MiClaveSecreta",');
        expect(res.status).toBe(400);
        expect(registrado(error) + registrado(warn)).not.toContain('MiClaveSecreta');
    });

    it('registra los logins fallidos sin el correo ni la contraseña', async () => {
        const res = await request(app).post('/auth/login').send({ email: 'nadie@example.com', password: 'incorrecta123' });
        expect(res.status).toBe(401);
        expect(registrado(warn)).toMatch(/^\[LOGIN FALLIDO\] ip=\S+$/);
    });
});

describe('GET /health/db', () => {
    afterEach(() => jest.restoreAllMocks());

    it('responde 200 si la base contesta', async () => {
        const res = await request(app).get('/health/db');
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ status: 'ok' });
    });

    it('responde 503 si la base no contesta', async () => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        jest.spyOn(pool, 'query').mockRejectedValue(new Error('timeout'));
        const res = await request(app).get('/health/db');
        expect(res.status).toBe(503);
        expect(res.body).toEqual({ status: 'error' });
    });

    it('una conexión inactiva cortada no cierra el proceso', () => {
        jest.spyOn(console, 'error').mockImplementation(() => {});
        expect(() => pool.emit('error', new Error('Connection terminated unexpectedly'))).not.toThrow();
    });
});
