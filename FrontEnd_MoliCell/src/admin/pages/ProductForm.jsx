import { useId, useRef, useState } from 'react';
import { Camera, Check, ChevronDown, Eraser, Plus, Star, Trash2, Undo2, Upload, X } from 'lucide-react';
import { createAdminCategoria, createAdminMarca, createAdminProducto, updateAdminProducto, uploadAdminProductoImagen } from '../services/adminApi';
import { Button, Field, FormError, IconButton, Stepper, Switch } from '../ui/kit';
import Panel from '../ui/Panel';
import { useConfirm, useToast } from '../ui/feedbackContext';
import { useDismiss, useUnsaved } from '../ui/usePanel';
import { useIsMobile } from '../ui/useMediaQuery';
import { money, parseMoneyInput, typingMoney } from '../utils/format';
import { prepararFoto } from '../utils/prepararFoto';

const MAX_FOTOS = 10; // Límite que valida el backend
const MAX_SPECS = 30;
const REQUIRED = 'El campo es obligatorio';
let nextId = 0;

const nameOf = (item) => item?.name || item?.nombre || '';
const asMoney = (value) => (Number(value) > 0 ? typingMoney(Math.round(Number(value))) : '');
const newSpec = (name = '', value = '') => ({ id: ++nextId, name, value });

/** Categoría o marca: se elige de la lista o se crea ahí mismo. */
function Combobox({ id, label, items, value, text, error, onType, onSelect, onCreate }) {
  const [open, setOpen] = useState(false);
  // Al abrir se ve la lista completa; al escribir, solo lo que coincide.
  const [typing, setTyping] = useState(false);
  const inputRef = useRef(null);
  const listId = useId();
  const ref = useDismiss(open, () => setOpen(false));
  const query = text.trim().toLowerCase();
  const matches = typing && query ? items.filter((item) => nameOf(item).toLowerCase().includes(query)) : items;
  const exact = items.some((item) => nameOf(item).toLowerCase() === query);
  const show = () => {
    setTyping(false);
    setOpen(true);
  };

  return (
    <div className="adm-field" ref={ref}>
      <label htmlFor={id}>{label}</label>
      <div className="adm-input-wrap">
        <input
          id={id}
          ref={inputRef}
          type="text"
          role="combobox"
          className="adm-input"
          style={{ paddingRight: 46 }}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={Boolean(error)}
          autoComplete="off"
          placeholder="Buscar o crear"
          value={text}
          onChange={(event) => {
            onType(event.target.value);
            setTyping(true);
            setOpen(true);
          }}
          onClick={show}
          onKeyDown={(event) => {
            if (event.key === 'Tab') setOpen(false);
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              if (open) document.getElementById(listId)?.querySelector('button')?.focus();
              else show();
            }
          }}
        />
        <span className="post"><IconButton icon={ChevronDown} size={18} label={`Ver opciones de ${label.replace(' *', '').toLowerCase()}`} tabIndex={-1} onClick={() => { if (open) setOpen(false); else { show(); inputRef.current?.focus(); } }} /></span>
      </div>
      {open && (
        <ul
          className="adm-pop scroll"
          id={listId}
          role="listbox"
          aria-label={label}
          style={{ left: 0, right: 0, top: 78, minWidth: 0 }}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
            event.preventDefault();
            const buttons = [...event.currentTarget.querySelectorAll('button')];
            const next = buttons[buttons.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1)];
            (next || inputRef.current)?.focus();
          }}
        >
          {matches.map((item) => (
            <li key={item.id} role="option" aria-selected={String(item.id) === value}>
              <button type="button" className="adm-item" onClick={() => { onSelect(item); setOpen(false); }}>
                <span>{nameOf(item)}</span>
                {String(item.id) === value && <Check size={18} strokeWidth={2.6} aria-hidden="true" />}
              </button>
            </li>
          ))}
          {query && !exact && (
            <li role="option" aria-selected={false}>
              <button type="button" className="adm-item accent" onClick={() => { setOpen(false); onCreate(text.trim()); }}>
                <Plus size={19} aria-hidden="true" /><span>Crear “{text.trim()}”</span>
              </button>
            </li>
          )}
          {!matches.length && !query && <li className="adm-small" style={{ padding: 12 }}>No hay opciones cargadas.</li>}
        </ul>
      )}
      {error && <span className="adm-error">{error}</span>}
    </div>
  );
}

