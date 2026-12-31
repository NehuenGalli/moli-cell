import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import LazyImage from '../LazyImage/LazyImage';
import cablesImg from '../../assets/categorias/cables.webp';
import fundasImg from '../../assets/categorias/fundas.webp';
import auricularesImg from '../../assets/categorias/auriculares.webp';
import parlantesImg from '../../assets/categorias/parlantes.webp';
import consolasImg from '../../assets/categorias/consolas.webp';
import lucesImg from '../../assets/categorias/luces.webp';
import soportesImg from '../../assets/categorias/soportes.webp';
import juguetesImg from '../../assets/categorias/juguetes.webp';
import { crearEnlaceCatalogo, filtrarCategorias } from '../../utils/categorias';
import './CategoryGrid.css';

// Cada acceso reúne las categorías cargadas en el panel cuyo nombre coincide.
const TILES = [
  { name: 'Cables y cargadores', match: /cable|cargador/i, image: cablesImg },
  { name: 'Fundas y templados', match: /funda|templado|hidrogel/i, image: fundasImg },
  { name: 'Auriculares', match: /auricular/i, image: auricularesImg },
  { name: 'Parlantes', match: /parlante/i, image: parlantesImg },
  { name: 'Consolas', match: /consola/i, image: consolasImg },
  { name: 'Luces', match: /\bluces\b|\bluz\b/i, image: lucesImg },
  { name: 'Soportes', match: /soporte/i, image: soportesImg },
  { name: 'Juguetes', match: /juguete/i, image: juguetesImg },
];

export default function CategoryGrid({ categorias = [] }) {
  const tiles = TILES
    .map((tile) => ({ ...tile, categorias: filtrarCategorias(categorias, tile.match) }))
    .filter((tile) => tile.categorias.length > 0);

  return (
    <section className="category-section" id="categorias" aria-labelledby="category-heading">
      <div className="category-header">
        <h2 id="category-heading">Categorías</h2>
        <Link to="/catalogo" className="category-all">
          Ver catálogo completo
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
      {tiles.length > 0 && (
        <div className="category-grid">
          {tiles.map((tile) => (
            <Link key={tile.name} to={crearEnlaceCatalogo(tile.categorias)} className="category-tile">
              <LazyImage src={tile.image} alt="" width="300" height="300" />
              <span>{tile.name}</span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
