import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from '../ProductCard/ProductCard';
import './ProductCarousel.css';

/**
 * Sección del inicio con una fila deslizable de productos.
 * A la vista el enlace muestra sólo `linkText`; `plural` nombra los productos en las flechas.
 */
export default function ProductCarousel({
  id, title, subtitle, productos = [], loading = false,
  link, linkText, linkDetail, plural, children,
}) {
  const trackRef = useRef(null);
  const [canScroll, setCanScroll] = useState({ left: false, right: false });
  const headingId = `${id}-heading`;

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const update = () => setCanScroll({
      left: track.scrollLeft > 10,
      right: track.scrollLeft < track.scrollWidth - track.clientWidth - 10,
    });
    update();
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      track.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [productos.length, loading]);

  const scroll = (direction) => {
    const track = trackRef.current;
    track?.scrollBy({ left: direction * track.clientWidth * 0.75, behavior: 'smooth' });
  };

  return (
    <section className="product-carousel" id={id} aria-labelledby={headingId}>
      <div className="product-carousel-container">
        <div className="product-carousel-header">
          <div>
            <h2 id={headingId}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <div className="product-carousel-actions">
            <Link to={link} className="product-carousel-link">
              <span>{linkText}{' '}<span className="product-carousel-link-detail">{linkDetail}</span></span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            {(canScroll.left || canScroll.right) && (
              <div className="product-carousel-nav">
                <button type="button" onClick={() => scroll(-1)} disabled={!canScroll.left} aria-label={`Ver ${plural} anteriores`}>
                  <ChevronLeft size={20} />
                </button>
                <button type="button" onClick={() => scroll(1)} disabled={!canScroll.right} aria-label={`Ver siguientes ${plural}`}>
                  <ChevronRight size={20} />
                </button>
              </div>
            )}
          </div>
        </div>

        {loading && (
          <div className="product-carousel-track" role="status" aria-label={`Cargando ${plural}…`}>
            {Array.from({ length: 5 }, (_, index) => <div key={index} className="product-carousel-skeleton" />)}
          </div>
        )}
        {!loading && (productos.length > 0 || children) && (
          <div className="product-carousel-track" ref={trackRef}>
            {productos.map((product) => (
              <ProductCard key={product.id_producto || product.id} product={product} />
            ))}
            {children}
          </div>
        )}
      </div>
    </section>
  );
}
