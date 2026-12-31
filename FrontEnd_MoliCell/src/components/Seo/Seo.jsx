import { useEffect } from 'react';
import { etiquetas, jsonSeguro } from '../../utils/seo';

const ID_DATOS = 'datos-producto';

function escribir([tag, atributo, clave, valor]) {
  let nodo = document.head.querySelector(`${tag}[${atributo}="${clave}"]`);
  if (!nodo) {
    nodo = document.createElement(tag);
    nodo.setAttribute(atributo, clave);
    document.head.append(nodo);
  }
  nodo.setAttribute(tag === 'link' ? 'href' : 'content', valor);
}

/**
 * Título, descripción y datos de la página actual. Actualiza las etiquetas que ya
 * trae index.html en vez de agregar otras: con dos <title>, manda el primero.
 */
export default function Seo({ titulo, descripcion, ruta, imagen, datos, noIndexar = false }) {
  const json = datos ? jsonSeguro(datos) : '';

  useEffect(() => {
    document.title = titulo;
    etiquetas({ titulo, descripcion, ruta, imagen }).forEach(escribir);
  }, [titulo, descripcion, ruta, imagen]);

  useEffect(() => {
    document.getElementById(ID_DATOS)?.remove();
    if (!json) return undefined;
    const script = document.createElement('script');
    script.id = ID_DATOS;
    script.type = 'application/ld+json';
    script.textContent = json;
    document.head.append(script);
    return () => script.remove();
  }, [json]);

  // React lo ubica en <head> y lo quita al cambiar de página.
  return noIndexar ? <meta name="robots" content="noindex, follow" /> : null;
}
