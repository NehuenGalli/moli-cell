import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banknote, Eye, Plus, Printer, Receipt, SearchX, Trash2 } from 'lucide-react';
import { deleteAdminVenta, fetchAdminVentas } from '../services/adminApi';
import { SaleTicket } from '../components/Tickets';
import {
  ActiveFilters, Button, Choices, Details, Empty, ErrorBanner, Field, FilterButton, FreeSaleMark, IconButton,
  Loading, OptionGroup, PageHeader, Pagination, RowMenu, SearchBox, Thumb, Totals, TwoLines,
} from '../ui/kit';
import Panel from '../ui/Panel';
import { useConfirm, useToast } from '../ui/feedbackContext';
import { useOpenFromUrl, usePanel } from '../ui/usePanel';
import { useIsMobile } from '../ui/useMediaQuery';
import { formatDate, formatDayLabel, formatTime, groupByDay, money, parseMoneyInput, todayISO, typingMoney } from '../utils/format';
import { PAYMENT_METHODS, paymentLabel } from '../utils/payments';
import { isFreeSale, saleCode, saleCost, saleDate, saleProducts, saleProfit, saleTitle, saleUnits, units } from '../utils/ventas';

const TYPES = [
  { value: 'todas', label: 'Todas' },
  { value: 'productos', label: 'Con productos' },
  { value: 'libre', label: 'Libres' },
];
const PERIODS = [
  { value: 'todas', label: 'Todas' },
  { value: 'dia', label: 'Un día' },
  { value: 'semana', label: 'Última semana' },
  { value: 'mes', label: 'Último mes' },
];
const DEFAULT_FILTERS = { tipo: 'todas', periodo: 'todas', fecha: '', metodoPago: 'todos', minMonto: '', maxMonto: '' };

const saleSub = (sale) => `${saleCode(sale)}, ${isFreeSale(sale) ? 'sin costo' : units(saleUnits(sale))}`;
const saleMark = (sale) => (isFreeSale(sale) ? <FreeSaleMark /> : <Thumb src={saleProducts(sale)[0]?.img_url} />);

function SalesFilters({ initial, onClose, onApply }) {
  const [draft, setDraft] = useState(initial);
  const set = (patch) => setDraft((current) => ({ ...current, ...patch }));
  return (
    <Panel
      sheet
      title="Filtros"
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft.periodo === 'dia' && !draft.fecha ? { ...draft, fecha: todayISO() } : draft);
      }}
      footer={
        <>
          <Button tone="outline" onClick={() => setDraft(DEFAULT_FILTERS)}>Limpiar</Button>
          <Button type="submit">Ver resultados</Button>
        </>
      }
    >
      <OptionGroup legend="Tipo de venta" options={TYPES} value={draft.tipo} onChange={(tipo) => set({ tipo })} />
      <OptionGroup legend="Fecha" options={PERIODS} value={draft.periodo} onChange={(periodo) => set({ periodo })} />
      {draft.periodo === 'dia' && <Field label="Día" type="date" max={todayISO()} value={draft.fecha || todayISO()} onChange={(fecha) => set({ fecha })} />}
      <OptionGroup legend="Forma de pago" options={[{ value: 'todos', label: 'Todas' }, ...PAYMENT_METHODS]} value={draft.metodoPago} onChange={(metodoPago) => set({ metodoPago })} />
      <div className="adm-pair">
        <Field label="Monto desde" money placeholder="Mínimo" value={draft.minMonto} onChange={(minMonto) => set({ minMonto })} />
        <Field label="Hasta" money placeholder="Máximo" value={draft.maxMonto} onChange={(maxMonto) => set({ maxMonto })} />
      </div>
    </Panel>
  );
}

