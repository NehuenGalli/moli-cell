import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Choices, IconButton } from './kit';
import { useDismiss } from './usePanel';
import { capitalize, dayKey, formatDate, toDate, todayISO } from '../utils/format';

const TYPES = [
  { value: 'mes', label: 'Mes' },
  { value: 'semana', label: 'Semana' },
  { value: 'dia', label: 'Día' },
  { value: 'personalizado', label: 'Entre fechas' },
];
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const WEEKDAYS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];

const monthKey = (year, month) => `${year}-${String(month + 1).padStart(2, '0')}`;
const addDays = (iso, days) => {
  const date = toDate(iso);
  date.setDate(date.getDate() + days);
  return dayKey(date);
};
/** Lunes a domingo de la semana de esa fecha. */
const weekOf = (iso) => {
  const monday = addDays(iso, -((toDate(iso).getDay() + 6) % 7));
  return [monday, addDays(monday, 6)];
};
const short = (iso) => formatDate(iso, { withYear: false });
const monthLabel = (year, month) => capitalize(new Date(year, month, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }).replace(' de ', ' '));

function periodLabel({ periodo, mes, fecha, desde, hasta }) {
  if (periodo === 'mes') {
    const [year, month] = mes.split('-').map(Number);
    return monthLabel(year, month - 1);
  }
  if (periodo === 'dia') return fecha === todayISO() ? 'Hoy' : formatDate(fecha);
  const [from, to] = periodo === 'semana' ? weekOf(fecha) : [desde, hasta];
  return `${short(from)} al ${short(to)}`;
}

function Calendar({ from, to, onPick }) {
  const start = toDate(to || from) || new Date();
  const [view, setView] = useState({ year: start.getFullYear(), month: start.getMonth() });
  const move = (delta) => {
    const next = new Date(view.year, view.month + delta, 1);
    setView({ year: next.getFullYear(), month: next.getMonth() });
  };
  const blanks = (new Date(view.year, view.month, 1).getDay() + 6) % 7;
  const total = new Date(view.year, view.month + 1, 0).getDate();
  return (
    <>
      <div className="adm-cal-head">
        <IconButton icon={ChevronLeft} label="Ver el mes anterior" onClick={() => move(-1)} />
        <span aria-live="polite">{monthLabel(view.year, view.month)}</span>
        <IconButton icon={ChevronRight} label="Ver el mes siguiente" onClick={() => move(1)} />
      </div>
      <div className="adm-days">
        {WEEKDAYS.map((day) => <span key={day} aria-hidden="true">{day}</span>)}
        {Array.from({ length: blanks }, (_, index) => <span key={`b${index}`} />)}
        {Array.from({ length: total }, (_, index) => {
          const iso = `${monthKey(view.year, view.month)}-${String(index + 1).padStart(2, '0')}`;
          return (
            <button
              key={iso}
              type="button"
              aria-label={formatDate(iso)}
              aria-pressed={iso === from || iso === to}
              className={from && to && iso > from && iso < to ? 'between' : ''}
              onClick={() => onPick(iso)}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </>
  );
}

/**
 * ‹ Diciembre 2026 ⌄ › Las flechas pasan al período anterior o siguiente;
 * el centro abre las opciones: mes, semana, día o entre fechas.
 */
export default function PeriodPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(() => Number(value.mes.slice(0, 4)));
  // Rango a medio elegir: se aplica recién con el botón.
  const [draft, setDraft] = useState(null);
  const ref = useDismiss(open, () => setOpen(false));
  const { periodo } = value;
  const today = todayISO();
  const currentMonth = today.slice(0, 7);
  const set = (patch) => onChange({ ...value, ...patch });
  const range = draft || { desde: value.desde, hasta: value.hasta };

  const shift = (delta) => {
    if (periodo === 'mes') {
      const [y, m] = value.mes.split('-').map(Number);
      const next = new Date(y, m - 1 + delta, 1);
      set({ mes: monthKey(next.getFullYear(), next.getMonth()) });
    } else {
      set({ fecha: addDays(value.fecha, delta * (periodo === 'semana' ? 7 : 1)) });
    }
  };
  const atEnd = periodo === 'mes' && value.mes >= currentMonth;
  const pickRange = (iso) => {
    const { desde, hasta } = range;
    if (draft && desde && !hasta && iso >= desde) setDraft({ desde, hasta: iso });
    else setDraft({ desde: iso, hasta: '' });
  };
  const [from, to] = periodo === 'semana' ? weekOf(value.fecha) : [value.fecha, value.fecha];

  return (
    <div className="adm-period" ref={ref}>
      {periodo !== 'personalizado' && <IconButton icon={ChevronLeft} label="Período anterior" onClick={() => shift(-1)} />}
      <button type="button" className="adm-period-label" style={periodo === 'personalizado' ? { padding: '0 18px' } : undefined} aria-haspopup="dialog" aria-expanded={open} aria-label={`Período: ${periodLabel(value)}`} onClick={() => setOpen((v) => !v)}>
        {periodLabel(value)} <ChevronDown size={16} strokeWidth={2.6} aria-hidden="true" />
      </button>
      {periodo !== 'personalizado' && <IconButton icon={ChevronRight} label="Período siguiente" onClick={() => shift(1)} disabled={atEnd} />}

      {open && (
        <div className="adm-pop right" role="dialog" aria-label="Elegir el período">
          <Choices
            label="Tipo de período"
            options={TYPES}
            value={periodo}
            onChange={(next) => {
              setDraft(null);
              set({ periodo: next });
            }}
          />
          {periodo === 'mes' && (
            <>
              <div className="adm-cal-head">
                <IconButton icon={ChevronLeft} label="Año anterior" onClick={() => setYear((y) => y - 1)} />
                <span aria-live="polite">{year}</span>
                <IconButton icon={ChevronRight} label="Año siguiente" onClick={() => setYear((y) => y + 1)} disabled={year >= Number(today.slice(0, 4))} />
              </div>
              <div className="adm-months">
                {MONTHS.map((label, index) => {
                  const key = monthKey(year, index);
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={key === value.mes}
                      disabled={key > currentMonth}
                      onClick={() => {
                        set({ mes: key });
                        setOpen(false);
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {(periodo === 'dia' || periodo === 'semana') && (
            <Calendar
              key={periodo}
              from={from}
              to={to}
              onPick={(iso) => {
                set({ fecha: iso });
                setOpen(false);
              }}
            />
          )}
          {periodo === 'personalizado' && (
            <>
              <Calendar key={periodo} from={range.desde} to={range.hasta} onPick={pickRange} />
              <div className="adm-row" style={{ justifyContent: 'space-between' }}>
                <span className="adm-num" style={{ fontWeight: 600 }}>{range.hasta ? `${short(range.desde)} al ${short(range.hasta)}` : `Desde el ${short(range.desde)}, elegí hasta cuándo`}</span>
                <Button
                  size="sm"
                  disabled={!range.hasta}
                  onClick={() => {
                    set(range);
                    setDraft(null);
                    setOpen(false);
                  }}
                >
                  Aplicar
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
