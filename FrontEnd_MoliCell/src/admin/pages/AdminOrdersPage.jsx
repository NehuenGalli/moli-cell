import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ClipboardList, MessageCircle, PackageCheck, Plus, Store, Truck } from 'lucide-react';
import { createAdminPedido, fetchAdminPedidos, fetchAdminProductos, updateAdminPedidoEstado } from '../services/adminApi';
import {
  Button, Choices, Details, Empty, ErrorBanner, Field, FormError, Loading, OptionGroup, PageHeader, SearchBox,
  StatusBadge, Stepper, Thumb, Totals,
} from '../ui/kit';
import Panel from '../ui/Panel';
import PeriodPicker from '../ui/PeriodPicker';
import { useConfirm, useToast } from '../ui/feedbackContext';
import { useOpenFromUrl, usePanel, useUnsaved } from '../ui/usePanel';
import { useIsMobile } from '../ui/useMediaQuery';
import { formatDate, formatDayLabel, money, todayISO } from '../utils/format';
import { PAYMENT_METHODS, paymentLabel, salePrice } from '../utils/payments';
import { initialPeriod, periodParams } from '../utils/period';
import { whatsAppLink } from '../utils/phone';
import { calcularTotalesVenta } from '../utils/sales';
import './AdminOrdersPage.css';

const DELIVERY = [
  { value: 'Envío', label: 'Envío' },
  { value: 'Retiro en local', label: 'Retiro en el local' },
];
const DELIVERY_FILTER = [
  { value: 'todos', label: 'Todos' },
  { value: 'Envío', label: 'Envíos' },
  { value: 'Retiro en local', label: 'Retiros' },
];
const COLUMNS = [
  { estado: 'Pendiente', title: 'Pendientes', none: 'No hay pedidos por preparar.' },
  { estado: 'Preparado', title: 'Preparados', none: 'No hay pedidos esperando entrega.' },
  { estado: 'Entregado', title: 'Entregados', none: 'No hubo entregas en este período.' },
];
const NEXT_STATUS = {
  Pendiente: { estado: 'Preparado', label: 'Marcar preparado', tone: 'outline' },
  Preparado: { estado: 'Entregado', label: 'Entregar', tone: 'lime' },
};
const DELIVERED_STEP = 10;

// Lo que falta entregar se ve siempre, sea del mes que sea: así no se pierde un pedido
// al cambiar de mes. El período elegido vale para los entregados.
const openRange = () => {
  const year = new Date().getFullYear();
  return { periodo: 'personalizado', desde: `${year - 5}-01-01`, hasta: `${year + 1}-12-31` };
};

const deliveryText = (order) => (order.tipo_entrega === 'Envío' ? order.direccion_entrega || 'Envío' : order.estado === 'Entregado' ? 'Retiró en el local' : 'Retira en el local');
const DeliveryIcon = ({ order }) => (order.tipo_entrega === 'Envío' ? <Truck size={18} aria-hidden="true" /> : <Store size={18} aria-hidden="true" />);
const itemsText = (order) => (order.productos || []).map((item) => (item.cantidad > 1 ? `${item.cantidad} × ${item.name}` : item.name)).join(', ');
const dayOf = (order) => {
  const label = formatDayLabel(String(order.fecha).slice(0, 10));
  return label === 'Hoy' || label === 'Ayer' ? label.toLowerCase() : formatDate(String(order.fecha).slice(0, 10), { withYear: false });
};

/* ───────────── Nuevo pedido ───────────── */

