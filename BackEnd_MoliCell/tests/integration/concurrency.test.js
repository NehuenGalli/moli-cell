const request = require('supertest');
const app = require('../../index');
const pool = require('../../src/config/db');
const { loginComoAdmin, crearMarcaAux, crearProductoAux } = require('../helpers');

describe('consistencia de operaciones concurrentes', () => {
    let token, marca;
    beforeAll(async () => {
        token = await loginComoAdmin();
        marca = await crearMarcaAux(token, 'Concurrencia');
    });
    const authorized = (method, url) => request(app)[method](url).set('Authorization', `Bearer ${token}`);

    test('dos ventas sobre el último producto no generan sobreventa', async () => {
        const product = await crearProductoAux(token, marca.id, { stock: 1, precio: 100 });
        const data = { metodo_pago: 'Tarjeta', productos: [{ producto_id: product.id, cantidad: 1 }] };
        const responses = await Promise.all([authorized('post', '/venta').send(data), authorized('post', '/venta').send(data)]);
        expect(responses.map((res) => res.status).sort()).toEqual([201, 400]);
        const { rows } = await pool.query('SELECT stock FROM producto WHERE id = $1;', [product.id]);
        expect(rows[0].stock).toBe(0);
        const count = await pool.query('SELECT COUNT(*)::int AS cantidad FROM venta_detalle WHERE producto_id = $1;', [product.id]);
        expect(count.rows[0].cantidad).toBe(1);
    });

    test('borrar dos veces la misma venta repone stock una sola vez', async () => {
        const product = await crearProductoAux(token, marca.id, { stock: 5 });
        const sale = await authorized('post', '/venta').send({ metodo_pago: 'Tarjeta', productos: [{ producto_id: product.id, cantidad: 2 }] });
        expect(sale.status).toBe(201);
        const responses = await Promise.all([
            authorized('delete', `/venta/${sale.body.data.id}`), authorized('delete', `/venta/${sale.body.data.id}`)
        ]);
        expect(responses.map((res) => res.status).sort()).toEqual([200, 404]);
        expect((await pool.query('SELECT stock FROM producto WHERE id = $1;', [product.id])).rows[0].stock).toBe(5);
    });

    test('pagos concurrentes respetan el saldo bloqueado', async () => {
        const debt = await authorized('post', '/deuda').send({ persona_nombre: 'Pago Concurrente', concepto: 'Equipo', origen: 'Otro', monto_total: 100, fecha: '2033-06-10' });
        expect(debt.status).toBe(201);
        const payment = { monto: 70, fecha: '2033-06-10' };
        const url = `/deuda/${debt.body.data.id}/pagos`;
        const responses = await Promise.all([authorized('post', url).send(payment), authorized('post', url).send(payment)]);
        expect(responses.map((res) => res.status).sort()).toEqual([201, 400]);
        const detail = await authorized('get', `/deuda/${debt.body.data.id}`);
        expect(detail.body.data).toMatchObject({ monto_pagado: 70, saldo_pendiente: 30, estado: 'Parcial' });
        expect(detail.body.data.pagos).toHaveLength(1);
    });

    test('pagar el saldo decimal exacto marca la deuda como pagada', async () => {
        const debt = await authorized('post', '/deuda').send({ persona_nombre: 'Pago Decimal', concepto: 'Saldo', origen: 'Otro', monto_total: 0.30, fecha: '2033-06-10' });
        const url = `/deuda/${debt.body.data.id}/pagos`;
        expect((await authorized('post', url).send({ monto: 0.10, fecha: '2033-06-10' })).status).toBe(201);
        expect((await authorized('post', url).send({ monto: 0.20, fecha: '2033-06-10' })).status).toBe(201);
        expect((await authorized('get', `/deuda/${debt.body.data.id}`)).body.data).toMatchObject({ estado: 'Pagada', monto_pagado: 0.30, saldo_pendiente: 0 });
    });

    test('entregar un pedido en paralelo produce una sola venta y descuento de stock', async () => {
        const product = await crearProductoAux(token, marca.id, { stock: 5, precio: 100 });
        const order = await authorized('post', '/pedido').send({
            cliente_nombre: 'Entrega Concurrente', tipo_entrega: 'Retiro en local', metodo_pago: 'Tarjeta', fecha: '2033-06-10',
            productos: [{ producto_id: product.id, cantidad: 2 }]
        });
        expect(order.status).toBe(201);
        const url = `/pedido/${order.body.data.id}/estado`;
        const responses = await Promise.all([authorized('patch', url).send({ estado: 'Entregado' }), authorized('patch', url).send({ estado: 'Entregado' })]);
        expect(responses.map((res) => res.status)).toEqual([200, 200]);
        expect(responses[0].body.data.venta_id).toBe(responses[1].body.data.venta_id);
        expect((await pool.query('SELECT stock FROM producto WHERE id = $1;', [product.id])).rows[0].stock).toBe(3);
        expect((await pool.query('SELECT COUNT(*)::int AS cantidad FROM venta_detalle WHERE producto_id = $1;', [product.id])).rows[0].cantidad).toBe(1);
    });

    test('un error de categorías revierte también los cambios del producto', async () => {
        const product = await crearProductoAux(token, marca.id, { stock: 5 });
        const result = await authorized('patch', `/producto/${product.id}`).send({ stock: 9, categorias: [999999] });
        expect(result.status).toBe(500);
        expect((await pool.query('SELECT stock FROM producto WHERE id = $1;', [product.id])).rows[0].stock).toBe(5);
    });
});
