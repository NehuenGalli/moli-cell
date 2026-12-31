import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Package, Pencil, Plus, RefreshCw, SearchX, Star, Trash2 } from 'lucide-react';
import { deleteAdminProducto, fetchAdminCategorias, fetchAdminMarcas, fetchAdminProductos, reactivarAdminProducto, updateAdminProducto } from '../services/adminApi';
import {
  ActiveFilters, Button, Choices, Empty, ErrorBanner, FilterButton, IconButton, Loading, OptionGroup, PageHeader,
  Pagination, RowMenu, SearchBox, Stepper, Thumb, TwoLines,
} from '../ui/kit';
import Panel from '../ui/Panel';
import ProductForm from './ProductForm';
import { useConfirm, useToast } from '../ui/feedbackContext';
import { useOpenFromUrl, usePanel } from '../ui/usePanel';
import { useIsMobile } from '../ui/useMediaQuery';
import { money } from '../utils/format';
import { salePrice } from '../utils/payments';
import { stockLevel } from '../utils/stock';
import './AdminProductsPage.css';

const STATUS = [
  { value: 'activos', label: 'Activos' },
  { value: 'inactivos', label: 'Dados de baja' },
  { value: 'todos', label: 'Todos' },
];
// Filtros de un toque: se puede usar uno por vez; combinarlos, desde el panel.
const QUICK = [
  { value: 'todos', label: 'Todos' },
  { value: 'stockBajo', label: 'Stock bajo' },
  { value: 'conDescuento', label: 'Con descuento' },
  { value: 'destacados', label: 'Destacados' },
];
const FLAGS = ['stockBajo', 'conDescuento', 'destacados'];
const DEFAULT_FILTERS = { status: 'activos', stockBajo: false, conDescuento: false, destacados: false, categorias: [], marcas: [] };

const nameOf = (item) => item?.name || item?.nombre || '';
const categoryOf = (product) => nameOf(product.categorias?.[0]) || product.categorias?.[0] || 'Sin categoría';
const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function CheckList({ legend, placeholder, items, selected, onChange }) {
  const [query, setQuery] = useState('');
  // Las elegidas primero, para verlas sin buscar.
  const shown = items
    .filter((item) => plain(nameOf(item)).includes(plain(query.trim())))
    .sort((a, b) => selected.includes(String(b.id)) - selected.includes(String(a.id)));
  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <fieldset className="adm-fieldset">
      <legend>{legend}{selected.length > 0 && `, ${selected.length} ${selected.length === 1 ? 'elegida' : 'elegidas'}`}</legend>
      {items.length > 8 && <SearchBox value={query} onChange={setQuery} placeholder={placeholder} />}
      <div className="adm-check-grid">
        {shown.map((item) => (
          <label key={item.id} className="adm-check"><input type="checkbox" checked={selected.includes(String(item.id))} onChange={() => toggle(String(item.id))} /><span>{nameOf(item)}</span></label>
        ))}
      </div>
    </fieldset>
  );
}

function ProductFilters({ initial, categorias, marcas, onClose, onApply }) {
  const [draft, setDraft] = useState(initial);
  const set = (patch) => setDraft((current) => ({ ...current, ...patch }));
  return (
    <Panel
      sheet
      title="Filtros"
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}
      footer={
        <>
          <Button tone="outline" onClick={() => setDraft(DEFAULT_FILTERS)}>Limpiar</Button>
          <Button type="submit">Ver resultados</Button>
        </>
      }
    >
      <OptionGroup legend="Estado" options={STATUS} value={draft.status} onChange={(status) => set({ status })} />
      <fieldset className="adm-fieldset">
        <legend>Mostrar solo</legend>
        <div className="adm-chips">
          {QUICK.slice(1).map(({ value, label }) => <button key={value} type="button" className="adm-chip adm-opt" aria-pressed={draft[value]} onClick={() => set({ [value]: !draft[value] })}>{label}</button>)}
        </div>
      </fieldset>
      <CheckList legend="Categorías" placeholder={`Buscar entre ${categorias.length} categorías`} items={categorias} selected={draft.categorias} onChange={(value) => set({ categorias: value })} />
      <CheckList legend="Marcas" placeholder={`Buscar entre ${marcas.length} marcas`} items={marcas} selected={draft.marcas} onChange={(value) => set({ marcas: value })} />
    </Panel>
  );
}

