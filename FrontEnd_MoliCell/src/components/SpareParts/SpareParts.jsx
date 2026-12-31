import { MessageCircle } from 'lucide-react';
import useProductosPorCategoria from '../../hooks/useProductosPorCategoria';
import { crearEnlaceWhatsApp } from '../../config/socialLinks';
import { crearEnlaceCatalogo } from '../../utils/categorias';
import ProductCarousel from '../ProductCarousel/ProductCarousel';
import './SpareParts.css';

const SPARE_PARTS_CATEGORY = /repuesto|m[oó]dulo/i;
const WHATSAPP_URL = crearEnlaceWhatsApp('Hola Moli-Cell! Busco un repuesto para mi celular. Marca y modelo: ');

export default function SpareParts({ categorias = [], loading = false }) {
  const spareParts = useProductosPorCategoria(categorias, SPARE_PARTS_CATEGORY);
  const { productos } = spareParts;

  return (
    <ProductCarousel
      id="repuestos"
      title="Repuestos &amp; Módulos"
      subtitle="Pantallas, baterías, cámaras, placas de carga y más."
      productos={productos}
      loading={loading || spareParts.loading}
      link={crearEnlaceCatalogo(spareParts.categorias.length ? spareParts.categorias : [{ name: 'Repuestos' }])}
      linkText="Ver todos"
      linkDetail="los repuestos"
      plural="repuestos"
    >
      <aside className={`spare-help ${productos.length === 0 ? 'spare-help-wide' : ''}`}>
        <h3>¿No encontrás tu modelo?</h3>
        <p>Pasanos la marca y el modelo de tu celular y te decimos si lo conseguimos.</p>
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={18} aria-hidden="true" />
          Consultar por WhatsApp
        </a>
      </aside>
    </ProductCarousel>
  );
}
