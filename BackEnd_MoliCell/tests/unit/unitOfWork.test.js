const createUnitOfWork = require('../../src/repositories/unitOfWork');

describe('unidad de trabajo', () => {
    let client, pool, repositories, withTransaction;
    beforeEach(() => {
        client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
        pool = { connect: jest.fn().mockResolvedValue(client) };
        repositories = { deudaRepository: {} };
        withTransaction = createUnitOfWork(pool, (connection) => {
            expect(connection).toBe(client);
            return repositories;
        });
    });

    test('confirma después del trabajo y devuelve su resultado', async () => {
        const result = await withTransaction(async (deps) => {
            expect(deps).toBe(repositories);
            expect(client.query.mock.calls).toEqual([['BEGIN']]);
            return { id: 1 };
        });
        expect(result).toEqual({ id: 1 });
        expect(client.query.mock.calls).toEqual([['BEGIN'], ['COMMIT']]);
        expect(client.release).toHaveBeenCalledTimes(1);
    });

    test('revierte y libera ante un error de negocio', async () => {
        const error = new Error('saldo insuficiente');
        await expect(withTransaction(async () => { throw error; })).rejects.toBe(error);
        expect(client.query.mock.calls).toEqual([['BEGIN'], ['ROLLBACK']]);
        expect(client.release).toHaveBeenCalledTimes(1);
    });

    test('revierte y libera si COMMIT falla', async () => {
        const error = new Error('fallo al confirmar');
        client.query.mockImplementation(async (sql) => { if (sql === 'COMMIT') throw error; });
        await expect(withTransaction(async () => 1)).rejects.toBe(error);
        expect(client.query.mock.calls).toEqual([['BEGIN'], ['COMMIT'], ['ROLLBACK']]);
        expect(client.release).toHaveBeenCalledTimes(1);
    });

    test('conserva el error original si ROLLBACK también falla', async () => {
        const error = new Error('fallo original');
        const rollbackError = new Error('conexión perdida');
        client.query.mockImplementation(async (sql) => { if (sql === 'ROLLBACK') throw rollbackError; });
        await expect(withTransaction(async () => { throw error; })).rejects.toBe(error);
        expect(error.rollbackError).toBe(rollbackError);
        expect(client.release).toHaveBeenCalledTimes(1);
    });

    test('libera sin intentar rollback si BEGIN falla', async () => {
        const error = new Error('fallo al iniciar');
        client.query.mockRejectedValue(error);
        await expect(withTransaction(jest.fn())).rejects.toBe(error);
        expect(client.query).toHaveBeenCalledTimes(1);
        expect(client.release).toHaveBeenCalledTimes(1);
    });
});
