const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const isTest = process.env.NODE_ENV === 'test';

// Supabase firma su certificado con una CA propia que Node no conoce: sin ella la
// conexión se rechaza con SELF_SIGNED_CERT_IN_CHAIN. Es pública y vence en abril de 2031.
const caDeSupabase = () => (/\.supabase\.(com|co)[:/]/.test(process.env.DATABASE_URL || '')
    ? fs.readFileSync(path.join(__dirname, 'supabase-ca.crt'), 'utf8')
    : undefined);

const sslProduccion = () => {
    const ca = process.env.DATABASE_SSL_CA?.replace(/\\n/g, '\n').trim() || caDeSupabase();
    return {
        rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false',
        ...(ca ? { ca } : {})
    };
};

const pool = new Pool({
    connectionString: isTest ? process.env.DATABASE_URL_TEST : process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? sslProduccion() : false,
    // CURRENT_DATE define la fecha de ventas, pedidos y gastos. Con el UTC de
    // Supabase, lo cargado después de las 21:00 quedaría con fecha de mañana.
    onConnect: (client) => client.query("SET TIME ZONE 'America/Argentina/Buenos_Aires'"),
    max: Number.parseInt(process.env.DATABASE_POOL_MAX, 10) || (process.env.NODE_ENV === 'production' ? 12 : 20), // Ajustado para Supabase Free (evita agotar límites de conexiones)
    idleTimeoutMillis: 30000, // Mantener conexiones abiertas 30 segundos para evitar reconexiones
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    query_timeout: 12000
});

// Sin este listener, un corte de Supabase en una conexión inactiva cierra el proceso.
pool.on('error', (error) => console.error(`[ERROR] Conexión a la base: ${error.message}`));

if (!isTest) {
    pool.on('connect', () => {
        console.log('📦 Conectado a la Base de Datos PostgreSQL');
    });
    // npm run init-db crea el esquema completo únicamente sobre una base vacía.
    // El arranque del servidor no modifica el esquema de la base de datos.
}

module.exports = pool;
