const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();
const pool = require('./src/config/db');
const ipCliente = require('./src/utils/ipCliente');
const registrarError = require('./src/utils/registrarError');
const authRoute = require('./src/routes/auth.route');
const productoRoute = require('./src/routes/producto.route');
const marcaRoute = require('./src/routes/marca.route');
const categoriaRoute = require('./src/routes/categoria.route');
const ventaRoute = require('./src/routes/venta.route');
const tecnicoRoute = require('./src/routes/tecnico.route');
const dashboardRoute = require('./src/routes/dashboard.route');
const gastoRoute = require('./src/routes/gasto.route');
const deudaRoute = require('./src/routes/deuda.route');
const gananciaRoute = require('./src/routes/ganancia.route');
const pedidoRoute = require('./src/routes/pedido.route');


const app = express();
const PORT = process.env.PORT || 3000;
const DEFAULT_FRONTEND_ORIGINS = [
    'https://molicell.com.ar',
    'https://www.molicell.com.ar',
    ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'])
];
const allowedOrigins = (process.env.FRONTEND_ORIGINS || DEFAULT_FRONTEND_ORIGINS.join(','))
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
}

app.disable('x-powered-by');

//Middleware
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
// Health check de Render: va antes del límite de solicitudes y no consulta la base,
// para que una caída de Supabase no provoque reinicios en cadena del servidor.
app.get('/health', (req, res) => res.json({ status: 'ok' }));
// Debe ejecutarse antes de CORS y del parser para contar también solicitudes
// rechazadas por origen o tamaño, evitando amplificación de CPU y logs.
app.use(rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    keyGenerator: ipCliente,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Demasiadas solicitudes. Intenta nuevamente más tarde.' }
}));
app.use(cors({
    origin(origin, callback) {
        // Las llamadas de pruebas, health checks y herramientas de servidor no
        // envían Origin. Los navegadores sí y deben pertenecer a esta lista.
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        // En desarrollo, permitir IPs de red local para pruebas desde celulares en la misma Wi-Fi
        if (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(origin)) {
            return callback(null, true);
        }
        const error = new Error('Origen no autorizado');
        error.status = 403;
        return callback(error);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token']
}));
app.use(express.json({ limit: '100kb' }));

// Para el monitor externo: avisa si se cae la base y, al consultarla de verdad,
// evita que Supabase pause el proyecto por falta de actividad.
app.get('/health/db', async (req, res) => {
    try {
        await pool.query('SELECT EXISTS (SELECT 1 FROM producto)');
        res.json({ status: 'ok' });
    } catch (error) {
        registrarError(req, error);
        res.status(503).json({ status: 'error' });
    }
});

// Rutas
app.use('/auth', authRoute);
app.use('/producto', productoRoute);
app.use('/marca', marcaRoute);
app.use('/categoria', categoriaRoute);
app.use('/venta', ventaRoute);
app.use('/tecnico', tecnicoRoute);
app.use('/dashboard', dashboardRoute);
app.use('/gasto', gastoRoute);
app.use('/deuda', deudaRoute);
app.use('/ganancia', gananciaRoute);
app.use('/pedido', pedidoRoute);

app.use((req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
});

// Middleware de Manejo Global de Errores
app.use((err, req, res, next) => {
    const reportedStatus = err.type === 'entity.too.large' ? 413 : err.status;
    const status = Number.isInteger(reportedStatus) && reportedStatus >= 400 && reportedStatus < 600
        ? reportedStatus
        : (err.name === 'MulterError' ? 400 : 500);
    const message = status === 413
        ? 'La solicitud excede el tamaño permitido.'
        : (status < 500 && err.message ? err.message : 'Ocurrió un error interno en el servidor.');
    if (status >= 500) registrarError(req, err);
    res.status(status).json({ error: message });
});

// Solo levantar el servidor si se ejecuta directamente (no desde tests)
if (require.main === module) {
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`🚀 Servidor corriendo en el puerto ${PORT} (0.0.0.0)`);
    });
}

module.exports = app;
