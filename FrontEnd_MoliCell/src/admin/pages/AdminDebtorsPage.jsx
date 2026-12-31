import { useEffect, useMemo, useRef, useState } from 'react';
import { Banknote, MessageCircle, Pencil, Plus, SearchX, Trash2, Users } from 'lucide-react';
import {
  createAdminDeuda, createAdminDeudaPago, deleteAdminDeuda, deleteAdminDeudaPago, fetchAdminDeuda, fetchAdminDeudas, updateAdminDeuda,
} from '../services/adminApi';
import {
  Button, Choices, Details, Empty, ErrorBanner, Field, FormError, IconButton, Loading, OptionGroup, PageHeader,
  Pagination, ProgressBar, SearchBox, Select, Totals, TwoLines,
} from '../ui/kit';
import Panel from '../ui/Panel';
import { useConfirm, useToast } from '../ui/feedbackContext';
import { useOpenFromUrl, usePanel, useUnsaved } from '../ui/usePanel';
import { useIsMobile } from '../ui/useMediaQuery';
import { formatDate, money, parseMoneyInput, todayISO, typingMoney } from '../utils/format';
import { whatsAppLink } from '../utils/phone';

const ORIGINS = ['Venta', 'Servicio', 'Otro'].map((value) => ({ value, label: value }));
const ORIGIN_FILTER = [{ value: 'todos', label: 'Todos' }, ...ORIGINS];
const STATUS = [
  { value: 'activas', label: 'Con saldo' },
  { value: 'Pendiente', label: 'Sin pagos' },
  { value: 'Parcial', label: 'Parciales' },
  { value: 'Pagada', label: 'Pagadas' },
  { value: 'todas', label: 'Todas' },
];

/**
 * Lee un monto escrito. El campo muestra pesos enteros: si coincide con el importe
 * exacto redondeado, se usa el exacto para no perder ni agregar centavos.
 */
const readAmount = (text, exact) => {
  const typed = parseMoneyInput(text);
  return typed === Math.round(Number(exact) || 0) ? Number(exact) || 0 : typed;
};
const day = (value, options = { withYear: false }) => formatDate(String(value).slice(0, 10), options);
const owedOf = (debt) => Number(debt.saldo_pendiente) || 0;
const paidPercent = (debt) => (Number(debt.monto_total) > 0 ? (Number(debt.monto_pagado) / Number(debt.monto_total)) * 100 : 0);
const reminderLink = (debt) =>
  owedOf(debt) > 0
    ? whatsAppLink(debt.telefono, `Hola ${String(debt.persona_nombre || '').split(' ')[0]}, te escribimos de Moli Cell. Te recordamos que quedó un saldo de ${money(debt.saldo_pendiente)} por ${debt.concepto}. ¡Gracias!`)
    : null;

function DebtForm({ debt, unsaved, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    persona_nombre: debt?.persona_nombre || '',
    telefono: debt?.telefono || '',
    concepto: debt?.concepto || '',
    origen: debt?.origen || 'Venta',
    referencia: debt?.referencia || '',
    monto_total: debt ? typingMoney(Math.round(Number(debt.monto_total) || 0)) : '',
    fecha: debt ? String(debt.fecha).slice(0, 10) : todayISO(),
    vencimiento: debt?.vencimiento ? String(debt.vencimiento).slice(0, 10) : '',
    notas: debt?.notas || '',
  }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useUnsaved(unsaved, dirty, 'Lo que cargaste en esta deuda se va a perder.');
  const set = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setDirty(true);
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (form.persona_nombre.trim().length < 2) return setError('Escribí el nombre de la persona.');
    if (form.concepto.trim().length < 2) return setError('Escribí el concepto.');
    const total = readAmount(form.monto_total, debt?.monto_total);
    if (!(total > 0)) return setError('Poné el monto total.');
    setSaving(true);
    try {
      const payload = { ...form, monto_total: total, vencimiento: form.vencimiento || null };
      if (debt) await updateAdminDeuda(debt.id, payload);
      else await createAdminDeuda(payload);
      onSaved(debt ? 'Deuda actualizada' : 'Deuda registrada');
    } catch (err) {
      setError(err.message || 'No se pudo guardar la deuda.');
      setSaving(false);
    }
  };

  return (
    <Panel
      title={debt ? 'Editar deuda' : 'Nueva deuda'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Button tone="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" busy={saving} busyText="Guardando…">Guardar deuda</Button>
        </>
      }
    >
      <Field label="Persona *" placeholder="Nombre y apellido" autoCapitalize="words" value={form.persona_nombre} onChange={set('persona_nombre')} />
      <Field label="Teléfono" type="tel" inputMode="tel" placeholder="Para recordarle por WhatsApp" value={form.telefono} onChange={set('telefono')} />
      <Field label="Concepto *" placeholder="Ej: Samsung A15 en cuotas" autoCapitalize="sentences" value={form.concepto} onChange={set('concepto')} />
      <OptionGroup legend="Origen *" options={ORIGINS} value={form.origen} onChange={set('origen')} />
      <div className="adm-pair">
        <Field label="Monto total *" money placeholder="0" value={form.monto_total} onChange={set('monto_total')} />
        <Field label="Referencia" placeholder="N.º de venta" value={form.referencia} onChange={set('referencia')} />
      </div>
      <div className="adm-pair">
        <Field label="Fecha *" type="date" value={form.fecha} onChange={set('fecha')} />
        <Field label="Vencimiento" type="date" value={form.vencimiento} onChange={set('vencimiento')} />
      </div>
      <Field label="Notas" rows={2} value={form.notas} onChange={set('notas')} />
      <FormError>{error}</FormError>
    </Panel>
  );
}

