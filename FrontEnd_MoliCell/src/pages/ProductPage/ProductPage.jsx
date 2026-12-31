import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ShoppingBag, 
  MessageCircle, 
  Truck, 
  ShieldCheck, 
  Check, 
  ChevronRight,
  Minus,
  Plus
} from 'lucide-react';
import ProductCard from '../../components/ProductCard/ProductCard';
import ProductPhoto from '../../components/ProductPhoto/ProductPhoto';
import { productoService } from '../../services';
import { calcularPrecio, DESCUENTO_EFECTIVO, formatearPrecio as formatPrice, precioEnEfectivo } from '../../utils/precios';
import { crearEnlaceWhatsApp } from '../../config/socialLinks';
import Seo from '../../components/Seo/Seo';
import { seoProducto } from '../../utils/seo';
import './ProductPage.css';


const MAX_RELATED = 5;

export default function ProductPage({ productos = [], onAddToCart }) {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(null);
  const [cantidad, setCantidad] = useState(1);
  const [added, setAdded] = useState(false);
  const [sameCategory, setSameCategory] = useState([]);

  // Scroll arriba y cargar producto desde el backend por ID
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    let active = true;

    const loadProduct = async () => {
      setCantidad(1);
      setAdded(false);
      setLoading(true);
      try {
        const fetched = await productoService.obtenerProductoPorId(id);
        if (!active) return;
        setProduct(fetched);
        setSelectedImage(fetched?.img_url || (Array.isArray(fetched?.imagenes) && fetched.imagenes[0]) || null);
      } catch (err) {
        console.error('Error al cargar el producto:', err);
        if (active) setProduct(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProduct();
    return () => { active = false; };
  }, [id]);

  // Productos de la misma categoría. Si falla, la página funciona igual sin ellos.
  const categoryId = product?.categorias?.[0]?.id;
  useEffect(() => {
    if (!categoryId) return;
    let active = true;
    const loadRelated = async () => {
      try {
        const data = await productoService.obtenerProductos({ categoriaIds: String(categoryId), excluirId: id, limit: MAX_RELATED });
        if (active) setSameCategory(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Error al cargar los productos relacionados:', err);
        if (active) setSameCategory([]);
      }
    };
    loadRelated();
    return () => { active = false; };
  }, [categoryId, id]);

  if (loading) {
    return (
      <div className="product-not-found-container">
        <h2>Cargando detalle del producto...</h2>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="product-not-found-container">
        <meta name="robots" content="noindex" />
        <h2>Producto no encontrado</h2>
        <p>El producto que estás buscando no está disponible o ha sido removido.</p>
        <Link to="/" className="btn-back-home">
          Volver al Inicio
        </Link>
      </div>
    );
  }

  const { precio: currentPrice, anterior: originalPrice, porcentaje: discountPct } = calcularPrecio(product);
  const specs = Object.entries(product.especificaciones || {}).filter(([, value]) => value !== null && String(value).trim() !== '');

  const gallery = [...new Set([product.img_url, ...(Array.isArray(product.imagenes) ? product.imagenes : [])].filter(Boolean))];
  const imagenesList = gallery.length ? gallery : ['/producto-sin-foto.svg'];

  const mainImage = selectedImage || imagenesList[0];
  const category = product.categoria || (Array.isArray(product.categorias) && product.categorias.length > 0 ? (typeof product.categorias[0] === 'object' ? product.categorias[0].name : product.categorias[0]) : null) || product.marca || 'General';

  // Primero los de la misma categoría; después, ofertas y destacados del inicio.
  const relatedProducts = [...new Map([...sameCategory, ...productos].map((p) => [String(p.id_producto || p.id), p])).values()]
    .filter((p) => String(p.id_producto || p.id) !== String(id))
    .slice(0, MAX_RELATED);

  const availableStock = product.stock !== undefined && product.stock !== null ? Number(product.stock) : 99;

  const handleQuantityChange = (delta) => {
    setCantidad((prev) => {
      const next = prev + delta;
      if (next < 1) return 1;
      if (availableStock > 0 && next > availableStock) return availableStock;
      return next;
    });
  };

  const handleAddToCartClick = () => {
    if (availableStock <= 0) return;
    if (onAddToCart) {
      onAddToCart({
        id: product.id_producto || product.id,
        nombre: product.name || product.nombre,
        precio: currentPrice,
        imagen: mainImage,
        stock: availableStock,
        cantidad: cantidad,
      });
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleWhatsAppConsult = () => {
    const text = `Hola Moli-Cell! Me interesa el producto *${product.name || product.nombre}* (${formatPrice(currentPrice)}). ¿Tienen stock disponible?`;
    window.open(crearEnlaceWhatsApp(text), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="product-page">
      <Seo {...seoProducto(product)} />
      <div className="product-page-container">
        
        {/* Breadcrumb */}
        <nav className="product-breadcrumb">
          <Link to="/">Inicio</Link>
          <ChevronRight size={14} />
          <Link to={`/catalogo?categoria=${encodeURIComponent(category)}`}>{category}</Link>
          <ChevronRight size={14} />
          <span className="active">{product.name || product.nombre}</span>
        </nav>

        {/* Grid de Detalle del Producto */}
        <div className="product-detail-grid">
          
          {/* Columna Izquierda: Fotos / Galería */}
          <div className="product-media-column">
            <div className="product-main-image-wrap">
              {discountPct > 0 && <span className="product-page-discount">-{discountPct}%</span>}
              <ProductPhoto key={mainImage} src={mainImage} alt={product.name || product.nombre} eager />
            </div>

            {/* Galería de miniaturas */}
            {imagenesList.length > 1 && (
              <div className="product-thumbnails-row">
                {imagenesList.map((img, idx) => (
                  <button
                    key={img}
                    type="button"
                    className="product-thumbnail"
                    aria-label={`Ver imagen ${idx + 1}`}
                    aria-pressed={mainImage === img}
                    onClick={() => setSelectedImage(img)}
                  >
                    <img src={img} alt={`Imagen ${idx + 1}`} loading="eager" decoding="async" width="66" height="88" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Columna Derecha: Información y Acciones */}
          <div className="product-info-column">
            <div className="product-header-tags">
              <span className="product-category-pill">{category}</span>
              {availableStock > 0 ? (
                <span className="product-stock-badge">
                  <span className="stock-dot"></span> {availableStock === 1 ? 'Queda 1 unidad' : `${availableStock} en stock`}
                </span>
              ) : (
                <span className="product-stock-badge out-of-stock">
                  <span className="stock-dot"></span> Sin stock
                </span>
              )}
            </div>

            <h1 className="product-title-main">{product.name || product.nombre}</h1>

            {/* Precios */}
            <div className="product-price-section">
              <div className="product-price-row">
                {originalPrice > currentPrice && (
                  <span className="product-price-original">
                    {formatPrice(originalPrice)}
                  </span>
                )}
                <span className="product-price-main">
                  {formatPrice(currentPrice)}
                </span>
              </div>

              <p className="product-cash-price">
                <strong>{formatPrice(precioEnEfectivo(currentPrice))} en efectivo</strong>, con el {DESCUENTO_EFECTIVO}% de descuento
              </p>
            </div>

            {/* Descripción breve */}
            {product.descripcion && (
              <div className="product-description-block">
                <p>{product.descripcion}</p>
              </div>
            )}

            {/* Selector de cantidad y botones */}
            <div className="product-actions-block">
              <div className="quantity-selector-wrap">
                <span className="quantity-label">Cantidad:</span>
                <div className="quantity-controls">
                  <button 
                    type="button" 
                    onClick={() => handleQuantityChange(-1)}
                    disabled={cantidad <= 1}
                    aria-label="Restar cantidad"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="quantity-num">{cantidad}</span>
                  <button 
                    type="button" 
                    onClick={() => handleQuantityChange(1)}
                    aria-label="Sumar cantidad"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              <div className="buttons-group">
                <button
                  type="button"
                  className={`btn-add-cart ${added ? 'added' : ''}`}
                  onClick={handleAddToCartClick}
                  disabled={availableStock <= 0}
                >
                  {availableStock <= 0 ? (
                    <span>Sin Stock Disponible</span>
                  ) : added ? (
                    <>
                      <Check size={18} />
                      <span>¡Agregado al carrito!</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag size={18} />
                      <span>Agregar al Carrito</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  className="btn-whatsapp-buy"
                  onClick={handleWhatsAppConsult}
                >
                  <MessageCircle size={18} />
                  <span>Consultar por WhatsApp</span>
                </button>
              </div>
            </div>

            {/* Badges de confianza */}
            <div className="product-trust-features">
              <div className="trust-item">
                <Truck size={20} className="trust-icon" />
                <div>
                  <h4>Envío hasta 20 km del local</h4>
                  <p>O retirás sin cargo en Blas Parera 3, Quilmes.</p>
                </div>
              </div>
              <div className="trust-item">
                <ShieldCheck size={20} className="trust-icon" />
                <div>
                  <h4>Garantía Oficial Moli-Cell</h4>
                  <p>Producto verificado con respaldo técnico oficial.</p>
                </div>
              </div>
            </div>

          </div>

        </div>

        {/* Características, sólo si el producto las tiene cargadas */}
        {specs.length > 0 && (
          <section className="product-specs" aria-labelledby="product-specs-heading">
            <h2 id="product-specs-heading">Características</h2>
            <dl className="product-specs-table">
              {specs.map(([key, value]) => (
                <div key={key} className="product-spec-row">
                  <dt>{key}</dt>
                  <dd>{String(value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Sección de Productos Relacionados */}
        {relatedProducts.length > 0 && (
          <section className="related-products-section">
            <div className="related-section-header">
              <h2>También te puede servir</h2>
            </div>

            <div className="related-products-grid">
              {relatedProducts.map((relProduct) => (
                <ProductCard 
                  key={relProduct.id_producto || relProduct.id} 
                  product={relProduct} 
                />
              ))}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