function ProductSearch({ items, onAdd, onError }) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState(null);

  useEffect(() => {
    if (!query.trim()) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const result = await fetchAdminProductos({ page: 1, limit: 6, status: 'activos', search: query.trim() });
        if (active) setProducts(Array.isArray(result) ? result : result?.productos || result?.data || []);
      } catch (err) {
        if (active) onError(err.message || 'No se pudieron buscar los productos.');
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, onError]);

  const change = (value) => {
    setQuery(value);
    if (!value.trim()) setProducts(null);
  };

  return (
    <div>
      <SearchBox value={query} onChange={change} placeholder="Buscar y agregar" label="Buscar producto" onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()} />
      {products && (
        <ul className="order-results">
          {products.length === 0 && <li className="adm-small" style={{ padding: 10 }}>No encontramos “{query.trim()}”.</li>}
          {products.map((product) => {
            const stock = Number(product.stock) || 0;
            const full = (items.find((item) => item.producto_id === product.id)?.cantidad || 0) >= stock;
            return (
              <li key={product.id}>
                <button type="button" className="adm-item" disabled={full} style={full ? { opacity: 0.6 } : undefined} onClick={() => { onAdd(product); change(''); }} aria-label={`Agregar ${product.name}`}>
                  <Thumb src={product.img_url} size={40} />
                  <span>{product.name}<small className="adm-num">{money(salePrice(product))}, {stock > 0 ? `${stock} en stock` : 'sin stock'}</small></span>
                  <Plus size={18} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function OrderForm({ unsaved, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    cliente_nombre: '', cliente_telefono: '', tipo_entrega: 'Retiro en local', direccion_entrega: '',
    metodo_pago: 'Efectivo', fecha: todayISO(), notas: '', productos: [],
  }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useUnsaved(unsaved, dirty, 'Se pierde lo que cargaste.', '¿Descartar el pedido?');

  const set = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    setDirty(true);
    setError('');
  };
  const add = (product) => {
    const stock = Number(product.stock) || 0;
    const existing = form.productos.find((item) => item.producto_id === product.id);
    set({
      productos: existing
        ? form.productos.map((item) => (item === existing ? { ...item, stock, cantidad: Math.min(item.cantidad + 1, stock) } : item))
        : [...form.productos, { producto_id: product.id, name: product.name, img_url: product.img_url, precio: salePrice(product), cantidad: 1, stock }],
    });
  };
  const setQuantity = (id, cantidad) =>
    set({ productos: cantidad <= 0 ? form.productos.filter((item) => item.producto_id !== id) : form.productos.map((item) => (item.producto_id === id ? { ...item, cantidad } : item)) });

  const totals = calcularTotalesVenta(form.productos, form.metodo_pago);

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (form.cliente_nombre.trim().length < 2) return setError('Escribí el nombre del cliente.');
    if (form.tipo_entrega === 'Envío' && form.direccion_entrega.trim().length < 5) return setError('Escribí la dirección de envío.');
    if (!form.productos.length) return setError('Agregá al menos un producto al pedido.');
    setSaving(true);
    setError('');
    try {
      await createAdminPedido({
        ...form,
        direccion_entrega: form.tipo_entrega === 'Envío' ? form.direccion_entrega : null,
        productos: form.productos.map(({ producto_id, cantidad }) => ({ producto_id, cantidad })),
      });
      onSaved();
    } catch (err) {
      setError(err.message || 'No se pudo guardar el pedido.');
      setSaving(false);
    }
  };

  return (
    <Panel
      wide
      title="Nuevo pedido"
      onClose={onClose}
      onSubmit={submit}
      footer={
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {totals.rate > 0 && form.productos.length > 0 && <div className="adm-total adm-green" style={{ fontWeight: 600 }}><span>{totals.rate}% de descuento en efectivo</span><span className="adm-num">− {money(totals.discount)}</span></div>}
          <Totals label="Total" value={money(totals.total)} />
          <Button type="submit" tone="lime" size="lg" full busy={saving} busyText="Guardando…">Guardar pedido</Button>
        </div>
      }
    >
      <div className="adm-pair">
        <Field label="Cliente *" autoCapitalize="words" maxLength={120} value={form.cliente_nombre} onChange={(cliente_nombre) => set({ cliente_nombre })} />
        <Field label="Teléfono" type="tel" inputMode="tel" maxLength={50} value={form.cliente_telefono} onChange={(cliente_telefono) => set({ cliente_telefono })} />
      </div>
      <OptionGroup legend="Entrega *" options={DELIVERY} value={form.tipo_entrega} onChange={(tipo_entrega) => set({ tipo_entrega })} />
      {form.tipo_entrega === 'Envío' && <Field label="Dirección de envío *" maxLength={300} value={form.direccion_entrega} onChange={(direccion_entrega) => set({ direccion_entrega })} />}
      <fieldset className="adm-fieldset">
        <legend>Productos *</legend>
        <ProductSearch items={form.productos} onAdd={add} onError={setError} />
      </fieldset>
      {form.productos.map((item) => (
        <div key={item.producto_id} className="order-item">
          <Thumb src={item.img_url} size={40} />
          <span className="txt">{item.name}<br /><span className="adm-small adm-num">{money(item.precio)} c/u</span></span>
          <Stepper value={item.cantidad} min={0} max={item.stock} label={`Cantidad de ${item.name}`} onChange={(value) => setQuantity(item.producto_id, value)} />
          <strong className="adm-num">{money(item.precio * item.cantidad)}</strong>
        </div>
      ))}
      <OptionGroup legend="Forma de pago *" options={PAYMENT_METHODS} value={form.metodo_pago} onChange={(metodo_pago) => set({ metodo_pago })} />
      <div className="adm-pair">
        <Field label="Fecha *" type="date" value={form.fecha} onChange={(fecha) => set({ fecha })} />
        <Field label="Notas" placeholder="Horario, referencias" maxLength={2000} value={form.notas} onChange={(notas) => set({ notas })} />
      </div>
      <FormError>{error}</FormError>
    </Panel>
  );
}

/* ───────────── Detalle ───────────── */

function OrderDetail({ order, updating, onClose, onChangeStatus }) {
  const next = NEXT_STATUS[order.estado];
  const wa = whatsAppLink(order.cliente_telefono, `Hola ${String(order.cliente_nombre || '').split(' ')[0]}, te escribimos de Moli Cell por tu pedido ${order.codigo_pedido}.`);
  return (
    <Panel
      title={order.cliente_nombre}
      subtitle={`${order.codigo_pedido}, ${dayOf(order)}`}
      onClose={onClose}
      footer={next && <Button tone="lime" size="lg" icon={Check} busy={updating} onClick={() => onChangeStatus(order, next.estado)}>{next.label}</Button>}
    >
      <div><StatusBadge status={order.estado} /></div>
      {(order.productos || []).map((item) => (
        <div className="adm-line" key={item.producto_id}>
          <Thumb src={item.img_url} />
          <span><strong>{item.name}</strong><span className="adm-small adm-num">{item.cantidad} × {money(item.precio)}</span></span>
          <strong>{money(item.cantidad * item.precio)}</strong>
        </div>
      ))}
      <hr className="adm-hr" />
      <Details
        rows={[
          ['Entrega', order.tipo_entrega === 'Envío' ? `Envío a ${order.direccion_entrega}` : 'Retiro en el local'],
          ['Teléfono', order.cliente_telefono || '—'],
          ['Forma de pago', paymentLabel(order.metodo_pago)],
          order.notas && ['Notas', order.notas],
          Number(order.descuento_monto) > 0 && ['Subtotal', money(order.subtotal)],
          Number(order.descuento_monto) > 0 && [`${Number(order.descuento_porcentaje)}% de descuento`, `− ${money(order.descuento_monto)}`],
        ]}
      />
      <Totals label="Total" value={money(order.monto)} />
      {order.venta_id && <p className="adm-tint adm-row"><PackageCheck size={18} aria-hidden="true" />La venta se registró al entregarlo.</p>}
      {order.estado === 'Preparado' && <Button tone="ghost" size="sm" disabled={updating} onClick={() => onChangeStatus(order, 'Pendiente')}>Volver a pendiente</Button>}
      {wa && <Button tone="wa" full icon={MessageCircle} href={wa}>Escribir por WhatsApp</Button>}
    </Panel>
  );
}

/* ───────────── Página ───────────── */

export default function AdminOrdersPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const isMobile = useIsMobile();
  const panel = usePanel();
  const [period, setPeriod] = useState(initialPeriod);
  const [delivery, setDelivery] = useState('todos');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('Pendiente');
  const [deliveredLimit, setDeliveredLimit] = useState(DELIVERED_STEP);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const lastSearch = useRef('');
  useOpenFromUrl('nuevo', () => panel.open({ type: 'form' }));

  const queries = useMemo(() => {
    const base = { tipo_entrega: delivery, search: search.trim(), page: 1 };
    return COLUMNS.map(({ estado }) =>
      estado === 'Entregado' ? { ...base, ...periodParams(period), estado, limit: deliveredLimit } : { ...base, ...openRange(), estado, limit: 100 }
    );
  }, [delivery, deliveredLimit, period, search]);

  useEffect(() => {
    let active = true;
    const typing = lastSearch.current !== search;
    lastSearch.current = search;
    const timer = setTimeout(async () => {
      try {
        const results = await Promise.all(queries.map((params) => fetchAdminPedidos(params)));
        if (!active) return;
        setData(Object.fromEntries(COLUMNS.map(({ estado }, index) => [estado, {
          orders: (results[index]?.pedidos || []).filter((order) => order.estado === estado),
          total: Number(results[index]?.resumen?.cantidad) || 0,
          amount: Number(results[index]?.resumen?.total) || 0,
        }])));
        setError('');
      } catch (err) {
        if (active) setError(err.message || 'Revisá la conexión a internet y probá de nuevo.');
      }
    }, typing ? 300 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [queries, reloadKey, search]);

  const reload = () => setReloadKey((key) => key + 1);

  const changeStatus = async (order, estado) => {
    if (estado === 'Entregado') {
      const ok = await confirm({
        title: `¿Entregar el pedido ${order.codigo_pedido}?`,
        message: `Se registra la venta por ${money(order.monto)}, se descuenta el stock y se suma a las ganancias.`,
        confirmText: 'Entregar',
      });
      if (!ok) return;
    }
    setUpdatingId(order.id);
    try {
      await updateAdminPedidoEstado(order.id, estado);
      toast.success(estado === 'Entregado' ? 'Pedido entregado y venta registrada' : `Pedido marcado como ${estado.toLowerCase()}`);
      reload();
    } catch (err) {
      toast.error(err.message || 'No se pudo actualizar el pedido.');
    } finally {
      setUpdatingId(null);
    }
  };

  const all = data ? Object.values(data).flatMap((column) => column.orders) : [];
  const selected = panel.type === 'detail' ? all.find((order) => order.id === panel.current.id) : null;
  const filtered = Boolean(search.trim()) || delivery !== 'todos';
  const empty = data && all.length === 0;
  const newButton = <Button icon={Plus} onClick={() => panel.open({ type: 'form' })}>Nuevo pedido</Button>;
  const columns = isMobile ? COLUMNS.filter((column) => column.estado === tab) : COLUMNS;

  return (
    <div className="adm-page">
      <PageHeader
        title="Pedidos"
        stats={data && !isMobile ? [
          { label: 'Por entregar', value: money(data.Pendiente.amount + data.Preparado.amount) },
          { label: 'Entregado en el período', value: money(data.Entregado.amount) },
        ] : []}
      >
        {newButton}
      </PageHeader>
      <div className="adm-split">
        <div className="adm-list">
          <div className="adm-toolbar">
            <SearchBox value={search} onChange={setSearch} placeholder="Código, cliente o teléfono" label="Buscar pedidos" />
            {isMobile && <Choices label="Estado" scroll value={tab} onChange={setTab} options={COLUMNS.map(({ estado, title }) => ({ value: estado, label: title, count: data?.[estado].total }))} />}
            {!isMobile && <Choices label="Tipo de entrega" options={DELIVERY_FILTER} value={delivery} onChange={setDelivery} />}
            {(!isMobile || tab === 'Entregado') && <PeriodPicker value={period} onChange={(next) => { setPeriod(next); setDeliveredLimit(DELIVERED_STEP); }} />}
          </div>

          {error ? (
            <ErrorBanner title="No se pudieron cargar los pedidos" message={error} onRetry={reload} />
          ) : !data ? (
            <Loading label="Cargando pedidos…" />
          ) : empty && !filtered && !isMobile ? (
            <Empty icon={ClipboardList} title="No hay pedidos" action={newButton}>Cuando te encarguen algo para enviar o retirar, cargalo acá.</Empty>
          ) : (
            <div className="orders">
              {columns.map(({ estado, title, none }) => {
                const { orders, total } = data[estado];
                return (
                  <section key={estado} className="orders-col" aria-label={title}>
                    <h2>{title}<span>{total}</span></h2>
                    {orders.length === 0 && <p className="orders-none">{filtered ? 'Nada con estos filtros.' : none}</p>}
                    {orders.map((order) => {
                      const next = NEXT_STATUS[order.estado];
                      return (
                        <article key={order.id} className={`order-card ${selected?.id === order.id ? 'selected' : ''}`}>
                          <button type="button" className="main" onClick={() => panel.open({ type: 'detail', id: order.id })} aria-label={`Ver ${order.codigo_pedido} de ${order.cliente_nombre}`}>
                            <span className="top"><strong>{order.cliente_nombre}</strong><strong className="adm-num">{money(order.monto)}</strong></span>
                            <span>{itemsText(order)}</span>
                            <span className="where"><DeliveryIcon order={order} />{deliveryText(order)}</span>
                            <span className="adm-small">{order.codigo_pedido}, {paymentLabel(order.metodo_pago)}, {dayOf(order)}</span>
                          </button>
                          {next && <Button tone={next.tone} size="sm" full icon={Check} busy={updatingId === order.id} onClick={() => changeStatus(order, next.estado)}>{next.label}</Button>}
                        </article>
                      );
                    })}
                    {orders.length < total && <Button tone="ghost" size="sm" onClick={() => setDeliveredLimit((limit) => Math.min(100, limit + 20))}>Ver más entregados</Button>}
                  </section>
                );
              })}
            </div>
          )}
        </div>
        {selected && <OrderDetail key={selected.id} order={selected} updating={updatingId === selected.id} onClose={panel.close} onChangeStatus={changeStatus} />}
        {panel.type === 'form' && (
          <OrderForm
            unsaved={panel.unsaved}
            onClose={panel.close}
            onSaved={() => {
              panel.show(null);
              setTab('Pendiente');
              toast.success('Pedido registrado');
              reload();
            }}
          />
        )}
      </div>
    </div>
  );
}
