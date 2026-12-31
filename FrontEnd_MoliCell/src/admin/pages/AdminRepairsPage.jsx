import { useCallback, useEffect, useState } from 'react';
import { Check, MessageCircle, Pencil, Plus, Printer, SearchX, Trash2, Wrench } from 'lucide-react';
import { createAdminReparacion, deleteAdminReparacion, fetchAdminReparaciones, updateAdminReparacion } from '../services/adminApi';
import { RepairTicket } from '../components/Tickets';
import {
  Button, Choices, Details, Empty, ErrorBanner, Field, FormError, IconButton, Loading, OptionGroup, PageHeader, Pagination,
  SearchBox, Select, StatusBadge, Totals, TwoLines,
} from '../ui/kit';
import Panel from '../ui/Panel';
import { useConfirm, useToast } from '../ui/feedbackContext';
import { useOpenFromUrl, usePanel, useUnsaved } from '../ui/usePanel';
import { useIsMobile } from '../ui/useMediaQuery';
import { formatDate, money, parseMoneyInput, typingMoney } from '../utils/format';
import { whatsAppLink } from '../utils/phone';
import { statusTone } from '../utils/status';
import './AdminRepairsPage.css';

const STEPS = [
  { value: 'Pendiente', label: 'Pendiente' },
  { value: 'En Proceso', label: 'En proceso' },
  { value: 'Listo', label: 'Listo' },
  { value: 'Entregado', label: 'Entregado' },
];
// Lo que se hace con más frecuencia: avanzar al estado siguiente.
const NEXT_STEP = {
  Pendiente: { estado: 'En Proceso', label: 'Empezar' },
  'En Proceso': { estado: 'Listo', label: 'Marcar listo' },
  Listo: { estado: 'Entregado', label: 'Entregar' },
};
const FILTERS = [
  { value: 'activos', label: 'En curso' },
  { value: 'Pendiente', label: 'Pendientes' },
  { value: 'En Proceso', label: 'En proceso' },
  { value: 'Listo', label: 'Listos' },
  { value: 'Entregado', label: 'Entregados' },
  { value: 'todos', label: 'Todos' },
];
const EMPTY_FORM = { cliente: '', telefono: '', dispositivo: '', falla: '', estado: 'Pendiente', presupuesto: '' };

const repairCode = (r) => r.codigo_seguimiento || `MC-${1000 + Number(r.id || 0)}`;
const repairBudget = (r) => (Number(r.presupuesto_estimado) > 0 ? money(r.presupuesto_estimado) : 'A confirmar');
const stepIndex = (estado) => Math.max(0, STEPS.findIndex((step) => step.value.toLowerCase() === String(estado || '').toLowerCase()));

/** Mensaje de WhatsApp según el estado de la orden. */
function repairMessage(repair) {
  const nombre = String(repair.cliente_nombre || '').split(' ')[0];
  const saludo = nombre ? `Hola ${nombre}` : 'Hola';
  const equipo = repair.dispositivo || 'tu equipo';
  const codigo = repairCode(repair);
  if (repair.estado === 'Listo') return `${saludo}, te escribimos de Moli Cell: tu ${equipo} ya está listo para retirar. Código de orden: ${codigo}.`;
  const mensaje = `${saludo}, te escribimos de Moli Cell por tu ${equipo} (orden ${codigo}).`;
  if (repair.estado === 'Entregado') return mensaje;
  return `${mensaje} Podés ver el estado de la reparación acá: ${window.location.origin}/servicio-tecnico?codigo=${encodeURIComponent(codigo)}`;
}
const repairWhatsApp = (repair) => whatsAppLink(repair.cliente_telefono, repairMessage(repair));

