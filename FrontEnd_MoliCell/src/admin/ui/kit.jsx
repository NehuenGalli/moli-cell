import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Banknote, Check, ChevronDown, ChevronLeft, ChevronRight, Minus, MoreHorizontal, Package, Plus, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useDismiss } from './usePanel';
import { statusTone } from '../utils/status';
import { typingMoney } from '../utils/format';

/* ───────────── Botones ───────────── */

/** Botón, o link si recibe `to` (interno) o `href` (externo). tone: '', lime, outline, on-dark, ghost, ghost-red, red, wa */
export function Button({ tone = '', size = '', full, icon: Icon, busy, busyText, children, className = '', to, href, ...rest }) {
  const classes = `adm-btn ${tone} ${size} ${full ? 'full' : ''} ${className}`;
  const content = (
    <>
      {busy ? <i className="adm-spin" aria-hidden="true" /> : Icon && <Icon size={18} strokeWidth={2.2} aria-hidden="true" />}
      <span>{busy && busyText ? busyText : children}</span>
    </>
  );
  if (to) return <Link to={to} className={classes} {...rest}>{content}</Link>;
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" className={classes} {...rest}>{content}</a>;
  return <button type="button" className={classes} aria-busy={busy || undefined} {...rest} disabled={busy || rest.disabled}>{content}</button>;
}

export function IconButton({ icon: Icon, label, tone = '', size = 20, ...rest }) {
  return (
    <button type="button" className={`adm-icon ${tone}`} aria-label={label} title={label} {...rest}>
      <Icon size={size} aria-hidden="true" />
    </button>
  );
}

/** Grupo de botones donde se elige uno. options: [{ value, label, count }]. kind: chip (filtros) u opt (formularios). */
export function Choices({ label, options, value, onChange, kind = 'chip', scroll = false }) {
  return (
    <div className={`adm-chips ${scroll ? 'scroll' : ''}`} role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" className={`adm-chip ${kind === 'opt' ? 'adm-opt' : ''}`} aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
          {option.label}
          {option.count !== undefined && option.count !== null && <> <span>{option.count}</span></>}
        </button>
      ))}
    </div>
  );
}

export function OptionGroup({ legend, ...props }) {
  return (
    <fieldset className="adm-fieldset">
      <legend>{legend}</legend>
      <Choices {...props} label={legend} kind="opt" />
    </fieldset>
  );
}

/* ───────────── Campos ───────────── */

/** Campo con etiqueta. `money` muestra el $ y pone los puntos de miles mientras se escribe. */
export function Field({ label, value, onChange, money: isMoney, icon: Icon, error, hint, hintTone = '', after, rows, id, className = '', ...rest }) {
  const autoId = useId();
  const fieldId = id || autoId;
  const Tag = rows ? 'textarea' : 'input';
  const describedBy = error || hint ? `${fieldId}-info` : undefined;
  return (
    <div className={`adm-field ${className}`}>
      <label htmlFor={fieldId}>{label}</label>
      <div className="adm-input-wrap">
        {isMoney && <span className="pre" aria-hidden="true">$</span>}
        {Icon && <span className="pre icon" aria-hidden="true"><Icon size={20} /></span>}
        <Tag
          id={fieldId}
          className="adm-input"
          value={value}
          rows={rows}
          inputMode={isMoney ? 'numeric' : undefined}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(event) => onChange(isMoney ? typingMoney(event.target.value) : event.target.value)}
          {...rest}
        />
        {after && <span className="post">{after}</span>}
      </div>
      {error ? <span className="adm-error" id={describedBy}>{error}</span> : hint && <span className={`adm-hint ${hintTone}`} id={describedBy}>{hint}</span>}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, label = placeholder, ...rest }) {
  return (
    <div className="adm-search">
      <Search size={20} strokeWidth={2.2} aria-hidden="true" />
      <input type="search" className="adm-input" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={label} autoComplete="off" {...rest} />
      {value && <IconButton icon={X} label="Limpiar búsqueda" size={18} onClick={() => onChange('')} />}
    </div>
  );
}

