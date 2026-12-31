// Datos para buscadores y para la vista previa al compartir un enlace.
// Lo usan la tienda (en el navegador) y functions/ (en Cloudflare, antes de enviar la página).
import { calcularPrecio, formatearPrecio } from './precios.js';

export const SITIO = 'https://molicell.com.ar';
const NOMBRE = 'Moli-Cell';
const IMAGEN = `${SITIO}/compartir.jpg`;

export const PAGINAS = {
  inicio: {
    titulo: `${NOMBRE} | Celulares, accesorios y servicio técnico en Quilmes`,
    descripcion: 'Accesorios para celular y PC, fundas, templados, auriculares, parlantes y cargadores. Servicio técnico de celulares. Local en Blas Parera 3, Quilmes.',
    ruta: '/',
  },
  servicioTecnico: {
    titulo: `Reparación de celulares en Quilmes | ${NOMBRE}`,
    descripcion: 'Servicio técnico de celulares en Quilmes. Pedí presupuesto por WhatsApp y consultá online el estado de tu reparación con el código de tu orden.',
    ruta: '/servicio-tecnico',
  },
  contacto: {
    titulo: `Contacto, dirección y horarios | ${NOMBRE} Quilmes`,
    descripcion: 'Estamos en Blas Parera 3, Quilmes. Lunes a viernes de 10 a 14 y de 15 a 19, sábados de 10 a 14. Escribinos por WhatsApp.',
    ruta: '/contacto',
  },
};

const recortar = (texto, max) => {
  const limpio = String(texto || '').replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  return `${limpio.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};

export const rutaCategoria = (nombre) => `/catalogo?categoria=${encodeURIComponent(nombre)}`;

/**
 * El catálogo y cada categoría son páginas para buscadores. Las búsquedas y las
 * combinaciones de filtros no se indexan: repiten los mismos productos.
 */
export function seoCatalogo({ categorias = [], pagina = 1, otrosFiltros = false }) {
  const categoria = categorias.length === 1 ? categorias[0] : null;
  const base = categoria ? rutaCategoria(categoria) : '/catalogo';
  const sufijo = pagina > 1 ? ` - Página ${pagina}` : '';
  return {
    titulo: `${categoria ? `${categoria} en Quilmes` : 'Catálogo de productos'}${sufijo} | ${NOMBRE}`,
    descripcion: categoria
      ? `${categoria} con precio y stock actualizados. Pedí por WhatsApp o retirá en el local de ${NOMBRE}, Quilmes.`
      : `Mirá precios y stock de accesorios, fundas, auriculares, parlantes, cargadores y más. Pedí por WhatsApp a ${NOMBRE}, Quilmes.`,
    ruta: pagina > 1 ? `${base}${base.includes('?') ? '&' : '?'}page=${pagina}` : base,
    noIndexar: otrosFiltros || categorias.length > 1,
  };
}

export function seoProducto(producto) {
  const { precio } = calcularPrecio(producto);
  const imagenes = [...new Set([producto.img_url, ...(producto.imagenes || [])].filter(Boolean))];
  const ruta = `/producto/${producto.id}`;
  const descripcion = recortar(producto.descripcion, 155)
    || recortar(`${producto.name} a ${formatearPrecio(precio)} en ${NOMBRE}, Quilmes. Pedilo por WhatsApp o retiralo en el local.`, 155);
  return {
    titulo: `${recortar(producto.name, 60)} | ${NOMBRE}`,
    descripcion,
    ruta,
    imagen: imagenes[0],
    datos: {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: producto.name,
      description: descripcion,
      ...(imagenes.length ? { image: imagenes } : {}),
      ...(producto.marca ? { brand: { '@type': 'Brand', name: producto.marca } } : {}),
      ...(producto.categoria ? { category: producto.categoria } : {}),
      offers: {
        '@type': 'Offer',
        url: `${SITIO}${ruta}`,
        priceCurrency: 'ARS',
        price: Number(precio),
        availability: `https://schema.org/${Number(producto.stock) > 0 ? 'InStock' : 'OutOfStock'}`,
        seller: { '@type': 'Organization', name: NOMBRE },
      },
    },
  };
}

/** Etiquetas <meta> y <link> que cambian en cada página. */
export function etiquetas({ titulo, descripcion, ruta, imagen }) {
  const url = `${SITIO}${ruta}`;
  return [
    ['meta', 'name', 'description', descripcion],
    ['meta', 'property', 'og:title', titulo],
    ['meta', 'property', 'og:description', descripcion],
    ['meta', 'property', 'og:image', imagen || IMAGEN],
    ['meta', 'property', 'og:url', url],
    ['link', 'rel', 'canonical', url],
  ];
}

/** JSON apto para <script>: un "<" en el nombre de un producto no puede cerrar la etiqueta. */
export const jsonSeguro = (datos) => JSON.stringify(datos).replace(/</g, '\\u003c');
