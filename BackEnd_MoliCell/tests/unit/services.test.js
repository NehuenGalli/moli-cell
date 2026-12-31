const createDebtService = require('../../src/services/deuda.service');
const createSalesService = require('../../src/services/venta.service');
const createProductService = require('../../src/services/producto.service');
const createAuthService = require('../../src/services/auth.service');

describe('reglas de negocio con dependencias inyectadas', () => {
    test('rechaza sobrepago antes de persistir', async () => {
        const debts = {
            bloquearDeuda: jest.fn().mockResolvedValue({ monto_total: '100.00' }),
            obtenerMontoPagado: jest.fn().mockResolvedValue('60.00'),
            registrarPago: jest.fn(), actualizarDeuda: jest.fn()
        };
        const service = createDebtService({ deudaRepository: debts, withTransaction: (work) => work({ deudaRepository: debts }) });
        await expect(service.registrarPago(1, { monto: 50 })).rejects.toMatchObject({ status: 400 });
        expect(debts.registrarPago).not.toHaveBeenCalled();
        expect(debts.actualizarDeuda).not.toHaveBeenCalled();
    });

    test('acepta un saldo exacto con decimales y marca la deuda pagada', async () => {
        const debts = {
            bloquearDeuda: jest.fn().mockResolvedValue({ monto_total: '0.30' }),
            obtenerMontoPagado: jest.fn().mockResolvedValue('0.10'),
            registrarPago: jest.fn().mockResolvedValue({ id: 2, monto: '0.20' }),
            actualizarDeuda: jest.fn()
        };
        const service = createDebtService({ deudaRepository: debts, withTransaction: (work) => work({ deudaRepository: debts }) });
        expect(await service.registrarPago(1, { monto: 0.20 })).toMatchObject({ id: 2, monto: 0.20 });
        expect(debts.actualizarDeuda).toHaveBeenCalledWith(1, { estado: 'Pagada' });
    });

    test('una venta sin stock no inserta cabecera ni altera inventario', async () => {
        const products = { obtenerProductosParaOperacion: jest.fn().mockResolvedValue([{ id: 1, activo: true, stock: 1 }]), ajustarStock: jest.fn() };
        const sales = { crearVenta: jest.fn() };
        const service = createSalesService({ withTransaction: (work) => work({ productoRepository: products, ventaRepository: sales }) });
        await expect(service.crearVenta({ productos: [{ producto_id: 1, cantidad: 2 }], metodo_pago: 'Tarjeta' })).rejects.toMatchObject({ status: 400 });
        expect(sales.crearVenta).not.toHaveBeenCalled();
        expect(products.ajustarStock).not.toHaveBeenCalled();
    });

    test('el caso de uso prepara imágenes mediante el puerto de almacenamiento', async () => {
        const products = {
            crearProducto: jest.fn().mockResolvedValue({ id: 1 }),
            obtenerProductoPorId: jest.fn().mockResolvedValue({ id: 1, precio: '100' })
        };
        const imageStorage = { subirImagen: jest.fn().mockResolvedValue('https://images.test/new.webp') };
        const service = createProductService({ productoRepository: products, imageStorage, withTransaction: (work) => work({ productoRepository: products }) });
        const file = { buffer: Buffer.from('image'), mimetype: 'image/png' };
        await service.crearProducto({ name: 'Equipo', precio: 100, imagenes: ['https://images.test/existing.webp'] }, [file]);
        expect(imageStorage.subirImagen).toHaveBeenCalledWith(file.buffer, file.mimetype);
        expect(products.crearProducto).toHaveBeenCalledWith(expect.objectContaining({
            img_url: 'https://images.test/existing.webp',
            imagenes: ['https://images.test/existing.webp', 'https://images.test/new.webp']
        }));
    });

    test('login verifica la contraseña aunque el usuario no exista', async () => {
        const passwordVerifier = { verificar: jest.fn().mockResolvedValue(false) };
        const sessionTokens = { crearSesion: jest.fn() };
        const service = createAuthService({ authRepository: { obtenerUsuarioPorEmail: async () => null }, passwordVerifier, sessionTokens });
        await expect(service.login('unknown@test.com', 'password')).rejects.toMatchObject({ statusCode: 401 });
        expect(passwordVerifier.verificar).toHaveBeenCalledWith('password', undefined);
        expect(sessionTokens.crearSesion).not.toHaveBeenCalled();
    });
});
