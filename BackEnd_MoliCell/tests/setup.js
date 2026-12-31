const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const pool = require('../src/config/db');

// Este setup elimina tablas: exigir una base de pruebas distinta de la aplicación.
const testUrl = process.env.DATABASE_URL_TEST && new URL(process.env.DATABASE_URL_TEST);
const appUrl = process.env.DATABASE_URL && new URL(process.env.DATABASE_URL);
if (!testUrl || !/test/i.test(testUrl.pathname) || (appUrl &&
    appUrl.hostname === testUrl.hostname && (appUrl.port || '5432') === (testUrl.port || '5432') && appUrl.pathname === testUrl.pathname)) {
    throw new Error('DATABASE_URL_TEST debe apuntar a una base de pruebas distinta de DATABASE_URL.');
}

// Crea las tablas y seedea el admin de pruebas antes de TODOS los tests
beforeAll(async () => {
    // 1. Eliminar tablas en orden inverso de dependencias (para evitar errores de FK)
    await pool.query(`
        DROP TABLE IF EXISTS deuda_pago CASCADE;
        DROP TABLE IF EXISTS deuda CASCADE;
        DROP TABLE IF EXISTS gasto CASCADE;
        DROP TABLE IF EXISTS pedido_detalle CASCADE;
        DROP TABLE IF EXISTS pedido CASCADE;
        DROP TABLE IF EXISTS venta_detalle CASCADE;
        DROP TABLE IF EXISTS venta CASCADE;
        DROP TABLE IF EXISTS producto_categoria CASCADE;
        DROP TABLE IF EXISTS producto CASCADE;
        DROP TABLE IF EXISTS servicio_tecnico CASCADE;
        DROP TABLE IF EXISTS categoria CASCADE;
        DROP TABLE IF EXISTS marca CASCADE;
        DROP TABLE IF EXISTS usuario CASCADE;
    `);

    // 2. Crear tablas desde init.sql
    const sqlPath = path.join(__dirname, '..', 'src', 'config', 'init.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await pool.query(sql);

    // 3. Seedear un admin de pruebas
    const hash = await bcrypt.hash('TestPassword123!', 12);
    await pool.query(
        'INSERT INTO usuario (email, password) VALUES ($1, $2)',
        ['test@molicell.com', hash]
    );
});

// Cerrar el pool de conexiones al finalizar TODOS los tests
afterAll(async () => {
    await pool.end();
});
