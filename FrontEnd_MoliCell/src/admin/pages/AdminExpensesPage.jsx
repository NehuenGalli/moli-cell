import { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Plus, SearchX, Trash2, WalletCards } from 'lucide-react';
import { createAdminGasto, deleteAdminGasto, fetchAdminGastos, updateAdminGasto } from '../services/adminApi';
import {
  Button, Choices, Empty, ErrorBanner, Field, FormError, IconButton, Loading, OptionGroup, PageHeader, Pagination,
  SearchBox, Select, TwoLines,
} from '../ui/kit';
import Panel from '../ui/Panel';
import PeriodPicker from '../ui/PeriodPicker';
import { useConfirm, useToast } from '../ui/feedbackContext';
import { useOpenFromUrl, usePanel, useUnsaved } from '../ui/usePanel';
import { useIsMobile } from '../ui/useMediaQuery';
import { formatDate, money, parseMoneyInput, todayISO, typingMoney } from '../utils/format';
import { initialPeriod, periodParams } from '../utils/period';

const CATEGORIES = ['Factura', 'Proveedor', 'Alquiler', 'Servicios', 'Impuestos', 'Sueldos', 'General', 'Otro'].map((value) => ({ value, label: value }));
const CATEGORY_FILTER = [{ value: 'todas', label: 'Todas' }, ...CATEGORIES];
const short = (value) => formatDate(String(value).slice(0, 10), { withYear: false });

