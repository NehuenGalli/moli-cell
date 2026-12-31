import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminDashboardPage from '../admin/pages/AdminDashboardPage';
import AdminLoginPage from '../admin/pages/AdminLoginPage';
import Footer from '../components/Footer/Footer';
import Navbar from '../components/navbar/Navbar';
import Offers from '../components/Offers/Offers';
import CatalogPage from '../pages/CatalogPage/CatalogPage';
import { fetchAdminResumen } from '../admin/services/adminApi';
import { productoService } from '../services';
import { useAdminAuth } from '../admin/context/useAdminAuth';

vi.mock('../services', () => ({ productoService: { obtenerCatalogo: vi.fn() } }));
vi.mock('../admin/services/adminApi', () => ({ fetchAdminResumen: vi.fn() }));
vi.mock('../admin/context/useAdminAuth', () => ({ useAdminAuth: vi.fn() }));

const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
};

const renderWithRouter = (ui, route = '/') => render(
  <MemoryRouter initialEntries={[route]}>
    {ui}
    <LocationProbe />
  </MemoryRouter>,
);

describe('interacciones de navegación y panel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    useAdminAuth.mockReturnValue({ login: vi.fn(), loading: false });
  });

  it('navega desde búsqueda, categorías y menú móvil, y abre el carrito', () => {
    const onOpenCart = vi.fn();
    renderWithRouter(<Navbar cartCount={2} categorias={[{ id: 1, name: 'Celulares & Más' }]} onOpenCart={onOpenCart} />);

    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    const search = screen.getByPlaceholderText('Buscar productos...');
    fireEvent.change(search, { target: { value: ' iphone pro ' } });
    fireEvent.submit(search.closest('form'));
    expect(screen.getByTestId('location')).toHaveTextContent('/catalogo?buscar=iphone%20pro');

    fireEvent.click(screen.getByRole('button', { name: /Categorías/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Celulares & Más' }));
    expect(screen.getByTestId('location')).toHaveTextContent('/catalogo?categoria=Celulares%20%26%20M%C3%A1s');

    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.click(screen.getAllByRole('button', { name: /CATEGORÍAS/i }).at(-1));
    fireEvent.click(screen.getAllByRole('button', { name: 'Celulares & Más' }).at(-1));
    expect(document.body.style.overflow).toBe('unset');

    fireEvent.click(screen.getAllByRole('button', { name: /Carrito/i })[0]);
    expect(onOpenCart).toHaveBeenCalledTimes(1);
  });

  it('ejecuta accesos seguros y desplazamiento interno desde el pie', () => {
    const section = document.createElement('div');
    section.id = 'ofertas';
    section.getBoundingClientRect = () => ({ top: 200 });
    document.body.appendChild(section);
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);

    renderWithRouter(<Footer categorias={[{ id: 1, name: 'Impresiones 3D' }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'WhatsApp' }));
    expect(open).toHaveBeenCalledWith(expect.stringContaining('Hola%20Moli-Cell'), '_blank', 'noopener,noreferrer');
    expect(screen.getByRole('link', { name: 'Impresiones 3D' })).toHaveAttribute('href', '/catalogo?categoria=Impresiones%203D');
    fireEvent.click(screen.getByRole('link', { name: 'Ofertas y Descuentos' }));
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 115, behavior: 'smooth' });
    section.remove();
  });

  it('renderiza métricas y recupera el dashboard después de un error', async () => {
    fetchAdminResumen
      .mockRejectedValueOnce(new Error('Servicio temporalmente no disponible'))
      .mockResolvedValueOnce({
        productos_activos: 8,
        productos_stock_bajo: 1,
        alertas_stock: [{ id: 1, name: 'Cable USB', stock: 0, categorias: [{ name: 'Accesorios' }] }],
        reparaciones_activas: 2,
        reparaciones_recientes: [{ id: 1, codigo_seguimiento: 'MC-55', cliente_nombre: 'Ana', dispositivo: 'Moto G', estado: 'Listo' }],
        ventas_totales: 12,
      });
    renderWithRouter(<AdminDashboardPage />, '/admin');
    expect(await screen.findByText('Servicio temporalmente no disponible')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Reintentar/i }));
    await screen.findByText('MC-55');
    expect(screen.getByText('Sin stock')).toBeInTheDocument();
    expect(fetchAdminResumen).toHaveBeenCalledTimes(2);
  });

  it('valida el login, alterna la contraseña e informa credenciales rechazadas', async () => {
    const login = vi.fn().mockResolvedValue({ success: false, error: 'Credenciales inválidas' });
    useAdminAuth.mockReturnValue({ login, loading: false });
    renderWithRouter(<AdminLoginPage />, '/admin/login');

    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(screen.getAllByText('El campo es obligatorio')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'admin@test.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Credenciales inválidas');
    expect(login).toHaveBeenCalledWith('admin@test.com', 'password123');
  });

  it('redirige al panel después de un login válido', async () => {
    const login = vi.fn().mockResolvedValue({ success: true });
    useAdminAuth.mockReturnValue({ login, loading: false });
    render(
      <MemoryRouter initialEntries={['/admin/login']}>
        <Routes>
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<h1>Panel autenticado</h1>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'admin@test.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Panel autenticado' })).toBeInTheDocument());
  });

  it('muestra sólo ofertas y controla el desplazamiento del carrusel', () => {
    const products = Array.from({ length: 4 }, (_, index) => ({
      id: index + 1,
      name: `Oferta ${index + 1}`,
      precio: 1000,
      descuento: true,
      descuento_precio: 800,
    }));
    const { container, rerender } = renderWithRouter(<Offers productos={products} />);
    const track = container.querySelector('.product-carousel-track');
    Object.defineProperties(track, {
      clientWidth: { configurable: true, value: 400 },
      scrollWidth: { configurable: true, value: 1200 },
      scrollLeft: { configurable: true, value: 0, writable: true },
    });
    track.scrollBy = vi.fn();
    fireEvent(window, new Event('resize'));
    fireEvent.click(screen.getByRole('button', { name: 'Ver siguientes ofertas' }));
    expect(track.scrollBy).toHaveBeenCalledWith({ left: 300, behavior: 'smooth' });

    rerender(
      <MemoryRouter>
        <Offers productos={[]} />
      </MemoryRouter>,
    );
    expect(container.querySelector('#ofertas')).not.toBeInTheDocument();
  });

  it('envía filtros y orden al servidor, y vuelve a la primera página al cambiarlos', async () => {
    const item = { id: 1, name: 'Alpha Phone', precio: 10000, descuento: true, descuento_precio: 8000, marca: 'Samsung', categorias: [{ name: 'Celulares' }] };
    productoService.obtenerCatalogo.mockImplementation(async (params) => ({
      productos: params.q === 'inexistente' ? [] : [item],
      pagination: { totalItems: params.q === 'inexistente' ? 0 : 1, totalPages: 1 },
      facetas: { categorias: [{ name: 'Celulares', count: 1 }], marcas: [{ name: 'Samsung', count: 1 }] }
    }));
    renderWithRouter(<CatalogPage />, '/catalogo?buscar=Alpha&ofertas=true&page=3');
    await screen.findByText('Alpha Phone');
    expect(productoService.obtenerCatalogo).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'Alpha', conDescuento: true, page: 3, limit: 20 }));

    // Al entrar, Precio y Descuentos están desplegados; Categorías y Marcas, cerrados.
    expect(screen.getByRole('slider')).toBeInTheDocument();
    expect(screen.getByLabelText('Solo productos en oferta')).toBeChecked();
    expect(screen.queryByLabelText('Celulares (1)')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Samsung (1)')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Categorías/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Marcas/ }));

    fireEvent.click(screen.getByLabelText('Celulares (1)'));
    await waitFor(() => expect(productoService.obtenerCatalogo).toHaveBeenLastCalledWith(expect.objectContaining({ categorias: ['Celulares'], page: 1 })));
    fireEvent.click(screen.getByLabelText('Samsung (1)'));
    fireEvent.click(screen.getByRole('combobox', { name: 'Ordenar por' }));
    fireEvent.click(screen.getByRole('option', { name: 'Precio: mayor a menor' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider'), { target: { value: '15000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtro' }));
    await waitFor(() => expect(productoService.obtenerCatalogo).toHaveBeenLastCalledWith(expect.objectContaining({ marcas: ['Samsung'], precioMax: 15000, orden: 'price-desc', page: 1 })));

    fireEvent.click(screen.getByRole('button', { name: /Limpiar filtros/i }));
    await waitFor(() => expect(productoService.obtenerCatalogo).toHaveBeenLastCalledWith(expect.objectContaining({ categorias: [], marcas: [], conDescuento: false, q: '', page: 1 })));
    fireEvent.change(screen.getByPlaceholderText(/Buscar por nombre/i), { target: { value: 'inexistente' } });
    await screen.findByRole('heading', { name: 'No encontramos productos' });
    fireEvent.click(screen.getAllByRole('button', { name: /Limpiar filtros/i }).at(-1));
    await screen.findByText('Alpha Phone');
    fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    expect(screen.getByRole('heading', { name: 'Filtros' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ver \(1\) resultados/i }));
    expect(screen.queryByRole('heading', { name: 'Filtros' })).not.toBeInTheDocument();
  });
});
