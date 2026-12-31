import ProductCarousel from '../ProductCarousel/ProductCarousel';

/** Aparece en el inicio sólo si hay al menos un producto en oferta. */
export default function Offers({ productos = [] }) {
  const ofertas = productos.filter((p) => p.descuento === true || p.descuento === 'true' || p.descuento === 1).slice(0, 10);
  if (ofertas.length === 0) return null;

  return (
    <ProductCarousel
      id="ofertas"
      title="Ofertas"
      productos={ofertas}
      link="/catalogo?ofertas=true"
      linkText="Ver todas"
      linkDetail="las ofertas"
      plural="ofertas"
    />
  );
}
