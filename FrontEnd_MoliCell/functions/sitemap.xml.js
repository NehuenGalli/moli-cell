// Lista de páginas para los buscadores, con los productos que tienen stock.
import { PAGINAS, rutaCategoria, SITIO } from '../src/utils/seo.js';

const CACHE_SEGUNDOS = 6 * 60 * 60;
const ESPERA_MS = 60_000; // Con el plan gratuito, la API puede tardar en despertarse.

const escapar = (texto) => texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&apos;');

export async function onRequestGet({ env, request, waitUntil }) {
  const clave = new URL('/sitemap.xml', request.url).href;
  const guardado = await caches.default.match(clave);
  if (guardado) return guardado;

  let datos;
  try {
    const respuesta = await fetch(`${env.VITE_API_URL}/producto/sitemap`, { signal: AbortSignal.timeout(ESPERA_MS) });
    if (!respuesta.ok) throw new Error(`La API respondió ${respuesta.status}`);
    datos = await respuesta.json();
  } catch (error) {
    console.error('No se pudo armar el sitemap:', error);
    // Un sitemap incompleto haría creer que los productos ya no existen.
    return new Response('Sitemap no disponible', { status: 503, headers: { 'Retry-After': '300' } });
  }

  const rutas = [
    ...Object.values(PAGINAS).map((pagina) => pagina.ruta),
    '/catalogo',
    ...datos.categorias.map(rutaCategoria),
    ...datos.productos.map((id) => `/producto/${id}`),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rutas.map((ruta) => `<url><loc>${escapar(SITIO + ruta)}</loc></url>`).join('\n')}
</urlset>
`;
  const respuesta = new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': `public, max-age=${CACHE_SEGUNDOS}` },
  });
  waitUntil(caches.default.put(clave, respuesta.clone()));
  return respuesta;
}
