import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchAdminGanancias } from '../services/adminApi';
import { ErrorBanner, IconButton, Loading, PageHeader, Totals, TwoLines } from '../ui/kit';
import PeriodPicker from '../ui/PeriodPicker';
import { useIsMobile } from '../ui/useMediaQuery';
import { formatDate, money } from '../utils/format';
import { paymentLabel } from '../utils/payments';
import { initialPeriod, periodParams } from '../utils/period';
import './AdminProfitsPage.css';

const ROWS = 8;

// Los servicios traen fecha y hora en UTC: se muestra el día de acá.
const day = (value) =>
  !value ? '—' : String(value).includes('T')
    ? new Date(value).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit' })
    : formatDate(value, { withYear: false });

const saleName = (sale) => {
  if (sale.es_libre) return 'Venta libre';
  if (!sale.producto_principal) return sale.codigo_venta || `Venta #${sale.id}`;
  const others = Number(sale.cantidad_productos) - 1;
  return others > 0 ? `${sale.producto_principal} y ${others} más` : sale.producto_principal;
};
const saleCostText = (sale) => (sale.es_libre ? 'Sin costo' : money(sale.costo_productos));

// row: fecha, título, renglón chico, [columnas del medio], importe
const TABS = {
  ventas: {
    label: 'Ventas', title: 'Venta', columns: ['Costo', 'Ganancia'], amount: 'Monto', path: '/admin/ventas', empty: 'No hubo ventas en este período.',
    row: (v) => [v.fecha, saleName(v), `${v.codigo_venta}, ${paymentLabel(v.metodo_pago)}`, [saleCostText(v), money(Number(v.monto) - Number(v.costo_productos))], v.monto],
  },
  servicios: {
    label: 'Servicios', title: 'Cliente', columns: ['Equipo', 'Estado'], amount: 'Monto', path: '/admin/reparaciones', pathLabel: 'Servicio técnico', empty: 'No hubo reparaciones listas en este período.',
    row: (s) => [s.fecha_reconocimiento, s.cliente_nombre || 'Sin nombre', s.codigo_seguimiento, [s.dispositivo, s.estado], s.presupuesto_estimado],
  },
  gastos: {
    label: 'Gastos', title: 'Detalle', columns: ['Categoría'], amount: 'Monto', path: '/admin/gastos', empty: 'No hubo gastos en este período.',
    row: (g) => [g.fecha, g.descripcion, g.proveedor, [g.categoria], g.monto],
  },
  deudas: {
    label: 'Deudas nuevas', title: 'Persona', columns: ['Origen', 'Ya pagó'], amount: 'Total', path: '/admin/deudores', pathLabel: 'Deudores', empty: 'No se anotaron deudas en este período.',
    row: (d) => [d.fecha, d.persona_nombre, d.concepto, [d.origen, money(d.monto_pagado)], d.monto_total],
  },
  cobros: {
    label: 'Cobros', title: 'Persona', columns: ['Nota'], amount: 'Monto', path: '/admin/deudores', pathLabel: 'Deudores', empty: 'No se cobraron deudas en este período.',
    row: (c) => [c.fecha, c.persona_nombre, c.concepto, [c.notas || '—'], c.monto],
  },
};

function Lines({ rows }) {
  return <dl>{rows.map(([label, value, note]) => <div key={label}><dt>{label}{note && <small>{note}</small>}</dt><dd>{money(value)}</dd></div>)}</dl>;
}