export default function AdminProductsPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const isMobile = useIsMobile();
  const panel = usePanel();
  const [products, setProducts] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState({});

  const updateFilters = (next) => {
    setFilters(next);
    setPage(1);
  };
  useOpenFromUrl('nuevo', () => panel.open({ type: 'form' }));
  useOpenFromUrl('stock', () => updateFilters({ ...DEFAULT_FILTERS, stockBajo: true }));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchAdminProductos({
        incluirInactivos: filters.status !== 'activos',
        status: filters.status,
        conDescuento: filters.conDescuento,
        destacado: filters.destacados,
        stockBajo: filters.stockBajo || undefined,
        categoriaIds: filters.categorias.join(','),
        marcaIds: filters.marcas.join(','),
        search: debouncedSearch,
        page,
        limit: 15,
      });
      setProducts(Array.isArray(result) ? result : result?.productos || result?.data || []);
      setPagination(result?.pagination || {});
      setError('');
    } catch (err) {
      setError(err.message || 'Revisá la conexión a internet y probá de nuevo.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filters, page]);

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

  useEffect(() => {
    let active = true;
    Promise.all([fetchAdminCategorias(), fetchAdminMarcas()])
      .then(([cats, brands]) => {
        if (!active) return;
        setCategorias(cats);
        setMarcas(brands);
      })
      .catch((err) => active && setError(err.message || 'No se pudieron cargar las categorías y marcas.'));
    return () => {
      active = false;
    };
  }, []);

  const remove = async (product) => {
    const ok = await confirm({
      title: `¿Dar de baja “${product.name}”?`,
      message: 'Deja de verse en la tienda. Lo encontrás en “Dados de baja” y se puede reactivar.',
      confirmText: 'Dar de baja',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await deleteAdminProducto(product.id);
      panel.show(null);
      toast.success('Producto dado de baja');
      load();
    } catch (err) {
      toast.error(err.message || 'No se pudo dar de baja el producto.');
    }
  };

  const reactivate = async (product) => {
    try {
      await reactivarAdminProducto(product.id);
      toast.success(`“${product.name}” vuelve a estar activo`);
      load();
    } catch (err) {
      toast.error(err.message || 'No se pudo reactivar el producto.');
    }
  };

  /** Cambia un dato desde la lista, sin abrir el formulario. Si falla, vuelve atrás. */
  const quickUpdate = async (product, field, value) => {
    if (updating[product.id]) return;
    const apply = (next) => setProducts((current) => current.map((item) => (item.id === product.id ? { ...item, [field]: next } : item)));
    setUpdating((current) => ({ ...current, [product.id]: true }));
    apply(value);
    try {
      const data = new FormData();
      data.append(field, String(value));
      await updateAdminProducto(product.id, data);
    } catch (err) {
      apply(product[field]);
      toast.error(err.message || 'No se pudo guardar el cambio.');
    } finally {
      setUpdating((current) => ({ ...current, [product.id]: false }));
    }
  };

  const activeFilters = useMemo(() => {
    const list = [];
    const flagsOn = FLAGS.filter((flag) => filters[flag]);
    const drop = (patch) => () => updateFilters({ ...filters, ...patch });
    if (filters.status !== 'activos') list.push({ key: 'status', label: filters.status === 'todos' ? 'Activos y dados de baja' : 'Dados de baja', onRemove: drop({ status: 'activos' }) });
    // Con uno solo ya se ve en los botones de arriba.
    if (flagsOn.length > 1) flagsOn.forEach((flag) => list.push({ key: flag, label: QUICK.find((q) => q.value === flag).label, onRemove: drop({ [flag]: false }) }));
    [['categorias', categorias], ['marcas', marcas]].forEach(([key, options]) =>
      filters[key].forEach((id) => list.push({ key: `${key}${id}`, label: nameOf(options.find((option) => String(option.id) === id)) || 'Filtro', onRemove: drop({ [key]: filters[key].filter((x) => x !== id) }) }))
    );
    return list;
  }, [filters, categorias, marcas]);

  const flagsOn = FLAGS.filter((flag) => filters[flag]);
  const quick = flagsOn.length === 0 ? 'todos' : flagsOn.length === 1 ? flagsOn[0] : null;
  const setQuick = (value) => updateFilters({ ...filters, stockBajo: false, conDescuento: false, destacados: false, ...(value === 'todos' ? {} : { [value]: true }) });
  const filtered = activeFilters.length > 0 || flagsOn.length > 0 || Boolean(debouncedSearch);
  const openForm = (product) => panel.open({ type: 'form', product });
  const total = Number(pagination.totalItems) || products.length;
  const newButton = <Button icon={Plus} onClick={() => openForm()}>Nuevo producto</Button>;
  const price = (product) => <>{money(salePrice(product))}{product.descuento && product.descuento_precio ? <s>{money(product.precio)}</s> : null}</>;
  const stock = (product) => (
    <Stepper value={Number(product.stock) || 0} min={0} label={`Stock de ${product.name}`} tone={stockLevel(product.stock)} disabled={updating[product.id]} onChange={(value) => quickUpdate(product, 'stock', value)} />
  );
  const filterButton = <FilterButton count={activeFilters.length} onClick={() => panel.open({ type: 'filters' })} />;

  return (
    <div className="adm-page">
      <PageHeader title="Productos" stats={isMobile ? [] : [{ label: filtered ? 'Con estos filtros' : 'Activos', value: total.toLocaleString('es-AR') }]}>{newButton}</PageHeader>
      <div className="adm-split">
        <div className="adm-list">
          <div className="adm-toolbar">
            <SearchBox value={search} onChange={setSearch} placeholder={isMobile ? 'Nombre o marca' : 'Buscar por nombre o marca'} label="Buscar productos" />
            {isMobile && filterButton}
            <Choices label="Mostrar" scroll options={QUICK} value={quick} onChange={setQuick} />
            {!isMobile && filterButton}
          </div>
          <ActiveFilters filters={activeFilters} onClearAll={() => updateFilters(DEFAULT_FILTERS)} />

          {error ? (
            <ErrorBanner title="No se pudieron cargar los productos" message={error} onRetry={load} />
          ) : loading && products.length === 0 ? (
            <Loading label="Cargando productos…" rows={7} />
          ) : products.length === 0 ? (
            filtered
              ? <Empty icon={SearchX} title={debouncedSearch ? `No encontramos “${debouncedSearch}”` : 'No hay productos con esos filtros'} action={<Button tone="outline" onClick={() => { setSearch(''); updateFilters(DEFAULT_FILTERS); }}>Limpiar filtros</Button>}>Probá con otra palabra o sacá los filtros.</Empty>
              : <Empty icon={Package} title="Todavía no hay productos" action={newButton}>Cargá el primero para que aparezca en la tienda.</Empty>
          ) : isMobile ? (
            <ul className="adm-mlist">
              {products.map((product) => {
                const inactive = product.activo === false;
                return (
                  <li key={product.id} className="product-mrow">
                    <button type="button" onClick={() => openForm(product)} aria-label={`Editar ${product.name}`}>
                      <Thumb src={product.img_url} size={56} />
                      <span>
                        <strong>{product.name}</strong>
                        <span className="adm-small">{product.marca || categoryOf(product)}{product.destacado && ', destacado'}</span>
                        <strong className="adm-num product-price">{price(product)}</strong>
                      </span>
                    </button>
                    {inactive ? <Button size="sm" tone="outline" onClick={() => reactivate(product)}>Reactivar</Button> : stock(product)}
                  </li>
                );
              })}
            </ul>
          ) : (
            <table className="adm-table">
              <thead><tr><th scope="col" style={{ width: '36%' }}>Producto</th><th scope="col" style={{ width: '16%' }}>Categoría</th><th scope="col" className="r" style={{ width: '13%' }}>Precio</th><th scope="col" className="c" style={{ width: '15%' }}>Stock</th><th scope="col" className="c" style={{ width: '9%' }}>Destacado</th><th scope="col"><span className="adm-sr">Acciones</span></th></tr></thead>
              <tbody>
                {products.map((product) => {
                  const inactive = product.activo === false;
                  return (
                    <tr key={product.id}>
                      <td><TwoLines before={<Thumb src={product.img_url} />} title={product.name} sub={product.marca || 'Sin marca'} onClick={() => openForm(product)} label={`Abrir ${product.name}`} /></td>
                      <td>{categoryOf(product)}</td>
                      <td className="r amount">{money(salePrice(product))}{product.descuento && product.descuento_precio ? <><br /><s>{money(product.precio)}</s></> : null}</td>
                      <td className="c">{inactive ? <span className="adm-badge danger">Dado de baja</span> : stock(product)}</td>
                      <td className="c">
                        {!inactive && <button type="button" className="adm-icon product-star" aria-pressed={Boolean(product.destacado)} aria-label={`Destacar ${product.name}`} title={product.destacado ? 'Dejar de destacar' : 'Destacar en la tienda'} disabled={updating[product.id]} onClick={() => quickUpdate(product, 'destacado', !product.destacado)}><Star size={20} aria-hidden="true" /></button>}
                      </td>
                      <td className="r">
                        {inactive ? (
                          <Button size="sm" tone="outline" icon={RefreshCw} onClick={() => reactivate(product)}>Reactivar</Button>
                        ) : (
                          <span className="adm-actions">
                            <IconButton icon={Pencil} label={`Editar ${product.name}`} onClick={() => openForm(product)} />
                            <RowMenu
                              label={`Más acciones de ${product.name}`}
                              items={[
                                { label: 'Editar', icon: Pencil, onSelect: () => openForm(product) },
                                { label: 'Ver en la tienda', icon: ExternalLink, onSelect: () => window.open(`/producto/${product.id}`, '_blank', 'noopener') },
                                null,
                                { label: 'Dar de baja', icon: Trash2, danger: true, onSelect: () => remove(product) },
                              ]}
                            />
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <Pagination pagination={pagination} itemLabel="productos" onChange={setPage} />
        </div>
        {panel.type === 'filters' && <ProductFilters initial={filters} categorias={categorias} marcas={marcas} onClose={panel.close} onApply={(next) => { panel.show(null); updateFilters(next); }} />}
      </div>

      {panel.type === 'form' && (
        <ProductForm
          key={panel.current.product?.id || 'new'}
          product={panel.current.product}
          categorias={categorias}
          marcas={marcas}
          unsaved={panel.unsaved}
          onClose={panel.close}
          onSaved={(message) => {
            panel.show(null);
            toast.success(message);
            load();
          }}
          onCategoryCreated={(created) => setCategorias((current) => [...current, created])}
          onBrandCreated={(created) => setMarcas((current) => [...current, created])}
          onDelete={remove}
        />
      )}
    </div>
  );
}