function initialValues(product, categorias, marcas) {
  if (!product) {
    return {
      form: { nombre: '', categoria_id: '', marca_id: '', precio: '', precio_costo: '', descuento: false, descuento_precio: '', destacado: false, stock: 1, descripcion: '' },
      catText: '', brandText: '', images: [], specs: [],
    };
  }
  const category = product.categorias?.[0];
  const categoryId = category ? String(category.id ?? category) : '';
  const brand = marcas.find((item) => String(item.id) === String(product.marca_id));
  const urls = [...new Set([product.img_url, ...(product.imagenes || [])].filter((url) => typeof url === 'string' && url))];
  return {
    form: {
      nombre: nameOf(product),
      categoria_id: categoryId,
      marca_id: product.marca_id ? String(product.marca_id) : '',
      precio: asMoney(product.precio),
      precio_costo: asMoney(product.precio_costo),
      descuento: Boolean(product.descuento),
      descuento_precio: asMoney(product.descuento_precio),
      destacado: Boolean(product.destacado),
      stock: Number(product.stock) || 0,
      descripcion: product.descripcion || '',
    },
    catText: nameOf(category) || nameOf(categorias.find((item) => String(item.id) === categoryId)),
    brandText: product.marca || nameOf(brand),
    images: urls.map((url) => ({ id: url, url, saved: url })),
    specs: Object.entries(product.especificaciones || {}).map(([name, value]) => newSpec(name, String(value ?? ''))),
  };
}

/**
 * Foto del formulario:
 * - url: lo que se ve en la miniatura
 * - saved: URL ya subida de esa misma versión (null si todavía no se subió)
 * - original / sinFondo: las dos versiones, para alternar sin volver a procesar
 */
const newPhoto = (file) => {
  const preview = URL.createObjectURL(file);
  return { id: `foto-${++nextId}`, file, url: preview, saved: null, original: { url: preview, saved: null }, sinFondo: null, processing: false, error: '' };
};

