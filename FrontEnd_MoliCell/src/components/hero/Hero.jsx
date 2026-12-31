import { Percent, Truck, Wrench } from 'lucide-react';
import heroDesktop1870 from '../../assets/hero-cliente-desktop-1870.webp';
import heroDesktop1280 from '../../assets/hero-cliente-desktop-1280.webp';
import heroCelular from '../../assets/hero-celular.webp';
import HomeActions from '../HomeActions/HomeActions';
import './Hero.css';

const MENSAJES = [
  { icon: Percent, text: '15% de descuento abonando en efectivo' },
  { icon: Truck, text: 'Envío hasta 20 km de nuestro local' },
];
// Se repiten para llenar pantallas anchas; la segunda mitad cierra el bucle.
const REPETICIONES = 8;

function FranjaMovil() {
  return (
    <div className="marquee">
      <div className="marquee-track">
        {Array.from({ length: REPETICIONES }, (_, vuelta) => MENSAJES.map(({ icon: Icon, text }) => (
          <span key={`${vuelta}-${text}`} className="marquee-item" aria-hidden={vuelta > 0 || undefined}>
            <Icon size={16} aria-hidden="true" />
            {text}
          </span>
        )))}
      </div>
    </div>
  );
}

/**
 * En compu se ve la imagen completa del local. En celular esa imagen, apaisada,
 * queda muy chica: se arma en vertical con su foto, sus colores y su titular.
 */
export default function Hero() {
  return (
    <section className="hero" aria-label="Moli-Cell, venta, reparaciones y accesorios en Quilmes">
      <FranjaMovil />
      <div className="hero-body">
        <div className="hero-copy">
          <h1>
            <span className="hero-title-small">Colocación de</span>{' '}
            <span className="hero-title-violet">templados</span>{' '}
            <span className="hero-title-green">e hidrogel</span>
          </h1>
          <p>Para todos los modelos</p>
        </div>

        <div className="hero-media">
          <picture>
            <source media="(max-width: 640px)" srcSet={heroCelular} width="540" height="460" />
            <img
              src={heroDesktop1870}
              srcSet={`${heroDesktop1280} 1280w, ${heroDesktop1870} 1870w`}
              sizes="(max-width: 1440px) 100vw, 1392px"
              alt="Moli-Cell: colocación de templados e hidrogel y servicio técnico"
              width="1870"
              height="841"
              loading="eager"
              fetchPriority="high"
            />
          </picture>
          <svg className="hero-curves" viewBox="0 -34 390 406" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0-34H390V-28C265 76 140 120 0 118Z" fill="#fff" />
            <path d="M0 116C140 118 265 74 390-30V0C270 90 150 140 0 150Z" fill="#6DBE1E" />
            <path d="M0 318C120 372 270 372 390 292V372H0Z" fill="#6DBE1E" />
            <path d="M0 340C130 384 280 378 390 318V373H0Z" fill="#3B1A80" />
          </svg>
        </div>

        <div className="hero-service">
          <div className="hero-service-text">
            <Wrench size={26} aria-hidden="true" />
            <p><strong>Servicio técnico</strong>Pantallas, baterías, puertos y más</p>
          </div>
          <HomeActions />
        </div>
      </div>
    </section>
  );
}