function Movements({ detail, limit, isMobile }) {
  const [active, setActive] = useState('ventas');
  const [page, setPage] = useState(1);
  const tab = TABS[active];
  const items = detail[active] || [];
  const pages = Math.max(1, Math.ceil(items.length / ROWS));
  const visible = items.slice((page - 1) * ROWS, page * ROWS);
  const numeric = active === 'ventas';

  return (
    <section className="adm-card profits-detail" aria-label="Movimientos">
      <div className="profits-tabs" role="tablist" aria-label="Tipo de movimiento">
        {Object.entries(TABS).map(([key, { label }]) => (
          <button key={key} type="button" role="tab" aria-selected={active === key} onClick={() => { setActive(key); setPage(1); }}>{label} <span>{(detail[key] || []).length >= limit ? `${limit}+` : (detail[key] || []).length}</span></button>
        ))}
      </div>
      {items.length === 0 ? (
        <p className="adm-muted" style={{ padding: '24px 14px' }}>{tab.empty}</p>
      ) : isMobile ? (
        <ul className="adm-mlist">
          {visible.map((item) => {
            const [date, title, sub, middle, amount] = tab.row(item);
            return (
              <li key={item.id} className="adm-mrow">
                <span className="txt"><strong>{title}</strong><small>{active === 'ventas' ? `Costo: ${middle[0].toLowerCase()}` : [sub, middle[0]].filter(Boolean).join(', ')}</small></span>
                <span className="end"><strong>{money(amount)}</strong><small>{day(date)}</small></span>
              </li>
            );
          })}
        </ul>
      ) : (
        <table className="adm-table plain">
          <thead><tr><th scope="col" style={{ width: '10%' }}>Fecha</th><th scope="col" style={{ width: '40%' }}>{tab.title}</th>{tab.columns.map((column) => <th key={column} scope="col" className={numeric ? 'r' : ''}>{column}</th>)}<th scope="col" className="r" style={{ width: '17%' }}>{tab.amount}</th></tr></thead>
          <tbody>
            {visible.map((item) => {
              const [date, title, sub, middle, amount] = tab.row(item);
              return (
                <tr key={item.id}>
                  <td className="adm-num">{day(date)}</td>
                  <td><TwoLines title={title} sub={sub} /></td>
                  {middle.map((value, index) => <td key={index} className={numeric ? 'r' : ''}>{value}</td>)}
                  <td className="r amount">{money(amount)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="profits-foot">
        <span className="adm-small">{items.length >= limit ? `Se muestran los últimos ${limit}` : ''}</span>
        <span className="adm-row">
          <Link className="adm-link" to={tab.path}>Ir a {tab.pathLabel || tab.label}</Link>
          {pages > 1 && (
            <span className="adm-actions">
              <IconButton icon={ChevronLeft} label="Página anterior" disabled={page <= 1} onClick={() => setPage(page - 1)} />
              <strong className="adm-num">{page} de {pages}</strong>
              <IconButton icon={ChevronRight} label="Página siguiente" disabled={page >= pages} onClick={() => setPage(page + 1)} />
            </span>
          )}
        </span>
      </div>
    </section>
  );
}

export default function AdminProfitsPage() {
  const isMobile = useIsMobile();
  const [period, setPeriod] = useState(initialPeriod);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const query = useMemo(() => periodParams(period), [period]);

  useEffect(() => {
    let active = true;
    fetchAdminGanancias(query)
      .then((result) => {
        if (!active) return;
        setData(result);
        setError('');
      })
      .catch((err) => active && setError(err.message || 'Revisá la conexión a internet y probá de nuevo.'));
    return () => {
      active = false;
    };
  }, [query, reloadKey]);

  const summary = data?.resumen || {};
  const free = Number(summary.ingresos_ventas_libres) || 0;
  const net = Number(summary.ganancia_neta) || 0;

  return (
    <div className="adm-page">
      <PageHeader title="Ganancias"><div className="show-m"><PeriodPicker value={period} onChange={setPeriod} /></div></PageHeader>
      {error && <ErrorBanner title="No se pudo calcular la ganancia" message={error} onRetry={() => setReloadKey((key) => key + 1)} />}
      {!data ? (
        !error && <Loading label="Calculando las ganancias…" />
      ) : (
        <div className="profits">
          <div className="adm-card profits-sum">
            <div className={`profits-net ${net < 0 ? 'loss' : ''}`}>
              <h2>{net < 0 ? 'Pérdida neta' : 'Ganancia neta'}, {day(summary.desde)} al {day(summary.hasta)}</h2>
              <p className="adm-num">{money(net)}</p>
            </div>
            <section aria-label="Lo que entró">
              <h3>Entró</h3>
              <Lines
                rows={[
                  ['Ventas con productos', Number(summary.ingresos_ventas || 0) - free],
                  ['Ventas libres', free, 'Sin costo cargado'],
                  ['Servicio técnico', summary.ingresos_servicios, 'Reparaciones listas o entregadas'],
                  ['Cobros de deudas', summary.cobros_deudas],
                ]}
              />
              <hr className="adm-hr" style={{ margin: '14px 0 8px' }} />
              <Totals label="Total" value={money(summary.ingresos_totales)} size="sm" />
            </section>
            <section aria-label="Lo que salió">
              <h3>Salió</h3>
              <Lines
                rows={[
                  ['Costo de los productos', summary.costo_productos],
                  ['Gastos', summary.gastos],
                  ['Deudas nuevas', summary.deudas_generadas, 'Vendido y todavía sin cobrar'],
                ]}
              />
              <hr className="adm-hr" style={{ margin: '14px 0 8px' }} />
              <Totals label="Total" value={money(summary.egresos_totales)} size="sm" />
            </section>
          </div>
          <Movements key={`${summary.desde}-${summary.hasta}`} detail={data.detalle || {}} limit={data.detalle?.limite_por_seccion || 30} isMobile={isMobile} />
        </div>
      )}
    </div>
  );
}