function SaleDetail({ sale, onClose, onPrint, onDelete, deleting }) {
  const free = isFreeSale(sale);
  const profit = saleProfit(sale);
  const when = `${formatDayLabel(saleDate(sale))}, ${formatTime(saleDate(sale))}`;
  return (
    <Panel
      title={free ? 'Venta libre' : saleCode(sale)}
      subtitle={free ? `${saleCode(sale)}, ${when.charAt(0).toLowerCase()}${when.slice(1)}` : when}
      onClose={onClose}
      footer={<Button icon={Printer} onClick={() => onPrint(sale)}>Imprimir ticket</Button>}
    >
      {free ? (
        <>
          <Totals label="Total cobrado" value={money(sale.monto)} size="big" />
          <hr className="adm-hr" />
          <Details rows={[['Forma de pago', paymentLabel(sale.metodo_pago)], ['Productos', 'Ninguno'], ['Costo', 'Sin cargar']]} />
          <p className="adm-tint adm-muted">Suma a los ingresos por el total, porque no tiene un costo asociado.</p>
        </>
      ) : (
        <>
          {saleProducts(sale).map((item) => (
            <div className="adm-line" key={item.producto_id}>
              <Thumb src={item.img_url} />
              <span><strong>{item.name || `Producto #${item.producto_id}`}</strong><span className="adm-small adm-num">{item.cantidad} × {money(item.precio)}</span></span>
              <strong>{money(item.cantidad * item.precio)}</strong>
            </div>
          ))}
          <hr className="adm-hr" />
          <Details
            rows={[
              ['Forma de pago', paymentLabel(sale.metodo_pago)],
              Number(sale.descuento_monto) > 0 && ['Subtotal', money(sale.subtotal)],
              Number(sale.descuento_monto) > 0 && [`${Number(sale.descuento_porcentaje)}% de descuento en efectivo`, `− ${money(sale.descuento_monto)}`],
            ]}
          />
          <Totals label="Total cobrado" value={money(sale.monto)} />
          <div className="adm-tint">
            <Details rows={[['Costo', money(saleCost(sale))], ['Ganancia', <strong key="g" className={profit < 0 ? 'adm-red' : 'adm-green'}>{money(profit)}</strong>]]} />
          </div>
        </>
      )}
      <div className="adm-danger-zone">
        <Button tone="ghost-red" size="sm" icon={Trash2} onClick={() => onDelete(sale)} busy={deleting} busyText="Eliminando…">Eliminar venta</Button>
        <p className="adm-small">{free ? 'Sale de las ganancias. No cambia el stock.' : 'Devuelve el stock y sale de las ganancias.'}</p>
      </div>
    </Panel>
  );
}

