const factories = {
    authRepository: require('./auth.repository'),
    categoriaRepository: require('./categoria.repository'),
    dashboardRepository: require('./dashboard.repository'),
    deudaRepository: require('./deuda.repository'),
    gananciaRepository: require('./ganancia.repository'),
    gastoRepository: require('./gasto.repository'),
    marcaRepository: require('./marca.repository'),
    pedidoRepository: require('./pedido.repository'),
    productoRepository: require('./producto.repository'),
    tecnicoRepository: require('./tecnico.repository'),
    ventaRepository: require('./venta.repository')
};

module.exports = (db) => Object.fromEntries(Object.entries(factories).map(([name, factory]) => [name, factory(db)]));