function PaymentForm({ debt, unsaved, onBack, onSaved }) {
  const [form, setForm] = useState({ monto: '', fecha: todayISO(), notas: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const owed = owedOf(debt);
  const amount = readAmount(form.monto, owed);
  useUnsaved(unsaved, Boolean(form.monto || form.notas), 'El pago todavía no se registró.', '¿Descartar el pago?');
  const set = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!form.monto || !(amount > 0)) return setError('Poné cuánto pagó.');
    if (amount > owed) return setError(`No puede superar el saldo de ${money(owed)}.`);
    setSaving(true);
    try {
      await createAdminDeudaPago(debt.id, { ...form, monto: amount });
      onSaved();
    } catch (err) {
      setError(err.message || 'No se pudo registrar el pago.');
      setSaving(false);
    }
  };

  const left = owed - amount;
  return (
    <Panel
      sheet
      title="Registrar un pago"
      subtitle={`${debt.persona_nombre}, ${debt.concepto}`}
      onClose={onBack}
      onSubmit={submit}
      footer={
        <>
          <Button tone="outline" onClick={onBack} disabled={saving}>Volver</Button>
          <Button type="submit" busy={saving} busyText="Registrando…">Confirmar pago</Button>
        </>
      }
    >
      <Totals label="Debe" value={money(owed)} size="sm" />
      <Field label="¿Cuánto pagó? *" money placeholder="0" value={form.monto} onChange={set('monto')} hint={form.monto && left >= 0 ? (left > 0 ? `Le quedan ${money(left)} por pagar` : 'Con este pago termina de pagar') : undefined} hintTone="success" />
      <div className="adm-chips">
        <button type="button" className="adm-chip adm-opt" aria-pressed={amount === owed && Boolean(form.monto)} onClick={() => set('monto')(typingMoney(Math.round(owed)))}>Pagó todo, {money(owed)}</button>
        {owed >= 2 && <button type="button" className="adm-chip adm-opt" aria-pressed={parseMoneyInput(form.monto) === Math.round(owed / 2)} onClick={() => set('monto')(typingMoney(Math.round(owed / 2)))}>La mitad, {money(owed / 2)}</button>}
      </div>
      <div className="adm-pair">
        <Field label="Fecha *" type="date" value={form.fecha} onChange={set('fecha')} />
        <Field label="Notas" placeholder="Ej: Cuota 2" maxLength={500} value={form.notas} onChange={set('notas')} />
      </div>
      <FormError>{error}</FormError>
    </Panel>
  );
}

