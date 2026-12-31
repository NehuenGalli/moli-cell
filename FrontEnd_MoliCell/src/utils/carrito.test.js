import { beforeEach, describe, expect, it, vi } from 'vitest';
import { actualizarCarrito, aplicarCambios, guardarCarrito, leerCarrito, limitarAlStock } from './carrito';

const item = (id, extra = {}) => ({ id, nombre: `Producto ${id}`, precio: 100, stock: 5, cantidad: 2, ...extra });

describe('carrito guardado', () => {
  beforeEach(() => localStorage.clear());

  it('se recupera al recargar y descarta datos corruptos', () => {
    guardarCarrito([item(1), { id: 2, precio: 'x', cantidad: 1 }]);
    expect(leerCarrito()).toEqual([item(1)]);
    localStorage.setItem('molicell_carrito', '{roto');
    expect(leerCarrito()).toEqual([]);
  });

  it('no supera el stock, y sin dato de stock no limita', () => {
    expect(limitarAlStock(9, 5)).toBe(5);
    expect(limitarAlStock(9, undefined)).toBe(9);
  });

  it('actualiza precio y stock, quita bajas y agotados, y conserva lo que no pudo consultar', async () => {
    const obtener = vi.fn(async (id) => {
      if (id === 1) return { precio: 200, descuento: true, descuento_precio: 150, stock: 1 };
      if (id === 2) return { precio: 100, stock: 0 };
      if (id === 3) throw Object.assign(new Error('No existe'), { status: 404 });
      throw new Error('Sin conexión');
    });
    const items = [item(1), item(2), item(3), item(4)];
    const cambios = await actualizarCarrito(items, obtener);
    expect(aplicarCambios(items, cambios)).toEqual([item(1, { precio: 150, stock: 1, cantidad: 1 }), item(4)]);
  });
});
