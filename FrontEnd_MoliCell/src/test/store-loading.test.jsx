import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import CatalogPage from '../pages/CatalogPage/CatalogPage';
import LazyImage from '../components/LazyImage/LazyImage';
import { categoriaService, productoService } from '../services';

vi.mock('../services', () => ({
  categoriaService: { obtenerCategorias: vi.fn().mockResolvedValue([]) },
  productoService: { obtenerProductos: vi.fn(), obtenerCatalogo: vi.fn(), obtenerProductoPorId: vi.fn() }
}));
vi.mock('../admin/context/AdminAuthContext', () => ({ AdminAuthProvider: ({ children }) => children }));

const items = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `Producto ${i + 1}`, precio: 100, img_url: `https://cdn.example/${i + 1}.webp` }));
const pageResult = (page) => ({
  productos: items.slice((page - 1) * 20, page * 20),
  pagination: { totalItems: 25, totalPages: 2, currentPage: page, limit: 20 },
  facetas: { categorias: [], marcas: [] }
});

describe('descargas de la tienda', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
    globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  });
  afterEach(() => vi.unstubAllGlobals());

  it('la portada pide dos selecciones de 10 y enlaza a los catálogos filtrados', async () => {
    productoService.obtenerProductos.mockImplementation(async (params) => items.slice(0, 15).map((p) => ({ ...p, descuento: Boolean(params.conDescuento), destacado: Boolean(params.destacado) })));
    const { container } = render(<MemoryRouter><App /></MemoryRouter>);
    await waitFor(() => expect(container.querySelectorAll('#ofertas .store-product-card')).toHaveLength(10));
    expect(container.querySelectorAll('#destacados .store-product-card')).toHaveLength(10);
    expect(container.querySelectorAll('#catalogo .store-product-card')).toHaveLength(0);
    expect(productoService.obtenerProductos).toHaveBeenCalledTimes(2);
    expect(productoService.obtenerProductos).toHaveBeenCalledWith({ conDescuento: true, limit: 10 });
    expect(productoService.obtenerProductos).toHaveBeenCalledWith({ destacado: true, limit: 10 });
    expect(screen.getByRole('link', { name: 'Ver todas las ofertas' })).toHaveAttribute('href', '/catalogo?ofertas=true');
    expect(screen.getByRole('link', { name: /Ver todos los destacados/ })).toHaveAttribute('href', '/catalogo?destacados=true');
  });

  it('sin ofertas ni destacados la portada no muestra esas secciones, y con uno solo aparecen', async () => {
    categoriaService.obtenerCategorias.mockResolvedValue([]);
    productoService.obtenerProductos.mockResolvedValue([]);
    const vacia = render(<MemoryRouter><App /></MemoryRouter>);
    await waitFor(() => expect(productoService.obtenerProductos).toHaveBeenCalledTimes(2));
    await screen.findByRole('heading', { name: '¿No encontrás tu modelo?' });
    expect(vacia.container.querySelector('#ofertas')).not.toBeInTheDocument();
    expect(vacia.container.querySelector('#destacados')).not.toBeInTheDocument();
    vacia.unmount();

    productoService.obtenerProductos.mockImplementation(async (params) => (params.categoriaIds ? [] : [{ ...items[0], descuento: Boolean(params.conDescuento), destacado: Boolean(params.destacado) }]));
    const { container } = render(<MemoryRouter><App /></MemoryRouter>);
    await waitFor(() => expect(container.querySelectorAll('#ofertas .store-product-card')).toHaveLength(1));
    expect(container.querySelectorAll('#destacados .store-product-card')).toHaveLength(1);
  });

  it('las categorías y las fundas de la portada enlazan a las categorías cargadas en el panel', async () => {
    categoriaService.obtenerCategorias.mockResolvedValueOnce([{ id: 1, name: 'Fundas Samsung' }, { id: 2, name: 'Hidrogel' }, { id: 3, name: 'Parlantes' }]);
    productoService.obtenerProductos.mockImplementation(async ({ categoriaIds }) => (categoriaIds === '1,2' ? items.slice(0, 2) : []));
    const { container } = render(<MemoryRouter><App /></MemoryRouter>);
    await waitFor(() => expect(container.querySelectorAll('#fundas .store-product-card')).toHaveLength(2));
    expect([...container.querySelectorAll('.category-tile')].map((tile) => [tile.textContent, tile.getAttribute('href')])).toEqual([
      ['Fundas y templados', '/catalogo?categoria=Fundas+Samsung&categoria=Hidrogel'],
      ['Parlantes', '/catalogo?categoria=Parlantes'],
    ]);
  });

  it('la tarjeta suma el producto al carrito con el precio de oferta', async () => {
    categoriaService.obtenerCategorias.mockResolvedValue([]);
    productoService.obtenerProductos.mockImplementation(async ({ conDescuento }) => (conDescuento ? [{ ...items[0], stock: 3, descuento: true, descuento_precio: 80 }] : []));
    render(<MemoryRouter><App /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Agregar Producto 1 al carrito' }));
    expect(screen.getByRole('button', { name: 'Producto 1 agregado al carrito' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(Object.keys(localStorage).find((key) => /carrito/i.test(key))))).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: 1, precio: 80, cantidad: 1 })])
    );
    localStorage.clear();
  });

  it('la portada muestra los repuestos de sus categorías y enlaza al catálogo filtrado', async () => {
    categoriaService.obtenerCategorias.mockResolvedValueOnce([{ id: 3, name: 'Celulares' }, { id: 4, name: 'Repuestos' }, { id: 7, name: 'Módulos' }]);
    productoService.obtenerProductos.mockImplementation(async ({ categoriaIds }) => (categoriaIds ? items.slice(0, 3) : []));
    const { container } = render(<MemoryRouter><App /></MemoryRouter>);
    await waitFor(() => expect(container.querySelectorAll('#repuestos .store-product-card')).toHaveLength(3));
    expect(productoService.obtenerProductos).toHaveBeenCalledWith({ categoriaIds: '4,7', limit: 10 });
    expect(screen.getByRole('link', { name: /Ver todos los repuestos/ })).toHaveAttribute('href', '/catalogo?categoria=Repuestos&categoria=M%C3%B3dulos');
  });

  it('la portada muestra productos nuevos del catálogo, las marcas con stock y el total', async () => {
    productoService.obtenerProductos.mockImplementation(async ({ destacado }) => (destacado ? items.slice(0, 2).map((p) => ({ ...p, destacado: true })) : []));
    productoService.obtenerCatalogo.mockResolvedValue({
      ...pageResult(1),
      facetas: { categorias: [], marcas: [{ name: 'Otras', count: 9 }, { name: 'JBL', count: 1 }, { name: 'Samsung', count: 5 }] }
    });
    const { container } = render(<MemoryRouter><App /></MemoryRouter>);
    expect(await screen.findByRole('link', { name: 'Ver los 25 productos' })).toHaveAttribute('href', '/catalogo');
    await waitFor(() => expect(container.querySelectorAll('#catalogo .store-product-card')).toHaveLength(10));
    expect(container.querySelector('#catalogo .card-product-title')).toHaveTextContent('Producto 3');
    expect([...container.querySelectorAll('#marcas a')].map((link) => link.textContent)).toEqual(['Samsung', 'JBL']);
    expect(container.querySelector('#categorias a[href="/catalogo"]')).toBeInTheDocument();
  });

  it('si fallan los repuestos, la portada sigue en pie y ofrece consultar por WhatsApp', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    categoriaService.obtenerCategorias.mockResolvedValueOnce([{ id: 4, name: 'Repuestos' }]);
    productoService.obtenerProductos.mockImplementation(async ({ categoriaIds, destacado }) => {
      if (categoriaIds) throw new Error('sin conexión');
      return destacado ? [{ ...items[0], destacado: true }] : [];
    });
    const { container } = render(<MemoryRouter><App /></MemoryRouter>);
    expect(await screen.findByRole('link', { name: 'Consultar por WhatsApp' })).toHaveAttribute('href', expect.stringContaining('wa.me'));
    expect(container.querySelectorAll('#destacados .store-product-card')).toHaveLength(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('el catálogo directo carga 20 y pide la segunda página al avanzar', async () => {
    productoService.obtenerCatalogo.mockImplementation(async ({ page }) => pageResult(page));
    const { container } = render(<MemoryRouter initialEntries={['/catalogo']}><App /></MemoryRouter>);
    await screen.findByText('Producto 20');
    expect(container.querySelectorAll('.store-product-card')).toHaveLength(20);
    expect(productoService.obtenerProductos).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    await screen.findByText('Producto 25');
    expect(container.querySelectorAll('.store-product-card')).toHaveLength(5);
    expect(screen.queryByText('Producto 1')).not.toBeInTheDocument();
    expect(productoService.obtenerCatalogo).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, limit: 20 }));
    expect(screen.getByRole('button', { name: 'Página siguiente' })).toBeDisabled();
    expect(screen.getByText(/Mostrando/)).toHaveTextContent('21–25 de 25');
  });

  it('abre el catálogo de destacados con el filtro del servidor', async () => {
    productoService.obtenerCatalogo.mockResolvedValue(pageResult(1));
    render(<MemoryRouter initialEntries={['/catalogo?destacados=true']}><CatalogPage /></MemoryRouter>);
    await screen.findByText('Producto 20');
    expect(productoService.obtenerCatalogo).toHaveBeenCalledWith(expect.objectContaining({ destacado: true, limit: 20 }));
  });

  it('no asigna fuentes fuera de pantalla y carga sólo la imagen que se acerca al viewport', () => {
    const observers = [];
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback) { this.callback = callback; this.disconnect = vi.fn(); observers.push(this); }
      observe() {}
    });
    const { unmount } = render(<><LazyImage src="https://cdn.example/one.webp" alt="Una" /><LazyImage src="https://cdn.example/two.webp" alt="Otra" /></>);
    expect(screen.getByAltText('Una')).not.toHaveAttribute('src');
    expect(screen.getByAltText('Otra')).not.toHaveAttribute('src');
    act(() => observers[0].callback([{ isIntersecting: false }]));
    expect(screen.getByAltText('Una')).not.toHaveAttribute('src');
    act(() => observers[0].callback([{ isIntersecting: true }]));
    expect(screen.getByAltText('Una')).toHaveAttribute('src', 'https://cdn.example/one.webp');
    expect(screen.getByAltText('Otra')).not.toHaveAttribute('src');
    unmount();
    expect(observers[1].disconnect).toHaveBeenCalled();
  });
});
