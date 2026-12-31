import { Link } from 'react-router-dom';
import { crearEnlaceWhatsApp } from '../../config/socialLinks';
import './HomeActions.css';

const PRESUPUESTO_URL = crearEnlaceWhatsApp('Hola Moli-Cell! Quiero un presupuesto para reparar mi celular. Marca, modelo y problema: ');

/** Los dos accesos principales del inicio: catálogo y presupuesto de reparación. */
export default function HomeActions({ className = '' }) {
  return (
    <div className={`home-actions ${className}`}>
      <Link to="/catalogo" className="home-action-catalog">Ver el catálogo</Link>
      <a href={PRESUPUESTO_URL} target="_blank" rel="noopener noreferrer" className="home-action-quote">Pedir presupuesto</a>
    </div>
  );
}
