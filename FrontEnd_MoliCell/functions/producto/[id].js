// Completa el <head> de un producto antes de enviar la página: WhatsApp, Instagram y
// Facebook no ejecutan JavaScript, y sin esto muestran siempre los datos del inicio.
import { etiquetas, jsonSeguro, seoProducto } from '../../src/utils/seo.js';

const ESPERA_MS = 2500;
const CACHE_SEGUNDOS = 600;

/** Producto, null si no existe, o undefined si la API no respondió a tiempo. */
async function buscarProducto(id, { env, waitUntil }) {
  const url = `${env.VITE_API_URL}/producto/${id}`;
  const cache = caches.default;
  const guardada = await cache.match(url);
  if (guardada) return guardada.json();
  try {
    const respuesta = await fetch(url, { signal: AbortSignal.timeout(ESPERA_MS) });
    if (respuesta.status === 404) return null;
    if (!respuesta.ok) return undefined;
    const producto = await respuesta.json();
    waitUntil(cache.put(url, Response.json(producto, { headers: { 'Cache-Control': `max-age=${CACHE_SEGUNDOS}` } })));
    return producto;
  } catch {
    return undefined;
  }
}

export async function onRequestGet(context) {
  const { env, params, request } = context;
  const pagina = await env.ASSETS.fetch(new URL('/', request.url));
  const producto = /^\d{1,9}$/.test(params.id) ? await buscarProducto(params.id, context) : null;
  if (producto === null) return new Response(pagina.body, { status: 404, headers: pagina.headers });
  // Si la API no responde, la página se abre igual con los datos generales.
  if (!producto) return new Response(pagina.body, pagina);

  const seo = seoProducto(producto);
  const pendientes = new Map(etiquetas(seo).map((e) => [`${e[1]}=${e[2]}`, e]));
  const escribir = (atributo) => (nodo) => {
    const etiqueta = pendientes.get(`${atributo}=${nodo.getAttribute(atributo)}`);
    if (!etiqueta) return;
    nodo.setAttribute(etiqueta[0] === 'link' ? 'href' : 'content', etiqueta[3]);
    pendientes.delete(`${atributo}=${etiqueta[2]}`);
  };
  const escapar = (texto) => texto.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  const nueva = new HTMLRewriter()
    .on('title', { element: (nodo) => { nodo.setInnerContent(seo.titulo); } })
    .on('meta[name]', { element: escribir('name') })
    .on('meta[property]', {
      element(nodo) {
        // Las medidas de index.html son de la imagen general.
        if (seo.imagen && /^og:image:/.test(nodo.getAttribute('property'))) nodo.remove();
        else escribir('property')(nodo);
      },
    })
    .on('head', {
      element(nodo) {
        nodo.onEndTag((cierre) => {
          for (const [tag, atributo, clave, valor] of pendientes.values()) {
            cierre.before(`<${tag} ${atributo}="${clave}" ${tag === 'link' ? 'href' : 'content'}="${escapar(valor)}">`, { html: true });
          }
          cierre.before(`<script id="datos-producto" type="application/ld+json">${jsonSeguro(seo.datos)}</script>`, { html: true });
        });
      },
    })
    .transform(new Response(pagina.body, pagina));
  // El ETag es el de index.html y no distingue un producto de otro.
  nueva.headers.delete('ETag');
  return nueva;
}
