// Formatos compartidos del panel admin.
// Todos los montos se muestran en pesos sin centavos y todas las fechas en es-AR.

const moneyFormatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** $ 12.500 — sin centavos. */
export function money(value) {
  const number = Number(value);
  return moneyFormatter.format(Number.isFinite(number) ? Math.round(number) : 0).replace(/\u00a0/g, ' ');
}

/**
 * Convierte '2026-12-08', '2026-12-08T14:20:00' o un Date en Date local.
 * Las fechas sin hora se interpretan en hora local para no correrse un día.
 */
export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const text = String(value);
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** 08/12/2026 (o 08/12 sin año). Armado a mano para que no dependa del navegador. */
export function formatDate(value, { withYear = true } = {}) {
  const date = toDate(value);
  if (!date) return '—';
  const pad = (n) => String(n).padStart(2, '0');
  const base = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
  return withYear ? `${base}/${date.getFullYear()}` : base;
}

/** 14:20 */
export function formatTime(value) {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** "Hoy", "Ayer", "Lunes 7" o "07/11/2026" para fechas viejas. */
export function formatDayLabel(value, now = new Date()) {
  const date = toDate(value);
  if (!date) return 'Sin fecha';
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (diffDays === 0) return 'Hoy';
  if (diffDays === 1) return 'Ayer';
  if (diffDays > 1 && diffDays < 7) {
    const weekday = date.toLocaleDateString('es-AR', { weekday: 'long' });
    return `${capitalize(weekday)} ${date.getDate()}`;
  }
  return formatDate(date);
}

/** Clave de agrupación por día: '2026-12-08'. */
export function dayKey(value) {
  const date = toDate(value);
  if (!date) return 'sin-fecha';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function capitalize(text) {
  const value = String(text || '');
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Agrupa una lista por día conservando el orden recibido. */
export function groupByDay(items, getDate) {
  const groups = [];
  const byKey = new Map();
  items.forEach((item) => {
    const raw = getDate(item);
    const key = dayKey(raw);
    if (!byKey.has(key)) {
      const group = { key, label: formatDayLabel(raw), items: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    byKey.get(key).items.push(item);
  });
  return groups;
}

/** Deja solo dígitos de un precio escrito como "450.000" o "$ 450.000". */
export function parseMoneyInput(value) {
  const digits = String(value ?? '').replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

/** Formatea un monto mientras se escribe: "45000" → "45.000". */
export function typingMoney(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits ? Number(digits).toLocaleString('es-AR') : '';
}

/** Fecha local de hoy en formato YYYY-MM-DD (para inputs type="date"). */
export function todayISO(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

/** "Bienvenido, Ana", o "Bienvenido a Moli-Cell" si la cuenta no tiene nombre. */
export function greeting(user) {
  const name = String(user?.nombre || '').trim().split(' ')[0];
  return name ? `Bienvenido, ${name}` : 'Bienvenido a Moli-Cell';
}
