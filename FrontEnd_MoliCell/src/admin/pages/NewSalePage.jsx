import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, Delete, PackageSearch, Printer, X } from 'lucide-react';
import { createAdminVenta } from '../services/adminApi';
import { productoService } from '../../services/productoService';
import { SaleTicket } from '../components/Tickets';
import { Button, Empty, FormError, IconButton, SearchBox, Stepper, Thumb, Totals } from '../ui/kit';
import { useConfirm } from '../ui/feedbackContext';
import { useMediaQuery } from '../ui/useMediaQuery';
import { capitalize, money, typingMoney } from '../utils/format';
import { PAYMENT_METHODS, paymentLabel, salePrice } from '../utils/payments';
import { calcularTotalesVenta } from '../utils/sales';
import { stockLevel } from '../utils/stock';
import { isFreeSale } from '../utils/ventas';
import './NewSalePage.css';

const DRAFT_KEY = 'molicell_venta_en_curso';
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'];
const MAX_DIGITS = 9;

// Lo cargado sobrevive si se vuelve atrás o se recarga la página antes de registrar.
const readDraft = () => {
  try {
    const items = JSON.parse(sessionStorage.getItem(DRAFT_KEY));
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
};
const saveDraft = (items) => {
  try {
    if (items.length) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(items));
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* sin almacenamiento, solo se pierde el borrador */
  }
};

function PaymentPicker({ value, onChange }) {
  return (
    <fieldset className="adm-fieldset">
      <legend>Forma de pago</legend>
      <div className="sale-pay">
        {PAYMENT_METHODS.map((method) => (
          <button key={method.value} type="button" aria-pressed={value === method.value} onClick={() => onChange(method.value)}>{method.label}</button>
        ))}
      </div>
    </fieldset>
  );
}