export default function AdminSalesPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const panel = usePanel();
  const [sales, setSales] = useState([]);
  const [pagination, setPagination] = useState({});
  const [summary, setSummary] = useState({});
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const lastSearch = useRef('');

  // Enlaces viejos: /admin/ventas?nueva=1
  useOpenFromUrl('nueva', () => navigate('/admin/ventas/nueva', { replace: true }));

  const query = useMemo(() => {
    const params = { page, limit: 15 };
    if (search.trim()) params.search = search.trim();
    if (filters.tipo !== 'todas') params.tipo = filters.tipo;
    if (filters.periodo === 'dia') params.fecha = filters.fecha;
    else if (filters.periodo !== 'todas') params.filtro = filters.periodo;
    if (filters.metodoPago !== 'todos') params.metodo_pago = filters.metodoPago;
    if (filters.minMonto) params.min_monto = parseMoneyInput(filters.minMonto);
    if (filters.maxMonto) params.max_monto = parseMoneyInput(filters.maxMonto);
    return params;
  }, [filters, page, search]);

  useEffect(() => {
    let active = true;
    // Se espera a que termine de escribir; los demás cambios se aplican al momento.
    const typing = lastSearch.current !== search;
    lastSearch.current = search;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const result = await fetchAdminVentas(query);
        if (!active) return;
        setSales(result?.data || []);
        setPagination(result?.pagination || {});
        setSummary(result?.resumen_mes_actual || {});
        setError('');
      } catch (err) {
        if (active) setError(err.message || 'Revisá la conexión a internet y probá de nuevo.');
      } finally {
        if (active) setLoading(false);
      }
    }, typing ? 300 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, reloadKey, search]);

  const reload = () => setReloadKey((key) => key + 1);
  const updateFilters = (next) => {
    setFilters(next);
    setPage(1);
  };

  const remove = async (sale) => {
    const free = isFreeSale(sale);
    const ok = await confirm({
      title: free ? '¿Eliminar esta venta libre?' : `¿Eliminar la venta ${saleCode(sale)}?`,
      message: free
        ? `Son ${money(sale.monto)} que dejan de contar en las ganancias. El stock no cambia.`
        : `${saleUnits(sale) === 1 ? 'Se devuelve 1 unidad' : `Se devuelven ${saleUnits(sale)} unidades`} al stock y deja de contar en las ganancias.`,
      confirmText: 'Eliminar venta',
      tone: 'danger',
    });
    if (!ok) return;
    setDeletingId(sale.id);
    try {
      await deleteAdminVenta(sale.id);
      panel.show(null);
      toast.success(free ? 'Venta eliminada' : 'Venta eliminada. Se devolvió el stock');
      reload();
    } catch (err) {
      toast.error(err.message || 'No se pudo eliminar la venta.');
    } finally {
      setDeletingId(null);
    }
  };

  const activeFilters = [];
  const drop = (patch) => () => updateFilters({ ...filters, ...patch });
  if (filters.periodo !== 'todas') activeFilters.push({ key: 'periodo', label: filters.periodo === 'dia' ? formatDate(filters.fecha) : PERIODS.find((p) => p.value === filters.periodo).label, onRemove: drop({ periodo: 'todas', fecha: '' }) });
  if (filters.metodoPago !== 'todos') activeFilters.push({ key: 'pago', label: paymentLabel(filters.metodoPago), onRemove: drop({ metodoPago: 'todos' }) });
  if (filters.minMonto) activeFilters.push({ key: 'min', label: `Desde $ ${typingMoney(filters.minMonto)}`, onRemove: drop({ minMonto: '' }) });
  if (filters.maxMonto) activeFilters.push({ key: 'max', label: `Hasta $ ${typingMoney(filters.maxMonto)}`, onRemove: drop({ maxMonto: '' }) });

  const filtered = activeFilters.length > 0 || filters.tipo !== 'todas' || Boolean(search.trim());
  const clearAll = () => {
    setSearch('');
    updateFilters(DEFAULT_FILTERS);
  };
  const month = new Date().toLocaleDateString('es-AR', { month: 'long' });
  const selected = panel.type === 'detail' ? sales.find((sale) => sale.id === panel.current.id) : null;
  const openDetail = (sale) => panel.open({ type: 'detail', id: sale.id });
  const groups = groupByDay(sales, saleDate);
  const number = (value) => Number(value || 0).toLocaleString('es-AR');

  return (
    <div className="adm-page">
      <PageHeader
        title="Ventas"
        stats={[
          { label: `Recaudado en ${month}`, value: money(summary.total_recaudado) },
          { label: 'Ventas', value: number(summary.total_ventas) },
          { label: 'Unidades', value: number(summary.productos_vendidos) },
        ]}
      >
        <Button tone="outline" icon={Banknote} to="/admin/ventas/nueva?modo=libre">Venta libre</Button>
        <Button tone="lime" icon={Plus} to="/admin/ventas/nueva">Nueva venta</Button>
      </PageHeader>

      <div className="adm-split">
        <div className="adm-list">
          <div className="adm-toolbar">
            <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder={isMobile ? 'Código o producto' : 'Buscar por código o producto'} label="Buscar ventas por código o producto" />
            {isMobile && <FilterButton count={activeFilters.length} onClick={() => panel.open({ type: 'filters' })} />}
            <Choices label="Tipo de venta" scroll options={TYPES} value={filters.tipo} onChange={(tipo) => updateFilters({ ...filters, tipo })} />
            {!isMobile && <FilterButton count={activeFilters.length} onClick={() => panel.open({ type: 'filters' })} />}
          </div>
          <ActiveFilters filters={activeFilters} onClearAll={() => updateFilters(DEFAULT_FILTERS)} />

          {error ? (
            <ErrorBanner title="No se pudieron cargar las ventas" message={error} onRetry={reload} />
          ) : loading && sales.length === 0 ? (
            <Loading label="Cargando ventas…" />
          ) : sales.length === 0 ? (
            filtered
              ? <Empty icon={SearchX} title="No hay ventas con esos filtros" action={<Button tone="outline" onClick={clearAll}>Limpiar filtros</Button>}>Probá con otra búsqueda o sacá los filtros.</Empty>
              : <Empty icon={Receipt} title="Todavía no hay ventas" action={<Button tone="lime" icon={Plus} to="/admin/ventas/nueva">Nueva venta</Button>}>Registrá la primera, con productos o solo con el monto.</Empty>
          ) : groups.map((group) => (
            <section key={group.key} aria-label={group.label} style={{ display: 'contents' }}>
              <h2 className="adm-day">{group.label}</h2>
              {isMobile ? (
                <ul className="adm-mlist">
                  {group.items.map((sale) => (
                    <li key={sale.id}>
                      <button type="button" className="adm-mrow" onClick={() => openDetail(sale)} aria-label={`Ver la venta ${saleCode(sale)}`}>
                        {saleMark(sale)}
                        <span className="txt"><strong>{saleTitle(sale)}</strong><small>{formatTime(saleDate(sale))}, {paymentLabel(sale.metodo_pago)}</small></span>
                        <span className="end"><strong>{money(sale.monto)}</strong></span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '38%' }}>Qué se vendió</th><th scope="col" style={{ width: '8%' }}>Hora</th><th scope="col" style={{ width: '16%' }}>Pago</th>
                      <th scope="col" className="r" style={{ width: '13%' }}>Ganancia</th><th scope="col" className="r" style={{ width: '13%' }}>Monto</th><th scope="col" style={{ width: '12%' }}><span className="adm-sr">Acciones</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((sale) => (
                      <tr key={sale.id} className={selected?.id === sale.id ? 'selected' : ''}>
                        <td><TwoLines before={saleMark(sale)} title={saleTitle(sale)} sub={saleSub(sale)} onClick={() => openDetail(sale)} label={`Ver la venta ${saleCode(sale)}`} /></td>
                        <td className="adm-num">{formatTime(saleDate(sale))}</td>
                        <td>{paymentLabel(sale.metodo_pago)}</td>
                        <td className={`r ${saleProfit(sale) < 0 ? 'adm-red' : ''}`}>{money(saleProfit(sale))}</td>
                        <td className="r amount">{money(sale.monto)}</td>
                        <td className="r">
                          <span className="adm-actions">
                            <IconButton icon={Printer} label="Imprimir ticket" onClick={() => setTicket(sale)} />
                            <RowMenu
                              label={`Más acciones de la venta ${saleCode(sale)}`}
                              items={[
                                { label: 'Ver detalle', icon: Eye, onSelect: () => openDetail(sale) },
                                { label: 'Imprimir ticket', icon: Printer, onSelect: () => setTicket(sale) },
                                null,
                                { label: 'Eliminar venta', icon: Trash2, danger: true, onSelect: () => remove(sale) },
                              ]}
                            />
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          ))}
          <Pagination pagination={pagination} itemLabel="ventas" onChange={setPage} />
        </div>

        {panel.type === 'filters' && <SalesFilters initial={filters} onClose={panel.close} onApply={(next) => { panel.show(null); updateFilters(next); }} />}
        {selected && <SaleDetail key={selected.id} sale={selected} onClose={panel.close} onPrint={setTicket} onDelete={remove} deleting={deletingId === selected.id} />}
      </div>

      {ticket && <SaleTicket sale={ticket} onClose={() => setTicket(null)} />}
    </div>
  );
}
