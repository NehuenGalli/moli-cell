// Único punto de composición: las capas internas no importan PostgreSQL ni
// implementaciones concretas de repositories.
const pool = require('./config/db');
const createRepositories = require('./repositories');
const createUnitOfWork = require('./repositories/unitOfWork');

const createServices = (dependencies) => ({
    authService: require('./services/auth.service')(dependencies),
    categoriaService: require('./services/categoria.service')(dependencies),
    dashboardService: require('./services/dashboard.service')(dependencies),
    deudaService: require('./services/deuda.service')(dependencies),
    gananciaService: require('./services/ganancia.service')(dependencies),
    gastoService: require('./services/gasto.service')(dependencies),
    marcaService: require('./services/marca.service')(dependencies),
    pedidoService: require('./services/pedido.service')(dependencies),
    productoService: require('./services/producto.service')(dependencies),
    tecnicoService: require('./services/tecnico.service')(dependencies),
    ventaService: require('./services/venta.service')(dependencies)
});

module.exports = createServices({
    ...createRepositories(pool),
    withTransaction: createUnitOfWork(pool, createRepositories),
    passwordVerifier: require('./adapters/passwordVerifier'),
    sessionTokens: require('./adapters/sessionTokens'),
    imageStorage: require('./adapters/imageStorage')
});