function ProductPicker({ items, onAdd, onFree }) {
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const isWide = useMediaQuery('(min-width: 961px)');

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const found = await productoService.obtenerProductos({ q: query.trim(), limit: 30 });
        if (!active) return;
        setProducts(Array.isArray(found) ? found : []);
        setError('');
      } catch (err) {
        if (active) setError(err.message || 'No se pudieron cargar los productos.');
      } finally {
        if (active) setLoading(false);
      }
    }, query ? 300 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <section className="sale-main" aria-label="Productos" aria-busy={loading}>
      <SearchBox value={query} onChange={setQuery} placeholder={isWide ? 'Buscar por nombre, marca o modelo' : 'Nombre, marca o modelo'} label="Buscar producto" autoFocus={isWide} />
      {error && <FormError>{error}</FormError>}
      {!loading && !error && products.length === 0 && (
        <Empty
          icon={PackageSearch}
          title={query ? `No encontramos “${query.trim()}”` : 'No hay productos con stock'}
          action={<Button tone="outline" size="sm" onClick={onFree}>Pasar a venta libre</Button>}
        >
          Si no está cargado, podés registrar solo el monto.
        </Empty>
      )}
      <ul className="sale-grid">
        {products.map((product) => {
          const stock = Number(product.stock ?? 0);
          const quantity = items.find((item) => String(item.producto_id) === String(product.id))?.cantidad || 0;
          return (
            <li key={product.id}>
              <button
                type="button"
                className={`sale-product ${quantity ? 'in-cart' : ''} ${stock <= 0 ? 'out' : ''}`}
                disabled={stock <= 0 || quantity >= stock}
                onClick={() => onAdd(product)}
                aria-label={`Agregar ${product.name}`}
              >
                <Thumb src={product.img_url} size={isWide ? 68 : 56} />
                <span className="txt">
                  <span className="name">{product.name}</span>
                  <span className="price adm-num">{money(salePrice(product))}</span>
                  <span className={`stock ${stockLevel(stock)}`}>{stock > 0 ? `${stock} en stock` : 'Sin stock'}</span>
                </span>
                {quantity > 0 && <span className="qty" aria-hidden="true">{quantity}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function AmountPad({ value, onChange }) {
  const isWide = useMediaQuery('(min-width: 961px)');
  const write = (digits) => onChange(digits.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITS));
  return (
    <div className="sale-free">
      <div className="sale-amount">
        <label htmlFor="sale-amount">¿Cuánto cobraste?</label>
        <div>
          <span aria-hidden="true">$</span>
          {/* En el celular se usa el teclado de la pantalla: con inputMode none no se abre el del sistema. */}
          <input id="sale-amount" inputMode={isWide ? 'numeric' : 'none'} autoComplete="off" placeholder="0" autoFocus={isWide} value={typingMoney(value)} onChange={(event) => write(event.target.value)} />
        </div>
        <p>Es el importe final. No se le aplica descuento y no cambia el stock.</p>
      </div>
      <div className="sale-keys" role="group" aria-label="Teclado numérico">
        {KEYS.map((key) => <button key={key} type="button" onClick={() => write(value + key)}>{key}</button>)}
        <button type="button" onClick={() => write(value.slice(0, -1))} aria-label="Borrar"><Delete size={26} aria-hidden="true" /></button>
      </div>
    </div>
  );
}

function SaleDone({ sale, onAnother, onPrint }) {
  const headingRef = useRef(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  return (
    <main className="sale-done">
      <div>
        <span className="mark" aria-hidden="true"><Check size={32} strokeWidth={2.8} /></span>
        <div>
          <h2 ref={headingRef} tabIndex={-1} style={{ outline: 0 }}>Venta registrada</h2>
          <p className="adm-muted">{isFreeSale(sale) ? 'Venta libre' : 'Venta con productos'}, {paymentLabel(sale.metodo_pago)}.</p>
        </div>
        <p className="amount adm-num">{money(sale.monto)}</p>
        <Button size="lg" full onClick={onAnother}>Cargar otra venta</Button>
        <div className="adm-pair">
          <Button tone="outline" size="lg" icon={Printer} onClick={onPrint}>Ticket</Button>
          <Button tone="outline" size="lg" to="/admin/ventas" replace>Ir a Ventas</Button>
        </div>
      </div>
    </main>
  );
}

export default function NewSalePage() {
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isWide = useMediaQuery('(min-width: 961px)');
  const free = searchParams.get('modo') === 'libre';
  const [items, setItems] = useState(readDraft);
  const [amount, setAmount] = useState('');
  const [payment, setPayment] = useState('Efectivo');
  const [charging, setCharging] = useState(false); // Segundo paso, solo en el celular
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const [printing, setPrinting] = useState(false);

  useEffect(() => saveDraft(items), [items]);

  const totals = free
    ? { subtotal: Number(amount), rate: 0, discount: 0, total: Number(amount) }
    : calcularTotalesVenta(items, payment);
  const count = items.reduce((sum, item) => sum + item.cantidad, 0);
  const ready = totals.total > 0;

  const setMode = (mode) => {
    setError('');
    setSearchParams(mode === 'libre' ? { modo: 'libre' } : {}, { replace: true });
  };

  const addProduct = (product) => {
    setError('');
    setItems((current) => {
      const existing = current.find((item) => String(item.producto_id) === String(product.id));
      const stock = Number(product.stock ?? 0);
      if (existing) {
        return current.map((item) => (item === existing ? { ...item, stock, cantidad: Math.min(item.cantidad + 1, stock) } : item));
      }
      return [...current, { producto_id: product.id, name: product.name, precio: salePrice(product), cantidad: 1, stock }];
    });
  };
  const setQuantity = (id, cantidad) =>
    setItems((current) => (cantidad <= 0 ? current.filter((item) => item.producto_id !== id) : current.map((item) => (item.producto_id === id ? { ...item, cantidad } : item))));

  const leave = async () => {
    if (saving) return;
    if (!done && (items.length > 0 || amount)) {
      const ok = await confirm({ title: '¿Descartar la venta?', message: 'Se pierde lo que cargaste.', confirmText: 'Descartar', cancelText: 'Seguir cargando', tone: 'danger' });
      if (!ok) return;
    }
    saveDraft([]);
    navigate('/admin/ventas', { replace: true });
  };

  const register = async () => {
    if (saving || !ready) return;
    setSaving(true);
    setError('');
    try {
      const created = await createAdminVenta(
        free
          ? { tipo: 'libre', monto: totals.total, metodo_pago: payment }
          : { monto: totals.total, metodo_pago: payment, productos: items.map((item) => ({ producto_id: Number(item.producto_id), cantidad: item.cantidad })) }
      );
      setDone(created);
      if (free) setAmount('');
      else setItems([]);
    } catch (err) {
      setError(err.message || 'No se pudo registrar la venta.');
    } finally {
      setSaving(false);
    }
  };

  const another = () => {
    setDone(null);
    setCharging(false);
    setPayment('Efectivo');
  };

  const cart = (
    <section className="sale-cart" aria-label="Carrito">
      {isWide && (
        <div className="sale-cart-head">
          <h2>Carrito</h2>
          {items.length > 0 && <Button tone="ghost" size="sm" onClick={() => setItems([])}>Vaciar</Button>}
        </div>
      )}
      {items.length === 0 ? (
        <p>Tocá un producto para agregarlo. Con cada toque se suma una unidad.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.producto_id}>
              <span className="txt"><strong>{item.name}</strong><span className="adm-small adm-num">{money(item.precio)} c/u</span></span>
              <Stepper value={item.cantidad} min={0} max={item.stock} onChange={(value) => setQuantity(item.producto_id, value)} label={`Cantidad de ${item.name}`} />
              <strong className="adm-num">{money(item.precio * item.cantidad)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const closing = (
    <div className="sale-close">
      {(isWide || !free) && (
        <div className="sale-sum">
          {totals.rate > 0 && ready && (
            <>
              <div><span>Subtotal</span><span>{money(totals.subtotal)}</span></div>
              <div className="discount"><span>{totals.rate}% de descuento en efectivo</span><span>− {money(totals.discount)}</span></div>
            </>
          )}
          <Totals label="Total" value={money(totals.total)} size="big" />
        </div>
      )}
      <FormError>{error}</FormError>
      <Button tone="lime" full className="sale-submit" onClick={register} disabled={!ready} busy={saving} busyText="Registrando…">
        {ready ? 'Registrar venta' : free ? 'Poné el monto para registrar' : 'Agregá un producto'}
      </Button>
    </div>
  );

  // En el celular va de a un paso: primero los productos y después el cobro.
  const step = isWide ? 'all' : free ? 'free' : charging && items.length > 0 ? 'charge' : 'pick';

  return (
    <div className="sale">
      <header className="sale-top">
        <div>
          {isWide && <IconButton icon={ArrowLeft} label="Volver a Ventas" tone="soft" onClick={leave} />}
          {step === 'charge' && <IconButton icon={ArrowLeft} label="Volver a los productos" tone="white" onClick={() => setCharging(false)} />}
          <h1>Nueva venta</h1>
          {!isWide && <IconButton icon={X} label="Cerrar" tone="white" onClick={leave} />}
        </div>
        {!done && (
          <div className="sale-modes" role="group" aria-label="Tipo de venta">
            <button type="button" aria-pressed={!free} onClick={() => setMode('productos')}>Con productos</button>
            <button type="button" aria-pressed={free} onClick={() => setMode('libre')}>Venta libre</button>
          </div>
        )}
        <p>{capitalize(new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''))}</p>
      </header>

      {done ? (
        <SaleDone sale={done} onAnother={another} onPrint={() => setPrinting(true)} />
      ) : (
        <main className="sale-body">
          {step === 'pick' && (
            <>
              <ProductPicker items={items} onAdd={addProduct} onFree={() => setMode('libre')} />
              <div className="sale-bottom">
                <span><span className="adm-small">{count} {count === 1 ? 'producto' : 'productos'}</span><strong className="adm-num">{money(totals.subtotal)}</strong></span>
                <Button tone="lime" className="sale-submit" disabled={!ready} onClick={() => setCharging(true)}>Cobrar</Button>
              </div>
            </>
          )}
          {step === 'free' && (
            <>
              <section className="sale-main free" aria-label="Monto de la venta">
                <AmountPad value={amount} onChange={setAmount} />
                <PaymentPicker value={payment} onChange={setPayment} />
              </section>
              {closing}
            </>
          )}
          {step === 'charge' && (
            <section className="sale-side" aria-label="Cobro">
              <div className="sale-scroll">{cart}<PaymentPicker value={payment} onChange={setPayment} /></div>
              {closing}
            </section>
          )}
          {step === 'all' && (
            <>
              {free ? <section className="sale-main" aria-label="Monto de la venta"><AmountPad value={amount} onChange={setAmount} /></section> : <ProductPicker items={items} onAdd={addProduct} onFree={() => setMode('libre')} />}
              <aside className="sale-side" aria-label="Cobro">
                <div className="sale-scroll">
                  {free ? (
                    <section className="sale-cart">
                      <div className="sale-cart-head"><h2>Venta libre</h2></div>
                      <p>Solo el monto y cómo pagaron. Sirve para lo que no está cargado como producto.</p>
                    </section>
                  ) : cart}
                  <PaymentPicker value={payment} onChange={setPayment} />
                </div>
                {closing}
              </aside>
            </>
          )}
        </main>
      )}
      {printing && <SaleTicket sale={done} onClose={() => setPrinting(false)} />}
    </div>
  );
}
