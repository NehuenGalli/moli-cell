import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import ProductCard from '../ProductCard/ProductCard';
import './CatalogPreview.css';

const MAX_PRODUCTS = 10;

/** Cierre del inicio: muestra del catálogo y acceso al listado completo. */
export default function CatalogPreview({ productos = [], total = 0, yaMostrados = [] }) {
  // Primero los que todavía no aparecieron en ofertas o destacados.
  const vistos = new Set(yaMostrados.map((p) => p.id));
  const visibles = [
    ...productos.filter((p) => !vistos.has(p.id)),
    ...productos.filter((p) => vistos.has(p.id)),
  ].slice(0, MAX_PRODUCTS);

  return (
    <section className="catalog-preview" id="catalogo" aria-labelledby="catalog-preview-heading">
      <h2 id="catalog-preview-heading">Más productos</h2>
      {visibles.length > 0 && (
        <div className="catalog-preview-grid">
          {visibles.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      )}
      <Link to="/catalogo" className="catalog-preview-button">
        {total > 1 ? `Ver los ${total.toLocaleString('es-AR')} productos` : 'Ver catálogo completo'}
        <ArrowRight size={20} aria-hidden="true" />
      </Link>
    </section>
  );
}
