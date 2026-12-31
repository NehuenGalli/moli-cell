import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './ServiceBanner.css';

/** Acceso desde el inicio al seguimiento de una reparación. */
export default function ServiceBanner() {
  const navigate = useNavigate();
  const [codigo, setCodigo] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const limpio = codigo.trim();
    navigate(limpio ? `/servicio-tecnico?codigo=${encodeURIComponent(limpio)}` : '/servicio-tecnico');
  };

  return (
    <section className="service-banner-section" aria-labelledby="service-banner-heading">
      <div className="service-banner">
        <div className="service-banner-content">
          <h2 id="service-banner-heading">¿Nos dejaste tu celular?</h2>
          <p>Poné el código de tu orden y consultá el estado de la misma.</p>
        </div>
        <form className="service-banner-form" onSubmit={handleSubmit}>
          <input
            type="text"
            aria-label="Código de orden"
            placeholder="Código de orden"
            autoComplete="off"
            value={codigo}
            onChange={(event) => setCodigo(event.target.value)}
          />
          <button type="submit">Seguir</button>
        </form>
      </div>
    </section>
  );
}
