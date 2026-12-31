import { describe, expect, it } from 'vitest';
import { etiquetas, jsonSeguro, seoCatalogo, seoProducto } from './seo';

const producto = { id: 7, name: 'Cable USB', descripcion: '', precio: 10000, descuento: true, descuento_precio: 8000, stock: 2, img_url: 'https://cdn.test/a.jpg', imagenes: ['https://cdn.test/a.jpg', 'https://cdn.test/b.jpg'], marca: null, categoria: 'Cables' };

describe('datos para buscadores', () => {
  it('arma los datos del producto con el precio vigente', () => {
    const { titulo, descripcion, datos } = seoProducto(producto);
    expect(titulo).toBe('Cable USB | Moli-Cell');
    expect(descripcion).toMatch(/8\.000/);
    expect(datos).toMatchObject({ image: ['https://cdn.test/a.jpg', 'https://cdn.test/b.jpg'], offers: { price: 8000, priceCurrency: 'ARS', availability: 'https://schema.org/InStock', url: 'https://molicell.com.ar/producto/7' } });
    expect(datos).not.toHaveProperty('brand');
    expect(seoProducto({ ...producto, stock: 0 }).datos.offers.availability).toBe('https://schema.org/OutOfStock');
  });

  it('usa la imagen general si el producto no tiene foto', () => {
    const seo = seoProducto({ ...producto, img_url: null, imagenes: [] });
    expect(seo.datos).not.toHaveProperty('image');
    expect(etiquetas(seo)).toContainEqual(['meta', 'property', 'og:image', 'https://molicell.com.ar/compartir.jpg']);
  });

  it('indexa el catálogo y cada categoría, pero no las búsquedas ni los filtros combinados', () => {
    expect(seoCatalogo({ categorias: ['Cables y cargadores'] })).toMatchObject({ ruta: '/catalogo?categoria=Cables%20y%20cargadores', noIndexar: false });
    expect(seoCatalogo({ pagina: 3 })).toMatchObject({ ruta: '/catalogo?page=3', noIndexar: false });
    expect(seoCatalogo({ categorias: ['A', 'B'] }).noIndexar).toBe(true);
    expect(seoCatalogo({ otrosFiltros: true }).noIndexar).toBe(true);
  });

  it('un nombre con HTML no puede cerrar la etiqueta script', () => {
    expect(jsonSeguro({ name: '</script><script>' })).not.toContain('<');
  });
});