function DebtDetail({ debt, onClose, onPay, onEdit, onDelete, onDeletePayment }) {
  const owed = owedOf(debt);
  const wa = reminderLink(debt);
  return (
    <Panel title={debt.persona_nombre} subtitle={`${debt.concepto}, desde el ${day(debt.fecha)}`} onClose={onClose} footer={<Button tone="outline" icon={Pencil} onClick={() => onEdit(debt)}>Editar datos</Button>}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Totals label={owed > 0 ? 'Debe' : 'Pagada'} value={money(owed > 0 ? owed : debt.monto_total)} size="big" />
        <ProgressBar value={paidPercent(debt)} label={`Pagó ${money(debt.monto_pagado)} de ${money(debt.monto_total)}`} />
        <div className="adm-small adm-num" style={{ display: 'flex', justifyContent: 'space-between' }}><span>Pagó {money(debt.monto_pagado)}</span><span>Total {money(debt.monto_total)}</span></div>
      </div>
      {owed > 0 && <Button tone="lime" size="lg" full icon={Banknote} onClick={() => onPay(debt)}>Registrar un pago</Button>}
      {wa && <Button tone="wa" full icon={MessageCircle} href={wa}>Recordarle por WhatsApp</Button>}
      <Details
        rows={[
          ['Origen', debt.origen],
          debt.telefono && ['Teléfono', debt.telefono],
          debt.referencia && ['Referencia', debt.referencia],
          debt.vencimiento && ['Vence', day(debt.vencimiento, {})],
          debt.notas && ['Notas', debt.notas],
        ]}
      />
      <section aria-label="Pagos">
        <strong>Pagos</strong>
        {debt.pagos === undefined ? (
          <p className="adm-small" role="status">Cargando…</p>
        ) : debt.pagos.length === 0 ? (
          <p className="adm-small">Todavía no hizo ningún pago.</p>
        ) : (
          <ul>
            {debt.pagos.map((payment) => (
              <li key={payment.id} className="adm-line" style={{ minHeight: 52, borderTop: '1px solid var(--line-soft)' }}>
                <span className="adm-small adm-num" style={{ flex: 'none', minWidth: 44 }}>{day(payment.fecha)}</span>
                <span>{payment.notas || 'Pago'}</span>
                <strong>{money(payment.monto)}</strong>
                <IconButton icon={Trash2} size={18} tone="muted" label={`Eliminar el pago del ${day(payment.fecha)}`} onClick={() => onDeletePayment(debt, payment)} />
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="adm-danger-zone"><Button tone="ghost-red" size="sm" icon={Trash2} onClick={() => onDelete(debt)}>Eliminar deuda</Button></div>
    </Panel>
  );
}

export default function AdminDebtorsPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const isMobile = useIsMobile();
  const panel = usePanel();
  const [filters, setFilters] = useState({ estado: 'activas', origen: 'todos' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const lastSearch = useRef('');
  useOpenFromUrl('nueva', () => panel.open({ type: 'form' }));

  const query = useMemo(() => ({ ...filters, search: search.trim(), page, limit: 20 }), [filters, page, search]);

  useEffect(() => {
    let active = true;
    const typing = lastSearch.current !== search;
    lastSearch.current = search;
    const timer = setTimeout(async () => {
      try {
        const result = await fetchAdminDeudas(query);
        if (!active) return;
        setData(result);
        setError('');
      } catch (err) {
        if (active) setError(err.message || 'Revisá la conexión a internet y probá de nuevo.');
      }
    }, typing ? 300 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, reloadKey, search]);

  const reload = () => setReloadKey((key) => key + 1);
  const updateFilters = (patch) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };

  /** Muestra el detalle y después completa los pagos, que vienen aparte. */
  const showDetail = async (debt) => {
    panel.show({ type: 'detail', debt });
    try {
      const full = await fetchAdminDeuda(debt.id);
      panel.update((current) => (current?.type === 'detail' && current.debt.id === debt.id ? { type: 'detail', debt: { ...full, pagos: full.pagos || [] } } : current));
    } catch (err) {
      toast.error(err.message || 'No se pudieron cargar los pagos.');
    }
  };
  const openDetail = async (debt) => {
    if (await panel.canLeave()) showDetail(debt);
  };

  const removeDebt = async (debt) => {
    const payments = debt.pagos?.length;
    const ok = await confirm({
      title: `¿Eliminar la deuda de ${debt.persona_nombre}?`,
      message: payments === 1 ? 'También se borra el pago registrado.' : payments ? `También se borran los ${payments} pagos registrados.` : 'También se borran los pagos que tenga registrados.',
      confirmText: 'Eliminar deuda',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteAdminDeuda(debt.id);
      panel.show(null);
      toast.success('Deuda eliminada');
      reload();
    } catch (err) {
      toast.error(err.message || 'No se pudo eliminar la deuda.');
    }
  };

  const removePayment = async (debt, payment) => {
    const ok = await confirm({
      title: '¿Eliminar este pago?',
      message: `Son ${money(payment.monto)} del ${day(payment.fecha)}. La deuda vuelve a subir a ${money(owedOf(debt) + Number(payment.monto))}.`,
      confirmText: 'Eliminar pago',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteAdminDeudaPago(debt.id, payment.id);
      toast.success('Pago eliminado');
      showDetail(debt);
      reload();
    } catch (err) {
      toast.error(err.message || 'No se pudo eliminar el pago.');
    }
  };

  const debts = data?.deudas || [];
  const summary = data?.resumen || {};
  const current = panel.current?.debt;
  const pay = (debt) => panel.open({ type: 'pay', debt });
  const filtered = Boolean(search.trim()) || filters.origen !== 'todos' || filters.estado !== 'activas';
  const newButton = <Button icon={Plus} onClick={() => panel.open({ type: 'form' })}>Nueva deuda</Button>;

  return (
    <div className="adm-page">
      <PageHeader
        title="Deudores"
        stats={[
          { label: 'Por cobrar', value: money(summary.total_pendiente) },
          { label: 'Cobrado', value: money(summary.total_cobrado) },
          { label: 'Deudas', value: Number(summary.cantidad || 0).toLocaleString('es-AR') },
        ]}
      >
        {newButton}
      </PageHeader>
      <div className="adm-split">
        <div className="adm-list">
          <div className="adm-toolbar">
            <SearchBox value={search} onChange={(value) => { setSearch(value); setPage(1); }} placeholder="Persona, teléfono o concepto" label="Buscar deudores" />
            {!isMobile && <Select label="Origen" prefix="Origen:" options={ORIGIN_FILTER} value={filters.origen} onChange={(origen) => updateFilters({ origen })} />}
            <Choices label="Estado" scroll options={STATUS} value={filters.estado} onChange={(estado) => updateFilters({ estado })} />
          </div>

          {error ? (
            <ErrorBanner title="No se pudieron cargar los deudores" message={error} onRetry={reload} />
          ) : !data ? (
            <Loading label="Cargando deudores…" />
          ) : debts.length === 0 ? (
            filtered
              ? <Empty icon={SearchX} title="No hay deudas con esos filtros" action={<Button tone="outline" onClick={() => { setSearch(''); updateFilters({ estado: 'activas', origen: 'todos' }); }}>Limpiar filtros</Button>}>Probá con otra búsqueda u otro estado.</Empty>
              : <Empty icon={Users} title="Nadie te debe" action={newButton}>Cuando anotes una deuda, aparece acá.</Empty>
          ) : isMobile ? (
            <ul className="adm-mcards">
              {debts.map((debt) => {
                const wa = reminderLink(debt);
                return (
                  <li key={debt.id} className="adm-mcard">
                    <button type="button" className="main" onClick={() => openDetail(debt)} aria-label={`Ver ${debt.persona_nombre}`}>
                      <span className="top"><strong>{debt.persona_nombre}</strong><strong className="adm-num">{owedOf(debt) > 0 ? money(owedOf(debt)) : 'Pagada'}</strong></span>
                      <span>{debt.concepto}</span>
                      <ProgressBar value={paidPercent(debt)} />
                      <span className="adm-small">Pagó {money(debt.monto_pagado)} de {money(debt.monto_total)}</span>
                    </button>
                    {owedOf(debt) > 0 && (
                      <div className="acts">
                        {wa && <Button size="sm" tone="outline" icon={MessageCircle} href={wa}>Recordarle</Button>}
                        <Button size="sm" icon={Banknote} onClick={() => pay(debt)}>Cobrar</Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <table className="adm-table">
              <thead><tr><th scope="col" style={{ width: '33%' }}>Persona</th><th scope="col" style={{ width: '12%' }}>Origen</th><th scope="col" style={{ width: '26%' }}>Pagado</th><th scope="col" className="r" style={{ width: '15%' }}>Debe</th><th scope="col"><span className="adm-sr">Acciones</span></th></tr></thead>
              <tbody>
                {debts.map((debt) => (
                  <tr key={debt.id} className={current?.id === debt.id ? 'selected' : ''}>
                    <td><TwoLines title={debt.persona_nombre} sub={`${debt.concepto}, ${day(debt.fecha)}`} onClick={() => openDetail(debt)} label={`Ver ${debt.persona_nombre}`} /></td>
                    <td>{debt.origen}</td>
                    <td><span className="adm-num" style={{ display: 'block', marginBottom: 6, fontSize: 14 }}>{money(debt.monto_pagado)} de {money(debt.monto_total)}</span><ProgressBar value={paidPercent(debt)} /></td>
                    <td className="r amount">{owedOf(debt) > 0 ? money(owedOf(debt)) : <span className="adm-badge success">Pagada</span>}</td>
                    <td className="r">{owedOf(debt) > 0 && <Button tone="outline" size="sm" onClick={() => pay(debt)} aria-label={`Cobrar a ${debt.persona_nombre}`}>Cobrar</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pagination pagination={data?.pagination} itemLabel="deudas" onChange={setPage} />
        </div>

        {panel.type === 'detail' && <DebtDetail key={current.id} debt={current} onClose={panel.close} onPay={pay} onEdit={(debt) => panel.open({ type: 'form', debt })} onDelete={removeDebt} onDeletePayment={removePayment} />}
        {panel.type === 'pay' && (
          <PaymentForm
            key={current.id}
            debt={current}
            unsaved={panel.unsaved}
            onBack={() => openDetail(current)}
            onSaved={() => {
              toast.success('Pago registrado');
              showDetail(current);
              reload();
            }}
          />
        )}
        {panel.type === 'form' && (
          <DebtForm
            key={current?.id || 'new'}
            debt={current}
            unsaved={panel.unsaved}
            onClose={() => (current ? openDetail(current) : panel.close())}
            onSaved={(message) => {
              toast.success(message);
              if (current) showDetail(current);
              else panel.show(null);
              reload();
            }}
          />
        )}
      </div>
    </div>
  );
}
