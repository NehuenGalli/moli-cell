import { useCallback, useEffect, useState } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { createAdminCategoria, createAdminMarca, deleteAdminCategoria, deleteAdminMarca, fetchAdminCategorias, fetchAdminMarcas, updateAdminCategoria, updateAdminMarca } from '../services/adminApi';
import { Button, Choices, ErrorBanner, IconButton, Loading, PageHeader, SearchBox } from '../ui/kit';
import { useConfirm, useToast } from '../ui/feedbackContext';
import { useIsMobile } from '../ui/useMediaQuery';
import './AdminCategoriesBrandsPage.css';

const LISTS = {
  categorias: { title: 'Categorías', one: 'categoría', create: createAdminCategoria, rename: updateAdminCategoria, remove: deleteAdminCategoria },
  marcas: { title: 'Marcas', one: 'marca', create: createAdminMarca, rename: updateAdminMarca, remove: deleteAdminMarca },
};
const nameOf = (item) => item.name || item.nombre || '';
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** Fila de la lista. El lápiz la convierte en un campo para cambiar el nombre. */
function CatalogRow({ item, onRename, onRemove }) {
  const name = nameOf(item);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const close = () => { setDraft(null); setError(''); };

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    const next = draft.trim();
    if (next === name) return close();
    setSaving(true);
    const problem = await onRename(item, next);
    setSaving(false);
    if (problem) setError(problem);
    else close();
  };

  if (draft === null) {
    return (
      <li>
        <span>{name}</span>
        <div className="catalog-actions">
          <IconButton icon={Pencil} size={18} tone="muted" label={`Renombrar ${name}`} onClick={() => setDraft(name)} />
          <IconButton icon={Trash2} size={18} tone="muted" label={`Eliminar ${name}`} onClick={() => onRemove(item)} />
        </div>
      </li>
    );
  }
  return (
    <li className="editing">
      <form onSubmit={save} noValidate>
        <input className="adm-input" value={draft} onChange={(event) => { setDraft(event.target.value); setError(''); }} onKeyDown={(event) => event.key === 'Escape' && close()} aria-label={`Nuevo nombre de ${name}`} aria-invalid={error ? true : undefined} maxLength={100} autoCapitalize="sentences" autoFocus />
        <IconButton type="submit" icon={Check} size={20} label="Guardar nombre" disabled={saving} />
        <IconButton icon={X} size={20} tone="muted" label="Cancelar" onClick={close} disabled={saving} />
      </form>
      {error && <p className="adm-error" role="alert">{error}</p>}
    </li>
  );
}

/** El mismo campo busca en la lista y, si no está, crea. */
function CatalogList({ type, items, onChanged }) {
  const confirm = useConfirm();
  const toast = useToast();
  const { title, one, create, rename, remove } = LISTS[type];
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const shown = items.filter((item) => plain(nameOf(item)).includes(plain(text)));

  const add = async (event) => {
    event.preventDefault();
    if (saving) return;
    const name = text.trim();
    if (!name) return setError(`Escribí el nombre de la ${one}.`);
    if (items.some((item) => plain(nameOf(item)) === plain(name))) return setError(`Esa ${one} ya existe.`);
    setSaving(true);
    try {
      await create(name);
      setText('');
      toast.success(`Se agregó la ${one} “${name}”`);
      onChanged();
    } catch (err) {
      setError(err.message || `No se pudo agregar la ${one}.`);
    } finally {
      setSaving(false);
    }
  };

  /** Devuelve el motivo si no se pudo, para mostrarlo en la fila. */
  const renameItem = async (item, name) => {
    if (!name) return `Escribí el nombre de la ${one}.`;
    if (items.some((other) => other.id !== item.id && plain(nameOf(other)) === plain(name))) return `Esa ${one} ya existe.`;
    try {
      await rename(item.id, name);
    } catch (err) {
      return err.message || `No se pudo cambiar el nombre de la ${one}.`;
    }
    toast.success(`Ahora se llama “${name}”`);
    onChanged();
    return '';
  };

  const drop = async (item) => {
    const ok = await confirm({ title: `¿Eliminar la ${one} “${nameOf(item)}”?`, message: 'Solo se puede si ningún producto la usa.', confirmText: 'Eliminar', tone: 'danger' });
    if (!ok) return;
    try {
      await remove(item.id);
      toast.success(`Se eliminó la ${one} “${nameOf(item)}”`);
      onChanged();
    } catch (err) {
      toast.error(err.message || `No se pudo eliminar la ${one}.`);
    }
  };

  return (
    <section className="adm-card" aria-label={title}>
      <div className="catalog-head">
        <h2>{title} <span>{items.length}</span></h2>
        <form onSubmit={add} noValidate>
          <SearchBox value={text} onChange={(value) => { setText(value); setError(''); }} placeholder="Buscar o crear" label={`Buscar o crear una ${one}`} maxLength={100} autoCapitalize="sentences" />
          <Button type="submit" busy={saving} aria-label={`Agregar ${one}`}>Agregar</Button>
        </form>
      </div>
      {error && <p className="adm-error" role="alert" style={{ paddingBottom: 12 }}>{error}</p>}
      {shown.length === 0 ? (
        <p className="adm-muted">{text.trim() ? `No existe “${text.trim()}”. Tocá Agregar para crearla.` : `Todavía no hay ${title.toLowerCase()}.`}</p>
      ) : (
        <ul className="catalog-list">
          {shown.map((item) => (
            <CatalogRow key={item.id} item={item} onRename={renameItem} onRemove={drop} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AdminCategoriesBrandsPage() {
  const isMobile = useIsMobile();
  const [tab, setTab] = useState('categorias');
  const [lists, setLists] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [categorias, marcas] = await Promise.all([fetchAdminCategorias(), fetchAdminMarcas()]);
      setLists({ categorias, marcas });
      setError('');
    } catch (err) {
      setError(err.message || 'Revisá la conexión a internet y probá de nuevo.');
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <div className="adm-page">
      <PageHeader title="Categorías y marcas" />
      {error && <ErrorBanner title="No se pudieron cargar las categorías y marcas" message={error} onRetry={load} />}
      {!lists ? (
        !error && <Loading />
      ) : (
        <>
          {isMobile && <Choices label="Lista" kind="opt" value={tab} onChange={setTab} options={Object.entries(LISTS).map(([value, { title }]) => ({ value, label: title, count: lists[value].length }))} />}
          <div className="catalog">
            {Object.keys(LISTS).filter((type) => !isMobile || type === tab).map((type) => <CatalogList key={type} type={type} items={lists[type]} onChanged={load} />)}
          </div>
        </>
      )}
    </div>
  );
}
