import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { useAddToCart } from '../../context/cartContext';
import { calcularPrecio, formatearPrecio } from '../../utils/precios';
import ProductPhoto from '../ProductPhoto/ProductPhoto';
import './ProductCard.css';

export default function ProductCard({ product }) {
  const addToCart = useAddToCart();
  const [added, setAdded] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!product) return null;

  const id = product.id_producto || product.id;
  const name = product.name || product.nombre || 'Producto Moli-Cell';
  const image = product.img_url || product.imagen;
  const { precio, anterior, porcentaje } = calcularPrecio(product);

  const handleAdd = () => {
    addToCart({ id, nombre: name, precio, imagen: image || '/producto-sin-foto.svg', stock: product.stock, cantidad: 1 });
    setAdded(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  };

  return (
    <article className="store-product-card">
      {porcentaje > 0 && <span className="card-badge-discount">-{porcentaje}%</span>}

      <Link to={`/producto/${id}`} className="card-photo-link">
        <ProductPhoto src={image} alt={name} />
      </Link>

      <h3 className="card-product-title">
        <Link to={`/producto/${id}`} title={name}>{name}</Link>
      </h3>

      <div className="card-footer">
        <div className="card-price-block">
          {anterior > precio && <span className="card-price-old">{formatearPrecio(anterior)}</span>}
          <span className="card-price-current">{formatearPrecio(precio)}</span>
        </div>
        {addToCart && product.stock !== 0 && (
          <button
            type="button"
            className={`card-add ${added ? 'added' : ''}`}
            onClick={handleAdd}
            aria-label={added ? `${name} agregado al carrito` : `Agregar ${name} al carrito`}
          >
            {added ? <Check size={20} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
          </button>
        )}
      </div>
    </article>
  );
}