function RepairForm({ repair, unsaved, onClose, onSaved }) {
  const [form, setForm] = useState(() =>
    repair
      ? {
          cliente: repair.cliente_nombre || '',
          telefono: repair.cliente_telefono || '',
          dispositivo: repair.dispositivo || '',
          falla: repair.falla_descripcion || '',
          estado: STEPS[stepIndex(repair.estado)].value,
          presupuesto: Number(repair.presupuesto_estimado) > 0 ? typingMoney(Math.round(Number(repair.presupuesto_estimado))) : '',
        }
      : EMPTY_FORM
  );
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  useUnsaved(unsaved, dirty, 'Lo que cargaste en esta orden se va a perder.');

  const set = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
    setDirty(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const missing = ['cliente', 'telefono', 'dispositivo', 'falla'].filter((key) => !form[key].trim());
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map((key) => [key, 'El campo es obligatorio'])));
      document.getElementById(`repair-${missing[0]}`)?.focus();
      return;
    }
    const payload = {
      cliente_nombre: form.cliente.trim(),
      cliente_telefono: form.telefono.trim(),
      dispositivo: form.dispositivo.trim(),
      falla_descripcion: form.falla.trim(),
      presupuesto_estimado: parseMoneyInput(form.presupuesto),
      estado: form.estado,
    };
    setSaving(true);
    setSubmitError('');
    try {
      if (repair) await updateAdminReparacion(repair.id, payload);
      else await createAdminReparacion(payload);
      onSaved(repair ? 'Orden actualizada' : 'Orden creada');
    } catch (err) {
      setSubmitError(err.message || 'No se pudo guardar la orden.');
      setSaving(false);
    }
  };

  const field = (key, label, props) => <Field id={`repair-${key}`} label={label} value={form[key]} onChange={set(key)} error={errors[key]} {...props} />;

  return (
    <Panel
      title={repair ? 'Editar orden' : 'Nueva orden'}
      subtitle={repair ? repairCode(repair) : 'Ingreso de un equipo al taller'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Button tone="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" busy={saving} busyText="Guardando…">{repair ? 'Guardar cambios' : 'Crear orden'}</Button>
        </>
      }
    >
      {field('cliente', 'Cliente *', { placeholder: 'Nombre y apellido', autoCapitalize: 'words' })}
      {field('telefono', 'Teléfono de WhatsApp *', { type: 'tel', inputMode: 'tel', placeholder: '11 2345-6789' })}
      {field('dispositivo', 'Equipo *', { placeholder: 'Marca y modelo' })}
      {field('falla', 'Trabajo o falla *', { rows: 2, placeholder: 'Qué hay que hacerle', autoCapitalize: 'sentences' })}
      {field('presupuesto', 'Presupuesto', { money: true, placeholder: 'Vacío: a confirmar' })}
      <OptionGroup legend="Estado" options={STEPS} value={form.estado} onChange={set('estado')} />
      <FormError>{submitError}</FormError>
    </Panel>
  );
}

function RepairDetail({ repair, updating, onClose, onEdit, onChangeStatus, onDelete, onPrint }) {
  const current = stepIndex(repair.estado);
  const next = NEXT_STEP[STEPS[current].value];
  const wa = repairWhatsApp(repair);
  return (
    <Panel
      title={repair.cliente_nombre || 'Sin nombre'}
      subtitle={`${repairCode(repair)}, ingresó el ${formatDate(repair.creado_en, { withYear: false })}`}
      onClose={onClose}
      footer={
        <>
          <Button tone="outline" icon={Printer} onClick={() => onPrint(repair)}>Ticket</Button>
          <Button tone="outline" icon={Pencil} onClick={() => onEdit(repair)}>Editar datos</Button>
        </>
      }
    >
      <div className="repair-steps" role="group" aria-label="Estado de la orden: tocá uno para cambiarlo">
        {STEPS.map((step, index) => (
          <button key={step.value} type="button" className={index <= current ? 'done' : ''} aria-current={index === current ? 'step' : undefined} disabled={updating} onClick={() => index !== current && onChangeStatus(repair, step.value)}>
            {step.label}
          </button>
        ))}
      </div>
      {next && <Button tone="lime" size="lg" full icon={next.estado === 'En Proceso' ? Wrench : Check} busy={updating} onClick={() => onChangeStatus(repair, next.estado)}>{next.label}</Button>}
      <hr className="adm-hr" />
      <Details rows={[['Equipo', repair.dispositivo], ['Trabajo', repair.falla_descripcion || '—'], ['Teléfono', repair.cliente_telefono || '—']]} />
      <Totals label="Presupuesto" value={repairBudget(repair)} size="sm" />
      {wa && <Button tone="wa" full icon={MessageCircle} href={wa}>{repair.estado === 'Listo' ? 'Avisar que está listo' : 'Escribir por WhatsApp'}</Button>}
      <div className="adm-danger-zone">
        <Button tone="ghost-red" size="sm" icon={Trash2} onClick={() => onDelete(repair)}>Eliminar orden</Button>
      </div>
    </Panel>
  );
}

