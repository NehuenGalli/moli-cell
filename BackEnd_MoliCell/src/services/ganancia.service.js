const { obtenerRangoFinanciero } = require('../utils/periodoFinanciero');

module.exports = ({ gananciaRepository }) => {
    const toNumber = (value) => Number(value) || 0;

    const obtenerGanancias = async (params = {}) => {
        const rango = obtenerRangoFinanciero(params);
        const row = await gananciaRepository.obtenerGanancias(rango);
        const ingresosVentas = toNumber(row.ingresos_ventas);
        const ingresosServicios = toNumber(row.ingresos_servicios);
        const cobrosDeudas = toNumber(row.cobros_deudas);
        const costoProductos = toNumber(row.costo_productos);
        const gastos = toNumber(row.gastos);
        const deudasGeneradas = toNumber(row.deudas_generadas);
        const ingresosTotales = ingresosVentas + ingresosServicios + cobrosDeudas;
        const egresosTotales = costoProductos + gastos + deudasGeneradas;

        return {
            resumen: {
                ...rango,
                ingresos_ventas: ingresosVentas,
                // Parte de ingresos_ventas que no tiene costo asociado.
                ingresos_ventas_libres: toNumber(row.ingresos_ventas_libres),
                ingresos_servicios: ingresosServicios,
                cobros_deudas: cobrosDeudas,
                ingresos_totales: ingresosTotales,
                costo_productos: costoProductos,
                gastos,
                deudas_generadas: deudasGeneradas,
                egresos_totales: egresosTotales,
                ganancia_neta: ingresosTotales - egresosTotales
            },
            detalle: {
                ventas: row.ventas || [],
                servicios: row.servicios || [],
                gastos: row.detalle_gastos || [],
                deudas: row.deudas || [],
                cobros: row.cobros || [],
                limite_por_seccion: 30
            }
        };
    };

    return { obtenerGanancias };
};
