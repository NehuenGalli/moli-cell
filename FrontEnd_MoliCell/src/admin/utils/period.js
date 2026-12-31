import { todayISO } from './format';

/** Mes actual: así abren Pedidos, Gastos y Ganancias. */
export const initialPeriod = () => {
  const today = todayISO();
  return { periodo: 'mes', mes: today.slice(0, 7), fecha: today, desde: today, hasta: today };
};

/** Solo los parámetros que corresponden al período elegido. */
export function periodParams({ periodo, mes, fecha, desde, hasta }) {
  if (periodo === 'mes') return { periodo, mes };
  if (periodo === 'personalizado') return { periodo, desde, hasta };
  return { periodo, fecha };
}