export function Switch({ label, hint, checked, onChange, disabled = false }) {
  return (
    <label className="adm-switch">
      <span>{label}{hint && <small>{hint}</small>}</span>
      <input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

/** − cantidad + */
export function Stepper({ value, min = 1, max = Infinity, onChange, label = 'Cantidad', disabled = false, tone = '', inputId }) {
  return (
    <span className="adm-stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={disabled || value <= min} aria-label={`Restar uno a ${label.toLowerCase()}`}><Minus size={16} strokeWidth={2.6} /></button>
      {inputId ? (
        <input id={inputId} inputMode="numeric" value={value} disabled={disabled} onFocus={(event) => event.target.select()} onChange={(event) => onChange(Math.min(max, Number(event.target.value.replace(/\D/g, '').slice(0, 6))))} />
      ) : (
        <output className={tone} aria-live="polite">{value}</output>
      )}
      <button type="button" onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label={`Sumar uno a ${label.toLowerCase()}`}><Plus size={16} strokeWidth={2.6} /></button>
    </span>
  );
}

/* ───────────── Desplegables ───────────── */

/** Lista para elegir un valor. Se maneja con mouse, dedo o teclado. options: [{ value, label }] */
export function Select({ label, prefix, value, options, onChange, align = 'right', trigger, disabled }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useDismiss(open, () => setOpen(false));
  const selected = Math.max(0, options.findIndex((option) => option.value === value));

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active, id]);

  const show = () => {
    setActive(selected);
    setOpen(true);
  };
  const choose = (index) => {
    setOpen(false);
    if (options[index].value !== value) onChange(options[index].value);
  };
  const handleKeyDown = (event) => {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        show();
      }
      return;
    }
    const last = options.length - 1;
    const moves = { ArrowDown: Math.min(active + 1, last), ArrowUp: Math.max(active - 1, 0), Home: 0, End: last };
    if (event.key in moves) {
      event.preventDefault();
      setActive(moves[event.key]);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div className="adm-drop" ref={ref}>
      <button
        type="button"
        role="combobox"
        className={trigger || 'adm-select'}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={handleKeyDown}
      >
        <span>{prefix && <em>{prefix} </em>}{options[selected]?.label}</span>
        <ChevronDown size={16} strokeWidth={2.6} aria-hidden="true" />
      </button>
      {open && (
        <ul className={`adm-pop scroll ${align}`} role="listbox" id={`${id}-list`} aria-label={label}>
          {options.map((option, index) => (
            <li
              key={option.value}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === selected}
              className={`adm-item ${index === active ? 'active' : ''}`}
              style={{ cursor: 'pointer' }}
              onPointerEnter={() => setActive(index)}
              onClick={() => choose(index)}
            >
              <span>{option.label}</span>
              {index === selected && <Check size={18} strokeWidth={2.6} aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Menú ⋯ de una fila. items: [{ label, icon, onSelect, danger }] (null = separador) */
export function RowMenu({ label, items }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));
  return (
    <span className="adm-drop" ref={ref}>
      <button type="button" className="adm-icon muted" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <MoreHorizontal size={20} aria-hidden="true" />
      </button>
      {open && (
        <div className="adm-pop right" role="menu">
          {items.map((item, index) =>
            item ? (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className={`adm-item ${item.danger ? 'danger' : ''}`}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                <item.icon size={19} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            ) : (
              <hr key={`sep-${index}`} className="adm-sep" />
            )
          )}
        </div>
      )}
    </span>
  );
}

/* ───────────── Página ───────────── */

/** stats: [{ label, value }] */
export function PageHeader({ title, stats = [], children }) {
  return (
    <header className="adm-head">
      <h1>{title}</h1>
      {stats.length > 0 && (
        <dl className="adm-stats">
          {stats.map((stat) => (
            <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>
          ))}
        </dl>
      )}
      {children && <div className="adm-head-actions">{children}</div>}
    </header>
  );
}

export function FilterButton({ count = 0, onClick }) {
  return (
    <button type="button" className="adm-btn outline icon-m" onClick={onClick} aria-label={count ? `Filtros, ${count} activos` : 'Filtros'}>
      <SlidersHorizontal size={18} strokeWidth={2.2} aria-hidden="true" />
      <span>Filtros</span>
      {count > 0 && <span className="count">{count}</span>}
    </button>
  );
}

/** Filtros aplicados, con ✕ para quitarlos. filters: [{ key, label, onRemove }] */
export function ActiveFilters({ filters, onClearAll }) {
  if (!filters.length) return null;
  return (
    <div className="adm-active-filters" role="group" aria-label="Filtros aplicados">
      {filters.map((filter) => (
        <span key={filter.key} className="adm-filter-tag">
          {filter.label}
          <IconButton icon={X} size={16} label={`Quitar filtro ${filter.label}`} onClick={filter.onRemove} />
        </span>
      ))}
      {filters.length > 1 && <Button tone="ghost" size="sm" onClick={onClearAll}>Limpiar todo</Button>}
    </div>
  );
}

export function StatusBadge({ status, label }) {
  // "En Proceso" → "En proceso": misma forma de escribir en todo el panel.
  const text = label || (status ? String(status).charAt(0).toUpperCase() + String(status).slice(1).toLowerCase() : '');
  return <span className={`adm-badge ${statusTone(status)}`}>{text}</span>;
}

/** Foto del producto, o un reemplazo si no tiene o no carga. */
export function Thumb({ src, size = 44 }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const style = { width: size, height: size };
  if (!src || failedSrc === src) {
    return <span className="adm-thumb adm-thumb-empty" style={style} aria-hidden="true"><Package size={Math.round(size * 0.45)} strokeWidth={1.8} /></span>;
  }
  return <img src={src} alt="" className="adm-thumb" style={style} loading="lazy" onError={() => setFailedSrc(src)} />;
}

/** Marca de una venta libre, en el lugar de la foto. */
export function FreeSaleMark() {
  return <span className="adm-thumb adm-thumb-empty lime" style={{ width: 44, height: 44 }} aria-hidden="true"><Banknote size={21} /></span>;
}

/** Dos renglones de una celda. Con onClick abre el detalle. */
export function TwoLines({ title, sub, before, onClick, label }) {
  const content = <>{before}<span><strong>{title}</strong>{sub && <small>{sub}</small>}</span></>;
  return onClick
    ? <button type="button" className="adm-two" onClick={onClick} aria-label={label}>{content}</button>
    : <div className="adm-two">{content}</div>;
}

export function Totals({ label, value, size = '' }) {
  return <div className={`adm-total ${size}`}><span>{label}</span><strong>{value}</strong></div>;
}

/** rows: [[término, valor]]. Se saltean los vacíos. */
export function Details({ rows }) {
  return (
    <dl className="adm-dl">
      {rows.filter(Boolean).map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

export function ProgressBar({ value, label }) {
  const percent = Math.max(0, Math.min(100, Math.round(value)));
  return <span className="adm-bar" role="img" aria-label={label || `${percent} %`}><i style={{ width: `${percent}%` }} /></span>;
}

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="adm-empty">
      {Icon && <span className="bubble" aria-hidden="true"><Icon size={28} /></span>}
      <strong>{title}</strong>
      {children && <span>{children}</span>}
      {action}
    </div>
  );
}

export function Loading({ label = 'Cargando…', rows = 5 }) {
  return (
    <div className="adm-skeleton" role="status">
      <span className="adm-sr">{label}</span>
      {Array.from({ length: rows }, (_, index) => <div key={index} aria-hidden="true"><i /><i /><i /></div>)}
    </div>
  );
}

export function ErrorBanner({ title, message, onRetry }) {
  return (
    <div className="adm-alert" role="alert">
      <AlertTriangle size={24} aria-hidden="true" />
      <div><strong>{title}</strong>{message}</div>
      {onRetry && <Button tone="outline" size="sm" icon={RefreshCw} onClick={onRetry}>Reintentar</Button>}
    </div>
  );
}

export function FormError({ children }) {
  return children ? <p className="adm-error" role="alert">{children}</p> : null;
}

export function Pagination({ pagination = {}, itemLabel, onChange }) {
  const total = Math.max(1, Number(pagination.totalPages) || 1);
  const page = Math.min(total, Math.max(1, Number(pagination.currentPage) || 1));
  const items = Number(pagination.totalItems) || 0;
  if (total <= 1) return null;
  const first = Math.max(1, Math.min(page - 1, total - 2));
  const pages = Array.from({ length: Math.min(3, total) }, (_, index) => first + index);
  const number = (n) => <button key={n} type="button" className="n" aria-current={n === page ? 'page' : undefined} aria-label={`Página ${n}`} onClick={() => n !== page && onChange(n)}>{n}</button>;
  return (
    <nav className="adm-pages adm-foot" aria-label="Paginación">
      <p>{items.toLocaleString('es-AR')} {itemLabel}</p>
      <div>
        <IconButton icon={ChevronLeft} label="Página anterior" disabled={page === 1} onClick={() => onChange(page - 1)} />
        {pages[0] > 1 && <>{number(1)}{pages[0] > 2 && <span className="adm-muted" aria-hidden="true">…</span>}</>}
        {pages.map(number)}
        {pages.at(-1) < total && <>{pages.at(-1) < total - 1 && <span className="adm-muted" aria-hidden="true">…</span>}{number(total)}</>}
        <IconButton icon={ChevronRight} label="Página siguiente" disabled={page === total} onClick={() => onChange(page + 1)} />
      </div>
    </nav>
  );
}
