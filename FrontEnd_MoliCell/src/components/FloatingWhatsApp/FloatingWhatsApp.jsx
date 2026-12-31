import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { SOCIAL_LINKS } from '../../config/socialLinks';
import whatsappIcon from '../../assets/whatsapp-fontawesome.svg';
import './FloatingWhatsApp.css';

export default function FloatingWhatsApp() {
  const isHome = useLocation().pathname === '/';
  const [scrolled, setScrolled] = useState(false);

  // En celular, arriba de todo del inicio taparía los botones del hero.
  useEffect(() => {
    if (!isHome) return;
    const update = () => setScrolled(window.scrollY > 260);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [isHome]);

  return (
    <a
      href={SOCIAL_LINKS.whatsapp}
      className={`floating-whatsapp ${isHome && !scrolled ? 'floating-whatsapp-top' : ''}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribinos por WhatsApp"
      title="Escribinos por WhatsApp"
    >
      <img src={whatsappIcon} width="35" height="40" alt="" aria-hidden="true" />
    </a>
  );
}
