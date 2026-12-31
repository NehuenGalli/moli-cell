import useProductosPorCategoria from '../../hooks/useProductosPorCategoria';
import { crearEnlaceCatalogo } from '../../utils/categorias';
import ProductCarousel from '../ProductCarousel/ProductCarousel';

const PHONE_CASES_CATEGORY = /funda|templado|hidrogel/i;

export default function PhoneCases({ categorias = [] }) {
  const cases = useProductosPorCategoria(categorias, PHONE_CASES_CATEGORY);
  if (cases.productos.length === 0) return null;

  return (
    <ProductCarousel
      id="fundas"
      title="Fundas y templados"
      productos={cases.productos}
      link={crearEnlaceCatalogo(cases.categorias)}
      linkText="Ver todo"
      linkDetail="en fundas y templados"
      plural="fundas"
    />
  );
}