export default function AdminRepairsPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const isMobile = useIsMobile();
  const panel = usePanel();
  const [repairs, setRepairs] = useState([]);
  const [counts, setCounts] = useState(null);
  const [pagination, setPagination] = useState({});
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('activos');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [ticket, setTicket] = useState(null);

  useOpenFromUrl('nueva', () => panel.open({ type: 'form' }));
  // Desde Inicio: abre esa orden aunque ya esté entregada.
  useOpenFromUrl('orden', (id) => {
    setStatus('todos');
    panel.open({ type: 'detail', id: Number(id) });
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchAdminReparaciones({ page, limit: 15, search: debouncedSearch, estado: status });
      setRepairs(result?.servicios || result?.data || []);
      setCounts(result?.conteos || null);
      setPagination(result?.pagination || {});
      setError('');
    } catch (err) {
      setError(err.message || 'Revisá la conexión a internet y probá de nuevo.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, status]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const changeStatus = async (repair, estado) => {
    setUpdatingId(repair.id);
    try {
      await updateAdminReparacion(repair.id, { estado });
      setRepairs((current) => current.map((item) => (item.id === repair.id ? { ...item, estado } : item)));
      toast.success(`${repair.cliente_nombre || repairCode(repair)}: ${STEPS[stepIndex(estado)].label.toLowerCase()}`);
      // Si el filtro actual ya no la incluye, se ve en “Todos” y el detalle se cierra solo.
      load();
    } catch (err) {
      toast.error(err.message || 'No se pudo cambiar el estado.');
    } finally {
      setUpdatingId(null);
    }
  };

  const remove = async (repair) => {
    const nombre = String(repair.cliente_nombre || '').split(' ')[0] || 'el cliente';
    const ok = await confirm({
      title: `¿Eliminar la orden ${repairCode(repair)}?`,
      message: `Se borra del sistema y ${nombre} ya no va a poder consultarla con el código.`,
      confirmText: 'Eliminar orden',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteAdminReparacion(repair.id);
      panel.show(null);
      toast.success('Orden eliminada');
      load();
    } catch (err) {
      toast.error(err.message || 'No se pudo eliminar la orden.');
    }
  };

  const print = (repair) =>
    setTicket({
      codigo: repairCode(repair),
      fecha: formatDate(repair.creado_en),
      cliente: repair.cliente_nombre,
      telefono: repair.cliente_telefono,
      equipo: repair.dispositivo,
      falla: repair.falla_descripcion,
      presupuesto: repairBudget(repair),
    });

  const countOf = (value) => {
    if (!counts) return undefined;
    if (value === 'todos') return Object.values(counts).reduce((sum, n) => sum + n, 0);
    if (value === 'activos') return Object.entries(counts).reduce((sum, [key, n]) => (key === 'Entregado' ? sum : sum + n), 0);
    return counts[value] || 0;
  };
  const selected = panel.type === 'detail' ? repairs.find((repair) => repair.id === panel.current.id) : null;
  const openDetail = (repair) => panel.open({ type: 'detail', id: repair.id });
  const openEdit = (repair) => panel.open({ type: 'form', repair });
  const newButton = <Button icon={Plus} onClick={() => panel.open({ type: 'form' })}>Nueva orden</Button>;

  return (
    <div className="adm-page">
      <PageHeader title="Servicio técnico">{newButton}</PageHeader>
      <div className="adm-split">
        <div className="adm-list">
          <div className="adm-toolbar">
            <SearchBox value={search} onChange={setSearch} placeholder={isMobile ? 'Código, cliente o equipo' : 'Código, cliente, teléfono o equipo'} label="Buscar órdenes" />
            <Choices label="Estado" scroll value={status} onChange={(value) => { setStatus(value); setPage(1); }} options={FILTERS.map((filter) => ({ ...filter, count: countOf(filter.value) }))} />
          </div>

          {error ? (
            <ErrorBanner title="No se pudieron cargar las órdenes" message={error} onRetry={load} />
          ) : loading && repairs.length === 0 ? (
            <Loading label="Cargando órdenes…" />
          ) : repairs.length === 0 ? (
            debouncedSearch
              ? <Empty icon={SearchX} title={`No encontramos “${debouncedSearch}”`} action={<Button tone="outline" onClick={() => { setSearch(''); setStatus('todos'); }}>Ver todas las órdenes</Button>}>Fijate si está entregada o probá con otra palabra.</Empty>
              : <Empty icon={Wrench} title={status === 'activos' ? 'No hay equipos en el taller' : 'No hay órdenes en este estado'} action={newButton}>Cuando ingrese un equipo, cargá la orden.</Empty>
          ) : isMobile ? (
            <ul className="adm-mcards">
              {repairs.map((repair) => {
                const next = NEXT_STEP[STEPS[stepIndex(repair.estado)].value];
                const wa = repairWhatsApp(repair);
                const ready = repair.estado === 'Listo';
                return (
                  <li key={repair.id} className="adm-mcard">
                    <div className="repair-card">
                      <button type="button" className="main" onClick={() => openDetail(repair)} aria-label={`Ver la orden de ${repair.cliente_nombre}`}>
                        <strong className="name">{repair.cliente_nombre}</strong>
                        <span>{repair.dispositivo}{repair.falla_descripcion && `, ${repair.falla_descripcion}`}</span>
                        <strong className="adm-num">{repairBudget(repair)}</strong>
                      </button>
                      <div className="side">
                        <StatusBadge status={repair.estado} />
                        <IconButton icon={Pencil} label={`Editar la orden de ${repair.cliente_nombre}`} onClick={() => openEdit(repair)} />
                      </div>
                    </div>
                    {(wa || next) && (
                      <div className="acts">
                        {wa && <Button size="sm" tone={ready ? 'wa' : 'outline'} icon={MessageCircle} href={wa}>{ready ? 'Avisarle' : 'WhatsApp'}</Button>}
                        {next && <Button size="sm" tone={repair.estado === 'Pendiente' ? '' : 'lime'} busy={updatingId === repair.id} onClick={() => changeStatus(repair, next.estado)}>{next.label}</Button>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <table className="adm-table">
              <thead><tr><th scope="col" style={{ width: '29%' }}>Cliente y equipo</th><th scope="col" style={{ width: '28%' }}>Trabajo</th><th scope="col" style={{ width: '10%' }}>Ingreso</th><th scope="col" className="r" style={{ width: '15%' }}>Presupuesto</th><th scope="col" className="r">Estado</th><th scope="col" style={{ width: 72 }}><span className="adm-sr">Acciones</span></th></tr></thead>
              <tbody>
                {repairs.map((repair) => (
                  <tr key={repair.id} className={selected?.id === repair.id ? 'selected' : ''}>
                    <td><TwoLines title={repair.cliente_nombre || 'Sin nombre'} sub={repair.dispositivo} onClick={() => openDetail(repair)} label={`Ver la orden ${repairCode(repair)}`} /></td>
                    <td style={{ overflowWrap: 'anywhere' }}>{repair.falla_descripcion || '—'}</td>
                    <td className="adm-num">{formatDate(repair.creado_en, { withYear: false })}</td>
                    <td className="r"><strong>{repairBudget(repair)}</strong></td>
                    <td className="r">
                      <Select label={`Estado de ${repairCode(repair)}`} trigger={`adm-state ${statusTone(repair.estado)}`} options={STEPS} value={STEPS[stepIndex(repair.estado)].value} onChange={(estado) => changeStatus(repair, estado)} disabled={updatingId === repair.id} />
                    </td>
                    <td className="r"><IconButton icon={Pencil} label={`Editar la orden ${repairCode(repair)}`} onClick={() => openEdit(repair)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pagination pagination={pagination} itemLabel="órdenes" onChange={setPage} />
        </div>

        {selected && <RepairDetail key={selected.id} repair={selected} updating={updatingId === selected.id} onClose={panel.close} onEdit={openEdit} onChangeStatus={changeStatus} onDelete={remove} onPrint={print} />}
        {panel.type === 'form' && (
          <RepairForm
            key={panel.current.repair?.id || 'new'}
            repair={panel.current.repair}
            unsaved={panel.unsaved}
            onClose={panel.close}
            onSaved={(message) => {
              panel.show(panel.current.repair ? { type: 'detail', id: panel.current.repair.id } : null);
              toast.success(message);
              load();
            }}
          />
        )}
      </div>
      {ticket && <RepairTicket repair={ticket} onClose={() => setTicket(null)} />}
    </div>
  );
}
