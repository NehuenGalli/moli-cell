import ProductCarousel from '../ProductCarousel/ProductCarousel';

/** Aparece en el inicio sólo si hay al menos un producto destacado. */
export default function FeaturedProducts({ productos = [] }) {
  const destacados = productos.filter((p) => p.destacado === true || p.es_destacado === true).slice(0, 10);
  if (destacados.length === 0) return null;

  return (
    <ProductCarousel
      id="destacados"
      title="Productos destacados"
      productos={destacados}
      link="/catalogo?destacados=true"
      linkText="Ver todos"
      linkDetail="los destacados"
      plural="destacados"
    />
  );
}
