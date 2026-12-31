import { Link } from 'react-router-dom';
import './BrandsBar.css';

const MAX_BRANDS = 12;

/** Marcas con productos en stock, de la que más tiene a la que menos. */
export default function BrandsBar({ marcas = [] }) {
  // "Otras" agrupa los productos sin marca cargada.
  const visibles = marcas
    .filter((marca) => marca.name !== 'Otras')
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_BRANDS);

  if (visibles.length === 0) return null;

  return (
    <section className="brands-section" id="marcas" aria-labelledby="brands-heading">
      <div className="brands-container">
        <h2 id="brands-heading">Nuestras marcas</h2>
        <ul className="brands-list">
          {visibles.map(({ name }) => (
            <li key={name}>
              <Link to={`/catalogo?marca=${encodeURIComponent(name)}`}>{name}</Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
