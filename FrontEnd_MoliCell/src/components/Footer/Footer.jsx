import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import logoImg from '../../assets/logo-molicell.webp';
import { SOCIAL_LINKS } from '../../config/socialLinks';
import './Footer.css';

export default function Footer({ categorias = [] }) {
  const handleWhatsAppClick = () => {
    window.open(SOCIAL_LINKS.whatsapp, '_blank', 'noopener,noreferrer');
  };

  const handleSectionClick = (e, sectionId) => {
    if (window.location.pathname === '/') {
      const element = document.getElementById(sectionId);
      if (element) {
        e.preventDefault();
        const navbarOffset = 85;
        const elementPosition = element.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - navbarOffset;
        window.scrollTo({
          top: offsetPosition >= 0 ? offsetPosition : 0,
          behavior: 'smooth'
        });
      }
    }
  };

  return (
    <footer className="footer-site">
      
      {/* ─── CONTENIDO PRINCIPAL EN COLUMNAS ─── */}
      <div className="footer-main-content">
        <div className="footer-container">
          
          {/* Columna 1: Marca & Redes */}
          <div className="footer-col footer-col-brand">
            <Link to="/" className="footer-logo-link">
              <img src={logoImg} alt="Moli-Cell Logo" className="footer-logo-img" />
            </Link>
            <p className="footer-brand-desc">
              Reparación de celulares - Joysticks - Mantenimiento de PC - Impresiones 3D - Accesorios para celulares, PC, consolas y Tv. Fundas y templados en oferta
            </p>
            
            <div className="footer-social-links">
              <button 
                type="button" 
                onClick={handleWhatsAppClick} 
                className="social-btn whatsapp" 
                aria-label="WhatsApp"
                title="WhatsApp"
              >
                <MessageCircle size={18} />
              </button>

              <a 
                href={SOCIAL_LINKS.instagram}
                target="_blank" 
                rel="noopener noreferrer" 
                className="social-btn instagram" 
                aria-label="Instagram"
                title="Instagram"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
                </svg>
              </a>

              <a
                href={SOCIAL_LINKS.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="social-btn facebook"
                aria-label="Facebook"
                title="Facebook"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14A28 28 0 0 0 14.64 2C11.93 2 10 3.66 10 6.7v2.8H7v4h3V22h4z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Columna 2: Categorías Dinámicas */}
          <div className="footer-col footer-col-categories">
            <h3 className="footer-col-title">Categorías</h3>
            <ul className="footer-links-list">
              {categorias && categorias.length > 0 ? (
                categorias.slice(0, 5).map((cat) => {
                  const catName = cat.name || cat.nombre || 'Categoría';
                  return (
                    <li key={cat.id || cat.id_categoria || catName}>
                      <Link to={`/catalogo?categoria=${encodeURIComponent(catName)}`}>
                        {catName}
                      </Link>
                    </li>
                  );
                })
              ) : (
                <>
                  <li><Link to="/catalogo?categoria=Accesorios%20PC">Accesorios PC</Link></li>
                  <li><Link to="/catalogo?categoria=Auriculares">Auriculares</Link></li>
                  <li><Link to="/catalogo?categoria=Celulares">Celulares</Link></li>
                  <li><Link to="/catalogo?categoria=Repuestos">Repuestos</Link></li>
                  <li><Link to="/catalogo?categoria=Impresiones%203D">Impresiones 3D</Link></li>
                </>
              )}
            </ul>
          </div>

          {/* Columna 3: Tienda / Shop */}
          <div className="footer-col">
            <h3 className="footer-col-title">Tienda</h3>
            <ul className="footer-links-list">
              <li><Link to="/catalogo">Catálogo Completo</Link></li>
              <li><Link to="/catalogo?ofertas=true" onClick={(e) => handleSectionClick(e, 'ofertas')}>Ofertas y Descuentos</Link></li>
              <li><Link to="/catalogo?destacados=true" onClick={(e) => handleSectionClick(e, 'destacados')}>Productos Destacados</Link></li>
              <li><Link to="/catalogo">Novedades</Link></li>
              <li><a href="/#marcas" onClick={(e) => handleSectionClick(e, 'marcas')}>Nuestras Marcas</a></li>
            </ul>
          </div>

          {/* Columna 4: Empresa / Info */}
          <div className="footer-col">
            <h3 className="footer-col-title">Empresa</h3>
            <ul className="footer-links-list">
              <li><Link to="/">Inicio</Link></li>
              <li><Link to="/servicio-tecnico">Servicio Técnico</Link></li>
              <li><Link to="/contacto">Contacto & Ubicación</Link></li>
            </ul>
          </div>

        </div>
      </div>

      {/* ─── BARRA INFERIOR DE COPYRIGHT ─── */}
      <div className="footer-bottom-bar">
        <div className="footer-bottom-container">
          <p className="copyright-text">
            Copyright © Moli-Cell {new Date().getFullYear()}. All Rights Reserved.
          </p>
        </div>
      </div>

    </footer>
  );
}
