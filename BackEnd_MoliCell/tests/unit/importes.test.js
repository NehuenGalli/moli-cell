const { agruparProductos, calcularImportes } = require('../../src/domain/importes');

test('agrupa cantidades repetidas antes de calcular importes', () => {
    expect(agruparProductos([{ producto_id: 1, cantidad: 2 }, { producto_id: 1, cantidad: 3 }]).get(1)).toBe(5);
});

test('calcula descuento en efectivo y costos usando los precios del servidor', () => {
    expect(calcularImportes([{ id: 1, precio: '1000', precio_costo: '400' }], new Map([[1, 2]]), 'Efectivo')).toEqual({
        subtotal: 2000, descuento_porcentaje: 15, descuento_monto: 300, monto: 1700, precios: [1000], costos: [400]
    });
});

test('un precio promocional de cero sigue siendo un precio válido', () => {
    expect(calcularImportes([{ id: 1, precio: '100', descuento: true, descuento_precio: '0' }], new Map([[1, 1]]), 'Tarjeta').monto).toBe(0);
});

test('en efectivo el total se redondea a pesos enteros', () => {
    const importes = calcularImportes([{ id: 1, precio: '8500' }, { id: 2, precio: '24999' }], new Map([[1, 1], [2, 1]]), 'Efectivo');
    expect(importes).toMatchObject({ subtotal: 33499, monto: 28474, descuento_monto: 5025 });
});

test('sin efectivo no hay descuento ni redondeo', () => {
    expect(calcularImportes([{ id: 1, precio: '999.5' }], new Map([[1, 1]]), 'Transferencia')).toMatchObject({ subtotal: 999.5, monto: 999.5, descuento_monto: 0 });
});
