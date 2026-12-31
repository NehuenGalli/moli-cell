const request = require('supertest');
const app = require('../../index');
const { loginComoAdmin, crearMarcaAux, crearProductoAux } = require('../helpers');

describe('gestión /pedido', () => {
    const fechaPedido = '2033-06-10';
    let token;
    let producto;
    let pedido;

    beforeAll(async () => {
        token = await loginComoAdmin();
        const marca = await crearMarcaAux(token, 'Marca Pedidos');
        producto = await crearProductoAux(token, marca.id, {
            name: 'Producto Pedido', precio: 1000, precio_costo: 400, stock: 5
        });
    });

    test('protege el módulo y valida envío, productos y filtros', async () => {
        expect((await request(app).get('/pedido')).status).toBe(401);
        const invalid = await request(app).post('/pedido').set('Authorization', `Bearer ${token}`).send({
            cliente_nombre: 'A', tipo_entrega: 'Envío', metodo_pago: 'Efectivo', fecha: fechaPedido, productos: []
        });
        expect(invalid.status).toBe(400);
        expect((await request(app).get('/pedido?estado=Inexistente').set('Authorization', `Bearer ${token}`)).status).toBe(400);
    });

    test('registra un pedido en efectivo sin descontar stock ni crear venta', async () => {
        const stockAntes = (await request(app).get(`/producto/${producto.id}`)).body.stock;
        const response = await request(app).post('/pedido').set('Authorization', `Bearer ${token}`).send({
            cliente_nombre: 'María Pedido', cliente_telefono: '1122334455',
            tipo_entrega: 'Envío', direccion_entrega: 'Calle 123, Buenos Aires',
            metodo_pago: 'Efectivo', fecha: fechaPedido, notas: 'Entregar por la tarde',
            productos: [{ producto_id: producto.id, cantidad: 1 }]
        });
        expect(response.status).toBe(201);
        expect(response.body.data).toMatchObject({
            estado: 'Pendiente', tipo_entrega: 'Envío', subtotal: 1000,
            descuento_porcentaje: 15, descuento_monto: 150, monto: 850, venta_id: null
        });
        expect(response.body.data.productos).toHaveLength(1);
        expect((await request(app).get(`/producto/${producto.id}`)).body.stock).toBe(stockAntes);
        pedido = response.body.data;
    });

    test('lista y filtra el historial con resumen y detalle', async () => {
        const response = await request(app)
            .get(`/pedido?periodo=mes&mes=2033-06&estado=Pendiente&tipo_entrega=Envío&search=María`)
            .set('Authorization', `Bearer ${token}`);
        expect(response.status).toBe(200);
        expect(response.body.pedidos).toHaveLength(1);
        expect(response.body.resumen).toMatchObject({ cantidad: 1, total: 850, pendientes: 1 });
        const detail = await request(app).get(`/pedido/${pedido.id}`).set('Authorization', `Bearer ${token}`);
        expect(detail.status).toBe(200);
        expect(detail.body.data.productos[0]).toMatchObject({ producto_id: producto.id, cantidad: 1, precio: 1000 });
    });

    test('marca como preparado sin afectar stock ni ganancias', async () => {
        const stockAntes = (await request(app).get(`/producto/${producto.id}`)).body.stock;
        const response = await request(app).patch(`/pedido/${pedido.id}/estado`).set('Authorization', `Bearer ${token}`).send({ estado: 'Preparado' });
        expect(response.status).toBe(200);
        expect(response.body.data).toMatchObject({ estado: 'Preparado', venta_id: null });
        expect((await request(app).get(`/producto/${producto.id}`)).body.stock).toBe(stockAntes);
    });

    test('al entregarlo crea una sola venta, descuenta stock y suma ganancias', async () => {
        const stockAntes = (await request(app).get(`/producto/${producto.id}`)).body.stock;
        const gananciasAntes = await request(app).get('/ganancia?periodo=dia').set('Authorization', `Bearer ${token}`);
        const response = await request(app).patch(`/pedido/${pedido.id}/estado`).set('Authorization', `Bearer ${token}`).send({ estado: 'Entregado' });
        expect(response.status).toBe(200);
        expect(response.body.data.estado).toBe('Entregado');
        expect(response.body.data.venta_id).toEqual(expect.any(Number));
        const ventaId = response.body.data.venta_id;
        expect((await request(app).get(`/producto/${producto.id}`)).body.stock).toBe(stockAntes - 1);

        const sale = await request(app).get(`/venta/${ventaId}`).set('Authorization', `Bearer ${token}`);
        expect(sale.status).toBe(200);
        expect(sale.body.data).toMatchObject({ subtotal: 1000, descuento_porcentaje: 15, descuento_monto: 150, monto: 850 });
        const gananciasDespues = await request(app).get('/ganancia?periodo=dia').set('Authorization', `Bearer ${token}`);
        expect(gananciasDespues.body.resumen.ingresos_ventas - gananciasAntes.body.resumen.ingresos_ventas).toBe(850);

        const repeated = await request(app).patch(`/pedido/${pedido.id}/estado`).set('Authorization', `Bearer ${token}`).send({ estado: 'Entregado' });
        expect(repeated.status).toBe(200);
        expect(repeated.body.data.venta_id).toBe(ventaId);
        expect((await request(app).get(`/producto/${producto.id}`)).body.stock).toBe(stockAntes - 1);

        const rollback = await request(app).patch(`/pedido/${pedido.id}/estado`).set('Authorization', `Bearer ${token}`).send({ estado: 'Pendiente' });
        expect(rollback.status).toBe(400);
    });

    test('permite retiro local sin dirección', async () => {
        const response = await request(app).post('/pedido').set('Authorization', `Bearer ${token}`).send({
            cliente_nombre: 'Cliente Retiro', tipo_entrega: 'Retiro en local',
            metodo_pago: 'Transferencia', fecha: fechaPedido,
            productos: [{ producto_id: producto.id, cantidad: 1 }]
        });
        expect(response.status).toBe(201);
        expect(response.body.data).toMatchObject({ tipo_entrega: 'Retiro en local', direccion_entrega: null, descuento_porcentaje: 0, monto: 1000 });
    });
});
