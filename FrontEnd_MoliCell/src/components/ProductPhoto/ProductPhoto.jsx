import { useState } from 'react';
import LazyImage from '../LazyImage/LazyImage';
import './ProductPhoto.css';

const SIN_FOTO = '/producto-sin-foto.svg';
const PROPORCION = 3 / 4;

/**
 * Foto de producto en un marco vertical de 3:4, como las que se sacan en el local.
 * Si la foto tiene otra proporción se ve entera y el espacio libre se completa
 * con la misma foto desenfocada.
 */
export default function ProductPhoto({ src, alt, eager = false, className = '' }) {
  const [rellenarSrc, setRellenarSrc] = useState(null);
  const image = src || SIN_FOTO;

  const handleLoad = (event) => {
    const { naturalWidth, naturalHeight, currentSrc } = event.currentTarget;
    if (!naturalHeight || currentSrc.endsWith(SIN_FOTO)) return;
    const diferencia = Math.abs(naturalWidth / naturalHeight - PROPORCION);
    setRellenarSrc(diferencia > 0.02 ? image : null);
  };

  return (
    <span className={`product-photo ${className}`}>
      {rellenarSrc === image && <img src={image} alt="" aria-hidden="true" className="product-photo-fill" />}
      {eager ? (
        <img
          src={image}
          alt={alt}
          className="product-photo-img"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          onLoad={handleLoad}
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = SIN_FOTO;
          }}
        />
      ) : (
        <LazyImage src={image} fallback={SIN_FOTO} alt={alt} className="product-photo-img" onLoad={handleLoad} />
      )}
    </span>
  );
}
