import { describe, expect, it } from 'vitest';
import { money, formatDate, formatDayLabel, groupByDay, parseMoneyInput, capitalize } from './format';
import { toWhatsAppNumber, whatsAppLink } from './phone';
import { calcularTotalesVenta } from './sales';
import { stockLabel, stockLevel } from './stock';

describe('format', () => {
  it('muestra pesos sin centavos', () => {
    expect(money(28474.15)).toBe('$ 28.474');
    expect(money(null)).toBe('$ 0');
  });

  it('formatea fechas sin correrse de día', () => {
    expect(formatDate('2026-12-08')).toBe('08/12/2026');
    expect(formatDate('2026-12-08', { withYear: false })).toBe('08/12');
    expect(formatDate(null)).toBe('—');
  });

  it('nombra los días cercanos', () => {
    const now = new Date(2026, 11, 12, 18, 0);
    expect(formatDayLabel('2026-12-12T10:00:00', now)).toBe('Hoy');
    expect(formatDayLabel('2026-12-11T10:00:00', now)).toBe('Ayer');
    expect(formatDayLabel('2026-11-01', now)).toBe('01/11/2026');
  });

  it('agrupa por día respetando el orden', () => {
    const groups = groupByDay([{ d: '2026-12-12T10:00:00' }, { d: '2026-12-12T09:00:00' }, { d: '2026-12-10T09:00:00' }], (x) => x.d);
    expect(groups.map((g) => g.items.length)).toEqual([2, 1]);
  });

  it('lee montos escritos con puntos', () => {
    expect(parseMoneyInput('450.000')).toBe(450000);
    expect(parseMoneyInput('')).toBe(0);
    expect(capitalize('miércoles, 9 de diciembre')).toBe('Miércoles, 9 de diciembre');
  });
});

describe('phone', () => {
  it('arma el número internacional de WhatsApp para Argentina', () => {
    expect(toWhatsAppNumber('11 2345 6789')).toBe('5491123456789');
    expect(toWhatsAppNumber('011 15 2345-6789')).toBe('5491123456789');
    expect(toWhatsAppNumber('+54 9 11 2345 6789')).toBe('5491123456789');
    expect(toWhatsAppNumber('123')).toBe('');
  });

  it('agrega el mensaje al link', () => {
    expect(whatsAppLink('1123456789', 'Hola')).toBe('https://wa.me/5491123456789?text=Hola');
    expect(whatsAppLink('')).toBeNull();
  });
});

describe('ventas', () => {
  it('en efectivo redondea el total a pesos como el backend', () => {
    const totals = calcularTotalesVenta([{ precio: 8500, cantidad: 1 }, { precio: 24999, cantidad: 1 }], 'Efectivo');
    expect(totals).toEqual({ subtotal: 33499, rate: 15, discount: 5025, total: 28474 });
  });

  it('sin efectivo no hay descuento', () => {
    expect(calcularTotalesVenta([{ precio: 1000, cantidad: 2 }], 'Transferencia')).toEqual({ subtotal: 2000, rate: 0, discount: 0, total: 2000 });
  });
});

describe('stock', () => {
  it('clasifica el nivel de stock', () => {
    expect(stockLevel(0)).toBe('out');
    expect(stockLevel(3)).toBe('low');
    expect(stockLevel(10)).toBe('ok');
    expect(stockLabel(0)).toBe('Sin stock');
  });
});