function ExpenseForm({ expense, unsaved, onClose, onSaved, onDelete }) {
  const [form, setForm] = useState(() => ({
    categoria: expense?.categoria || 'General',
    descripcion: expense?.descripcion || '',
    monto: expense ? typingMoney(Math.round(Number(expense.monto) || 0)) : '',
    fecha: expense ? String(expense.fecha).slice(0, 10) : todayISO(),
    proveedor: expense?.proveedor || '',
    comprobante: expense?.comprobante || '',
    notas: expense?.notas || '',
  }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useUnsaved(unsaved, dirty, 'Lo que cargaste en este gasto se va a perder.');
  const set = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setDirty(true);
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const typed = parseMoneyInput(form.monto);
    if (!typed) return setError('Poné el monto.');
    if (form.descripcion.trim().length < 2) return setError('Escribí una descripción.');
    // Si no se tocó, se conserva el importe exacto con centavos.
    const monto = expense && typed === Math.round(Number(expense.monto)) ? Number(expense.monto) : typed;
    setSaving(true);
    try {
      if (expense) await updateAdminGasto(expense.id, { ...form, monto });
      else await createAdminGasto({ ...form, monto });
      onSaved(expense ? 'Gasto actualizado' : 'Gasto registrado');
    } catch (err) {
      setError(err.message || 'No se pudo guardar el gasto.');
      setSaving(false);
    }
  };

  return (
    <Panel
      title={expense ? 'Editar gasto' : 'Nuevo gasto'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Button tone="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" busy={saving} busyText="Guardando…">Guardar gasto</Button>
        </>
      }
    >
      <Field label="Monto *" money placeholder="0" value={form.monto} onChange={set('monto')} />
      <Field label="Descripción *" placeholder="Ej: Luz del local" maxLength={200} autoCapitalize="sentences" value={form.descripcion} onChange={set('descripcion')} />
      <OptionGroup legend="Categoría *" options={CATEGORIES} value={form.categoria} onChange={set('categoria')} />
      <Field label="Fecha *" type="date" value={form.fecha} onChange={set('fecha')} />
      <div className="adm-pair">
        <Field label="Proveedor" maxLength={120} value={form.proveedor} onChange={set('proveedor')} />
        <Field label="Comprobante" placeholder="Factura o ticket" maxLength={80} value={form.comprobante} onChange={set('comprobante')} />
      </div>
      <Field label="Notas" maxLength={2000} value={form.notas} onChange={set('notas')} />
      <FormError>{error}</FormError>
      {expense && <div className="adm-danger-zone"><Button tone="ghost-red" size="sm" icon={Trash2} onClick={() => onDelete(expense)} disabled={saving}>Eliminar gasto</Button></div>}
    </Panel>
  );
}

export default function AdminExpensesPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const isMobile = useIsMobile();
  const panel = usePanel();
  const [period, setPeriod] = useState(initialPeriod);
  const [category, setCategory] = useState('todas');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const lastSearch = useRef('');
  useOpenFromUrl('nuevo', () => panel.open({ type: 'form' }));

  const query = useMemo(() => ({ ...periodParams(period), categoria: category, search: search.trim(), page, limit: 20 }), [category, page, period, search]);

  useEffect(() => {
    let active = true;
    const typing = lastSearch.current !== search;
    lastSearch.current = search;
    const timer = setTimeout(async () => {
      try {
        const result = await fetchAdminGastos(query);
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
  const change = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const remove = async (expense) => {
    const ok = await confirm({ title: `¿Eliminar el gasto “${expense.descripcion}”?`, message: `Son ${money(expense.monto)} que dejan de contarse en las ganancias.`, confirmText: 'Eliminar gasto', tone: 'danger' });
    if (!ok) return;
    try {
      await deleteAdminGasto(expense.id);
      panel.show(null);
      toast.success('Gasto eliminado');
      reload();
    } catch (err) {
      toast.error(err.message || 'No se pudo eliminar el gasto.');
    }
  };

  const expenses = data?.gastos || [];
  const summary = data?.resumen || {};
  const editing = panel.type === 'form' ? panel.current.expense : null;
  const edit = (expense) => panel.open({ type: 'form', expense });
  const filtered = Boolean(search.trim()) || category !== 'todas';
  const newButton = <Button icon={Plus} onClick={() => panel.open({ type: 'form' })}>Nuevo gasto</Button>;

  return (
    <div className="adm-page">
      <PageHeader
        title="Gastos"
        stats={[
          { label: 'Total del período', value: money(summary.total_monto) },
          { label: 'Movimientos', value: Number(summary.cantidad || 0).toLocaleString('es-AR') },
          { label: 'Promedio', value: money(summary.promedio) },
        ]}
      >
        {newButton}
      </PageHeader>
      <div className="adm-split">
        <div className="adm-list">
          <div className="adm-toolbar">
            <SearchBox value={search} onChange={change(setSearch)} placeholder="Descripción o proveedor" label="Buscar gastos" />
            {!isMobile && <Select label="Categoría" prefix="Categoría:" options={CATEGORY_FILTER} value={category} onChange={change(setCategory)} />}
            <PeriodPicker value={period} onChange={change(setPeriod)} />
            {isMobile && <Choices label="Categoría" scroll options={CATEGORY_FILTER} value={category} onChange={change(setCategory)} />}
          </div>

          {error ? (
            <ErrorBanner title="No se pudieron cargar los gastos" message={error} onRetry={reload} />
          ) : !data ? (
            <Loading label="Cargando gastos…" />
          ) : expenses.length === 0 ? (
            filtered
              ? <Empty icon={SearchX} title="No hay gastos con esos filtros" action={<Button tone="outline" onClick={() => { setSearch(''); change(setCategory)('todas'); }}>Limpiar filtros</Button>}>Probá con otra búsqueda u otra categoría.</Empty>
              : <Empty icon={WalletCards} title="No hay gastos en este período" action={newButton}>Anotá la luz, los proveedores o lo que vaya saliendo.</Empty>
          ) : isMobile ? (
            <ul className="adm-mlist">
              {expenses.map((expense) => (
                <li key={expense.id}>
                  <button type="button" className="adm-mrow" onClick={() => edit(expense)} aria-label={`Editar ${expense.descripcion}`}>
                    <span className="txt"><strong>{expense.descripcion}</strong><small>{[expense.categoria, expense.proveedor].filter(Boolean).join(', ')}</small></span>
                    <span className="end"><strong>{money(expense.monto)}</strong><small>{short(expense.fecha)}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <table className="adm-table">
              <thead><tr><th scope="col" style={{ width: '9%' }}>Fecha</th><th scope="col" style={{ width: '33%' }}>Detalle</th><th scope="col" style={{ width: '14%' }}>Categoría</th><th scope="col" style={{ width: '18%' }}>Proveedor</th><th scope="col" className="r" style={{ width: '14%' }}>Monto</th><th scope="col"><span className="adm-sr">Acciones</span></th></tr></thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id} className={editing?.id === expense.id ? 'selected' : ''}>
                    <td className="adm-num">{short(expense.fecha)}</td>
                    <td><TwoLines title={expense.descripcion} sub={[expense.comprobante && `Comprobante ${expense.comprobante}`, expense.notas].filter(Boolean).join('. ')} /></td>
                    <td><span className="adm-badge">{expense.categoria}</span></td>
                    <td>{expense.proveedor || '—'}</td>
                    <td className="r amount">{money(expense.monto)}</td>
                    <td className="r"><span className="adm-actions"><IconButton icon={Pencil} label={`Editar ${expense.descripcion}`} onClick={() => edit(expense)} /><IconButton icon={Trash2} tone="muted" label={`Eliminar ${expense.descripcion}`} onClick={() => remove(expense)} /></span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <Pagination pagination={data?.pagination} itemLabel="gastos" onChange={setPage} />
        </div>
        {panel.type === 'form' && (
          <ExpenseForm
            key={editing?.id || 'new'}
            expense={editing}
            unsaved={panel.unsaved}
            onClose={panel.close}
            onDelete={remove}
            onSaved={(message) => {
              panel.show(null);
              toast.success(message);
              reload();
            }}
          />
        )}
      </div>
    </div>
  );
}