export default function ProductForm({ product, categorias, marcas, unsaved, onClose, onSaved, onCategoryCreated, onBrandCreated, onDelete }) {
  const confirm = useConfirm();
  const toast = useToast();
  const isMobile = useIsMobile();
  const [initial] = useState(() => initialValues(product, categorias, marcas));
  const [form, setForm] = useState(initial.form);
  const [catText, setCatText] = useState(initial.catText);
  const [brandText, setBrandText] = useState(initial.brandText);
  const [images, setImages] = useState(initial.images);
  const [specs, setSpecs] = useState(initial.specs);
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [quitarFondo, setQuitarFondo] = useState(false);
  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  useUnsaved(unsaved, dirty, 'Lo que cargaste en este producto se va a perder.');

  const update = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    setErrors((current) => ({ ...current, ...Object.fromEntries(Object.keys(patch).map((key) => [key, ''])) }));
    setDirty(true);
  };

  /* Fotos */
  const patchImage = (id, patch) => setImages((current) => current.map((image) => (image.id === id ? { ...image, ...patch } : image)));
  const removeBackground = async (image) => {
    if (image.sinFondo) return patchImage(image.id, { url: image.sinFondo, saved: image.sinFondo });
    patchImage(image.id, { processing: true, error: '' });
    try {
      const url = await uploadAdminProductoImagen(await prepararFoto(image.file), true);
      patchImage(image.id, { processing: false, sinFondo: url, url, saved: url });
    } catch (err) {
      patchImage(image.id, { processing: false, error: err.message || 'No se pudo quitar el fondo.' });
    }
  };
  const restoreOriginal = (image) => patchImage(image.id, { url: image.original.url, saved: image.original.saved });
  /** Al activarlo procesa las fotos que ya se agregaron; al apagarlo vuelven a la original. */
  const toggleBackground = (active) => {
    setQuitarFondo(active);
    images.filter((image) => image.file).forEach(active ? removeBackground : restoreOriginal);
  };
  const addFiles = (event) => {
    const selected = [...(event.target.files || [])];
    event.target.value = '';
    const files = selected.slice(0, Math.max(0, MAX_FOTOS - images.length));
    if (files.length < selected.length) toast.error(`Se pueden cargar hasta ${MAX_FOTOS} fotos por producto.`);
    if (!files.length) return;
    const added = files.map(newPhoto);
    setImages((current) => [...current, ...added]);
    setDirty(true);
    if (quitarFondo) added.forEach(removeBackground);
  };
  const changeImages = (change) => {
    setImages(change);
    setDirty(true);
  };
  /** Sube las fotos que quedaron con su fondo y devuelve todas las URLs en el orden que se ve. */
  const uploadPending = () =>
    Promise.all(images.map(async (image) => {
      if (image.saved) return image.saved;
      const saved = await uploadAdminProductoImagen(await prepararFoto(image.file), false);
      patchImage(image.id, { saved, original: { ...image.original, saved } });
      return saved;
    }));
  const processing = images.some((image) => image.processing);
  const photoError = images.find((image) => image.error && !image.sinFondo)?.error;

  /* Categoría y marca nuevas */
  const createInline = async (kind, name) => {
    const isCategory = kind === 'categoría';
    if (!(await confirm({ title: `¿Crear la ${kind} “${name}”?`, message: 'Va a quedar disponible para todos los productos.', confirmText: 'Crear' }))) return;
    try {
      const created = await (isCategory ? createAdminCategoria : createAdminMarca)(name);
      if (isCategory) {
        onCategoryCreated(created);
        setCatText(nameOf(created) || name);
        update({ categoria_id: String(created.id) });
      } else {
        onBrandCreated(created);
        setBrandText(nameOf(created) || name);
        update({ marca_id: String(created.id) });
      }
      toast.success(`Se creó la ${kind} “${name}”`);
    } catch (err) {
      toast.error(err.message || `No se pudo crear la ${kind}.`);
    }
  };

  /* Características */
  const patchSpec = (id, patch) => {
    setSpecs((current) => current.map((spec) => (spec.id === id ? { ...spec, ...patch } : spec)));
    setErrors((current) => ({ ...current, specs: '' }));
    setDirty(true);
  };

  const precio = parseMoneyInput(form.precio);
  const costo = parseMoneyInput(form.precio_costo);
  const promo = parseMoneyInput(form.descuento_precio);
  const cobrado = form.descuento && promo ? promo : precio;
  const margen = precio > 0 && costo > 0 ? cobrado - costo : null;

  const submit = async (event) => {
    event.preventDefault();
    if (saving || processing) return;
    const filled = specs.filter((spec) => spec.name.trim() || spec.value.trim());
    const names = filled.map((spec) => spec.name.trim().toLowerCase());
    const found = {
      nombre: !form.nombre.trim() && REQUIRED,
      categoria_id: !form.categoria_id && (catText.trim() ? 'Elegí una categoría de la lista o creala' : REQUIRED),
      marca_id: !form.marca_id && brandText.trim() && 'Elegí una marca de la lista o creala',
      precio: !precio && REQUIRED,
      descuento_precio: form.descuento && (!promo ? 'Poné el precio con descuento' : precio && promo >= precio && 'Tiene que ser menor que el precio de venta'),
      specs: filled.some((spec) => !spec.name.trim() || !spec.value.trim())
        ? 'Completá el nombre y el valor de cada característica.'
        : new Set(names).size < names.length && 'Hay una característica repetida.',
    };
    const first = Object.keys(found).find((key) => found[key]);
    if (first) {
      setErrors(found);
      document.getElementById(`product-${first}`)?.focus();
      return;
    }

    const data = new FormData();
    data.append('name', form.nombre.trim());
    data.append('precio', precio);
    data.append('precio_costo', costo);
    data.append('stock', form.stock);
    data.append('descuento', form.descuento);
    data.append('descuento_precio', form.descuento ? promo : '');
    data.append('destacado', form.destacado);
    data.append('marca_id', form.marca_id); // Vacío = sin marca
    data.append('categorias', JSON.stringify([Number(form.categoria_id)]));
    data.append('descripcion', form.descripcion.trim());
    data.append('especificaciones', JSON.stringify(Object.fromEntries(filled.map((spec) => [spec.name.trim(), spec.value.trim()]))));

    setSaving(true);
    setSubmitError('');
    try {
      const urls = await uploadPending();
      // Al editar siempre se manda la lista: si se quitaron todas las fotos, el backend las borra.
      if (urls.length > 0 || product) data.append('imagenes', JSON.stringify(urls));
      if (urls.length > 0) data.append('img_url', urls[0]);
      if (product) await updateAdminProducto(product.id, data);
      else await createAdminProducto(data);
      onSaved(product ? 'Producto actualizado' : 'Producto creado');
    } catch (err) {
      setSubmitError(err.message || 'No se pudo guardar el producto.');
      setSaving(false);
    }
  };

  const addButtons = (big) => (
    <button type="button" className={`product-add ${big ? 'big' : ''}`} onClick={() => fileRef.current?.click()}>
      <Upload size={big ? 30 : 22} aria-hidden="true" />
      {big ? 'Agregar fotos' : 'Agregar'}
      {big && <small>Hasta {MAX_FOTOS}. La primera es la principal.</small>}
    </button>
  );

  return (
    <Panel
      dialog
      title={product ? 'Editar producto' : 'Nuevo producto'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          {product && !isMobile && <Button tone="ghost-red" icon={Trash2} onClick={() => onDelete(product)} disabled={saving}>Dar de baja</Button>}
          {!isMobile && <Button tone="outline" style={{ marginLeft: 'auto' }} onClick={onClose} disabled={saving}>Cancelar</Button>}
          <Button type="submit" disabled={processing} busy={saving} busyText="Guardando…">{processing ? 'Procesando fotos…' : product ? 'Guardar cambios' : 'Crear producto'}</Button>
        </>
      }
    >
      <div className="product-cols">
        <div>
          {images.length === 0 ? addButtons(true) : (
            <ul className="product-photos" aria-label="Fotos">
              {images.map((image, index) => {
                const cutout = Boolean(image.sinFondo) && image.url === image.sinFondo;
                return (
                  <li key={image.id} aria-busy={image.processing}>
                    <img src={image.url} alt={`Foto ${index + 1}`} />
                    {index === 0 && <span className="main-tag">Principal</span>}
                    {image.processing ? (
                      <div className="busy" role="status"><i className="adm-spin" aria-hidden="true" />Quitando fondo…</div>
                    ) : (
                      <span className="tools">
                        {index > 0 && <IconButton icon={Star} size={17} label={`Usar la foto ${index + 1} como principal`} onClick={() => changeImages((current) => [current[index], ...current.filter((_, i) => i !== index)])} />}
                        {image.file && (
                          <IconButton
                            icon={cutout ? Undo2 : Eraser}
                            size={17}
                            disabled={saving}
                            label={cutout ? `Volver a la original de la foto ${index + 1}` : `Quitar el fondo de la foto ${index + 1}`}
                            onClick={() => (cutout ? restoreOriginal(image) : removeBackground(image))}
                          />
                        )}
                        <IconButton icon={X} size={17} label={`Quitar la foto ${index + 1}`} onClick={() => changeImages((current) => current.filter((_, i) => i !== index))} />
                      </span>
                    )}
                  </li>
                );
              })}
              {images.length < MAX_FOTOS && <li className="add">{addButtons(false)}</li>}
            </ul>
          )}
          {isMobile && images.length < MAX_FOTOS && <Button tone="outline" size="sm" icon={Camera} onClick={() => cameraRef.current?.click()}>Sacar una foto</Button>}
          {photoError && <p className="adm-error" role="alert">{photoError} Podés reintentar con la goma o guardar la foto con su fondo.</p>}
          {/* La cámara del sistema: enfoque, flash y resolución completa */}
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={addFiles} />
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={addFiles} />
          <Switch label="Quitar el fondo de las fotos nuevas" hint="Activalo para procesar las fotos que agregues" checked={quitarFondo} onChange={toggleBackground} disabled={processing || saving} />
          {!isMobile && <Field label="Descripción" rows={3} placeholder="Estado, qué incluye…" maxLength={5000} value={form.descripcion} onChange={(descripcion) => update({ descripcion })} />}
          <fieldset className="adm-fieldset" id="product-specs" tabIndex={-1} style={{ outline: 0 }}>
            <legend>Características</legend>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'stretch' }}>
              {specs.length === 0 && <p className="adm-small">Se muestran en la página del producto. Por ejemplo, color, memoria o conexión.</p>}
              {specs.map((spec) => (
                <div className="product-spec" key={spec.id}>
                  <input className="adm-input" aria-label="Característica" placeholder="Ej: Color" maxLength={50} value={spec.name} onChange={(event) => patchSpec(spec.id, { name: event.target.value })} />
                  <input className="adm-input" aria-label={`Valor de ${spec.name || 'la característica'}`} placeholder="Ej: Negro" maxLength={150} value={spec.value} onChange={(event) => patchSpec(spec.id, { value: event.target.value })} />
                  <IconButton icon={X} tone="muted" label={`Quitar ${spec.name || 'característica'}`} onClick={() => { setSpecs((current) => current.filter((item) => item.id !== spec.id)); setDirty(true); }} />
                </div>
              ))}
              {errors.specs && <span className="adm-error" role="alert">{errors.specs}</span>}
              {specs.length < MAX_SPECS && <div><Button tone="ghost" size="sm" icon={Plus} onClick={() => setSpecs((current) => [...current, newSpec()])}>Agregar característica</Button></div>}
            </div>
          </fieldset>
        </div>

        <div className="product-main">
          <Field id="product-nombre" label="Nombre *" placeholder="Ej: iPhone 14 Pro Max 256GB" maxLength={150} autoCapitalize="sentences" value={form.nombre} onChange={(nombre) => update({ nombre })} error={errors.nombre} />
          <div className="adm-pair product-cats">
            <Combobox id="product-categoria_id" label="Categoría *" items={categorias} value={form.categoria_id} text={catText} error={errors.categoria_id} onType={(text) => { setCatText(text); update({ categoria_id: '' }); }} onSelect={(item) => { setCatText(nameOf(item)); update({ categoria_id: String(item.id) }); }} onCreate={(name) => createInline('categoría', name)} />
            <Combobox id="product-marca_id" label="Marca" items={marcas} value={form.marca_id} text={brandText} error={errors.marca_id} onType={(text) => { setBrandText(text); update({ marca_id: '' }); }} onSelect={(item) => { setBrandText(nameOf(item)); update({ marca_id: String(item.id) }); }} onCreate={(name) => createInline('marca', name)} />
          </div>
          <div className="adm-pair">
            <Field id="product-precio" label="Precio de venta *" money placeholder="0" value={form.precio} onChange={(value) => update({ precio: value })} error={errors.precio} />
            <Field id="product-precio_costo" label="Precio de costo" money placeholder="0" value={form.precio_costo} onChange={(value) => update({ precio_costo: value })} />
          </div>
          {margen !== null && (
            <span className={`adm-hint ${margen >= 0 ? 'success' : 'danger'}`} style={{ marginTop: -8 }}>
              {margen >= 0 ? 'Ganás' : 'Perdés'} {money(Math.abs(margen))} por unidad{cobrado > 0 && ` (${Math.round((Math.abs(margen) / cobrado) * 100)}%)`}
            </span>
          )}
          <div className="adm-field" style={{ alignItems: 'flex-start' }}>
            <label htmlFor="product-stock">Stock</label>
            <div className="adm-row">
              <Stepper value={Number(form.stock) || 0} min={0} onChange={(stock) => update({ stock })} label="Stock" inputId="product-stock" />
            </div>
          </div>
          <hr className="adm-hr" />
          <Switch label="Precio con descuento" hint="El precio normal aparece tachado en la tienda" checked={form.descuento} onChange={(descuento) => update({ descuento })} />
          {form.descuento && <Field id="product-descuento_precio" label="Precio con descuento *" money placeholder="0" value={form.descuento_precio} onChange={(value) => update({ descuento_precio: value })} error={errors.descuento_precio} hint="Tiene que ser menor que el precio de venta." />}
          <hr className="adm-hr" />
          <Switch label="Destacado" hint="Aparece primero en la tienda" checked={form.destacado} onChange={(destacado) => update({ destacado })} />
          {isMobile && <Field label="Descripción" rows={3} placeholder="Estado, qué incluye…" maxLength={5000} value={form.descripcion} onChange={(descripcion) => update({ descripcion })} />}
        </div>
      </div>
      {product && isMobile && <div><Button tone="ghost-red" icon={Trash2} onClick={() => onDelete(product)} disabled={saving}>Dar de baja</Button></div>}
      <FormError>{submitError}</FormError>
    </Panel>
  );
}
