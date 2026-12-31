import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AdminCategoriesBrandsPage from './AdminCategoriesBrandsPage';
import AdminProductsPage from './AdminProductsPage';
import AdminRepairsPage from './AdminRepairsPage';
import AdminSalesPage from './AdminSalesPage';
import NewSalePage from './NewSalePage';
import {
  createAdminCategoria,
  updateAdminCategoria,
  createAdminMarca,
  createAdminProducto,
  createAdminReparacion,
  createAdminVenta,
  deleteAdminCategoria,
  deleteAdminMarca,
  deleteAdminProducto,
  deleteAdminReparacion,
  deleteAdminVenta,
  fetchAdminCategorias,
  fetchAdminMarcas,
  fetchAdminProductos,
  fetchAdminReparaciones,
  fetchAdminVentas,
  updateAdminProducto,
  uploadAdminProductoImagen,
  updateAdminReparacion,
} from '../services/adminApi';
import { productoService } from '../../services/productoService';

vi.mock('../services/adminApi', () => ({
  fetchAdminCategorias: vi.fn(),
  createAdminCategoria: vi.fn(),
  updateAdminCategoria: vi.fn(),
  updateAdminMarca: vi.fn(),
  deleteAdminCategoria: vi.fn(),
  fetchAdminMarcas: vi.fn(),
  createAdminMarca: vi.fn(),
  deleteAdminMarca: vi.fn(),
  fetchAdminProductos: vi.fn(),
  createAdminProducto: vi.fn(),
  updateAdminProducto: vi.fn(),
  deleteAdminProducto: vi.fn(),
  reactivarAdminProducto: vi.fn(),
  uploadAdminProductoImagen: vi.fn(),
  fetchAdminReparaciones: vi.fn(),
  createAdminReparacion: vi.fn(),
  updateAdminReparacion: vi.fn(),
  deleteAdminReparacion: vi.fn(),
  fetchAdminVentas: vi.fn(),
  createAdminVenta: vi.fn(),
  deleteAdminVenta: vi.fn(),
}));

vi.mock('../../services/productoService', () => ({
  productoService: { obtenerProductos: vi.fn() },
}));

vi.mock('../utils/printThermalTicket', () => ({ printThermalTicket: vi.fn() }));

const categoria = { id: 1, name: 'Celulares' };
const marca = { id: 1, name: 'Samsung' };
const producto = {
  id: 1,
  name: 'Galaxy A55',
  precio: 500000,
  precio_costo: 350000,
  stock: 4,
  activo: true,
  marca_id: 1,
  marca: 'Samsung',
  categorias: [categoria],
  descripcion: 'Equipo nuevo',
};
const reparacion = {
  id: 1,
  codigo_seguimiento: 'MC-1042',
  cliente_nombre: 'Ana Pérez',
  cliente_telefono: '1123456789',
  dispositivo: 'Moto G',
  falla_descripcion: 'Pantalla',
  presupuesto_estimado: 35000,
  estado: 'En Proceso',
  creado_en: '2026-01-01T00:00:00.000Z',
};
const venta = {
  id: 1,
  codigo_venta: 'VEN-1001',
  monto: 425000,
  subtotal: 500000,
  descuento_porcentaje: 15,
  descuento_monto: 75000,
  costo_total: 350000,
  metodo_pago: 'Efectivo',
  creado_en: '2026-01-02T00:00:00.000Z',
  productos: [{ ...producto, producto_id: 1, cantidad: 1 }],
};

describe('flujos administrativos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fetchAdminCategorias.mockResolvedValue([categoria]);
    fetchAdminMarcas.mockResolvedValue([marca]);
    fetchAdminProductos.mockResolvedValue([producto]);
    fetchAdminReparaciones.mockResolvedValue({ servicios: [reparacion] });
    fetchAdminVentas.mockResolvedValue({
      data: [venta],
      pagination: { totalItems: 1, totalPages: 1, currentPage: 1, limit: 15 },
      resumen_mes_actual: { total_recaudado: 850, total_ventas: 1, productos_vendidos: 2 },
    });
    productoService.obtenerProductos.mockResolvedValue([producto]);
    createAdminCategoria.mockResolvedValue({ id: 2, name: 'Accesorios' });
    createAdminMarca.mockResolvedValue({ id: 2, name: 'Motorola' });
    createAdminProducto.mockResolvedValue({ id: 2 });
    updateAdminProducto.mockResolvedValue({ id: 1 });
    deleteAdminProducto.mockResolvedValue(true);
    createAdminReparacion.mockResolvedValue({ id: 2 });
    updateAdminReparacion.mockResolvedValue({ id: 1 });
    deleteAdminReparacion.mockResolvedValue(true);
    createAdminVenta.mockResolvedValue({ ...venta, id: 2, codigo_venta: 'VEN-1002' });
    deleteAdminVenta.mockResolvedValue({ id: 1 });
    deleteAdminCategoria.mockResolvedValue(true);
    deleteAdminMarca.mockResolvedValue(true);
  });

  it('renombra una categoría y no permite repetir un nombre', async () => {
    fetchAdminCategorias.mockResolvedValue([categoria, { id: 2, name: 'Fundas' }]);
    updateAdminCategoria.mockResolvedValue({ id: 1, name: 'Teléfonos' });
    render(<MemoryRouter><AdminCategoriesBrandsPage /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('button', { name: 'Renombrar Celulares' }));
    const input = screen.getByLabelText('Nuevo nombre de Celulares');
    fireEvent.change(input, { target: { value: 'fundas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nombre' }));
    expect(await screen.findByText('Esa categoría ya existe.')).toBeInTheDocument();
    expect(updateAdminCategoria).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: ' Teléfonos ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nombre' }));
    await waitFor(() => expect(updateAdminCategoria).toHaveBeenCalledWith(1, 'Teléfonos'));
    await waitFor(() => expect(screen.queryByLabelText('Nuevo nombre de Celulares')).not.toBeInTheDocument());
  });

  it('crea y elimina categorías y marcas, incluyendo validación vacía', async () => {
    render(<MemoryRouter><AdminCategoriesBrandsPage /></MemoryRouter>);
    await screen.findByText('Celulares');

    fireEvent.click(screen.getByRole('button', { name: 'Agregar categoría' }));
    expect(screen.getByText('Escribí el nombre de la categoría.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Buscar o crear una categoría'), { target: { value: 'Accesorios' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar categoría' }));
    await waitFor(() => expect(createAdminCategoria).toHaveBeenCalledWith('Accesorios'));

    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar Celulares' }));
    await waitFor(() => expect(deleteAdminCategoria).toHaveBeenCalledWith(1));

    fireEvent.change(screen.getByLabelText('Buscar o crear una marca'), { target: { value: 'Motorola' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar marca' }));
    await waitFor(() => expect(createAdminMarca).toHaveBeenCalledWith('Motorola'));

    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar Samsung' }));
    await waitFor(() => expect(deleteAdminMarca).toHaveBeenCalledWith(1));
  });

  describe('fotos del producto', () => {
    const CUTOUT = 'https://img.test/sin-fondo.webp';
    const ORIGINAL = 'https://img.test/original.webp';
    const foto = () => new File(['x'], 'foto.jpg', { type: 'image/jpeg' });

    const OPCION = 'Quitar el fondo de las fotos nuevas';
    const abrirYAgregarFoto = async ({ quitarFondo = true } = {}) => {
      URL.createObjectURL = vi.fn(() => 'blob:foto');
      render(<MemoryRouter><AdminProductsPage /></MemoryRouter>);
      await screen.findAllByText('Galaxy A55');
      fireEvent.click(screen.getByRole('button', { name: 'Editar Galaxy A55' }));
      await screen.findByRole('heading', { name: 'Editar producto' });
      if (quitarFondo) fireEvent.click(screen.getByLabelText(OPCION));
      return () => fireEvent.change(document.querySelector('input[type="file"][multiple]'), { target: { files: [foto()] } });
    };
    const guardar = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await waitFor(() => expect(updateAdminProducto).toHaveBeenCalled());
      return updateAdminProducto.mock.calls.at(-1)[1];
    };

    it('quita el fondo al agregar la foto y guarda la versión recortada', async () => {
      let terminar;
      uploadAdminProductoImagen.mockReturnValue(new Promise((resolve) => { terminar = resolve; }));
      const agregar = await abrirYAgregarFoto();
      agregar();
      expect(await screen.findByText('Quitando fondo…')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Procesando fotos…' })).toBeDisabled();
      await waitFor(() => expect(uploadAdminProductoImagen).toHaveBeenCalledWith(expect.any(File), true));
      terminar(CUTOUT);
      await waitFor(() => expect(screen.getByAltText('Foto 1')).toHaveAttribute('src', CUTOUT));
      const data = await guardar();
      expect(data.getAll('imagenes')).toEqual([JSON.stringify([CUTOUT])]);
      expect(data.get('img_url')).toBe(CUTOUT);
      expect(uploadAdminProductoImagen).toHaveBeenCalledTimes(1);
    });

    it('alterna entre original y recorte sin volver a procesar', async () => {
      uploadAdminProductoImagen.mockImplementation(async (file, quitar) => (quitar ? CUTOUT : ORIGINAL));
      const agregar = await abrirYAgregarFoto();
      agregar();
      fireEvent.click(await screen.findByRole('button', { name: /Volver a la original/ }));
      expect(screen.getByAltText('Foto 1')).toHaveAttribute('src', 'blob:foto');
      fireEvent.click(screen.getByRole('button', { name: /Quitar el fondo de la foto/ }));
      expect(screen.getByAltText('Foto 1')).toHaveAttribute('src', CUTOUT);
      expect(uploadAdminProductoImagen).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole('button', { name: /Volver a la original/ }));
      const data = await guardar();
      expect(data.get('img_url')).toBe(ORIGINAL);
    });

    it('si falla el recorte avisa y permite guardar con el fondo', async () => {
      uploadAdminProductoImagen.mockRejectedValueOnce(new Error('No se pudo quitar el fondo de la foto.')).mockResolvedValueOnce(ORIGINAL);
      const agregar = await abrirYAgregarFoto();
      agregar();
      expect(await screen.findByText(/guardar la foto con su fondo/)).toBeInTheDocument();
      const data = await guardar();
      expect(uploadAdminProductoImagen).toHaveBeenLastCalledWith(expect.any(File), false);
      expect(data.get('img_url')).toBe(ORIGINAL);
    });

    it('arranca apagada; al activarla procesa la foto y al apagarla vuelve la original', async () => {
      uploadAdminProductoImagen.mockResolvedValue(CUTOUT);
      const agregar = await abrirYAgregarFoto({ quitarFondo: false });
      agregar();
      expect(await screen.findByAltText('Foto 1')).toHaveAttribute('src', 'blob:foto');
      expect(uploadAdminProductoImagen).not.toHaveBeenCalled();
      fireEvent.click(screen.getByLabelText(OPCION));
      await waitFor(() => expect(screen.getByAltText('Foto 1')).toHaveAttribute('src', CUTOUT));
      expect(uploadAdminProductoImagen).toHaveBeenCalledWith(expect.any(File), true);
      fireEvent.click(screen.getByLabelText(OPCION));
      expect(screen.getByAltText('Foto 1')).toHaveAttribute('src', 'blob:foto');
    });
  });

  it('edita, filtra y da de baja un producto', async () => {
    render(<MemoryRouter><AdminProductsPage /></MemoryRouter>);
    await screen.findByText('Galaxy A55');

    fireEvent.click(screen.getByRole('button', { name: 'Con descuento' }));
    await waitFor(() => expect(fetchAdminProductos).toHaveBeenLastCalledWith(expect.objectContaining({ conDescuento: true })));
    fireEvent.click(screen.getByRole('button', { name: 'Todos' }));
    await waitFor(() => expect(fetchAdminProductos.mock.lastCall[0].conDescuento).toBeFalsy());

    fireEvent.click(screen.getByRole('button', { name: 'Editar Galaxy A55' }));
    await screen.findByRole('heading', { name: 'Editar producto' });
    fireEvent.change(screen.getByPlaceholderText(/iPhone 14/i), { target: { value: 'Galaxy A55 5G' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(updateAdminProducto).toHaveBeenCalledWith(1, expect.any(FormData)));

    await screen.findByText('Galaxy A55');
    fireEvent.click(screen.getByRole('button', { name: 'Más acciones de Galaxy A55' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Dar de baja' }));
    await waitFor(() => expect(deleteAdminProducto).toHaveBeenCalledWith(1));
  });

  it('valida, crea, edita y elimina órdenes de reparación', async () => {
    render(<MemoryRouter><AdminRepairsPage /></MemoryRouter>);
    await screen.findByText('Ana Pérez');

    fireEvent.click(screen.getByRole('button', { name: 'Nueva orden' }));
    fireEvent.click(screen.getByRole('button', { name: 'Crear orden' }));
    expect(screen.getAllByText('El campo es obligatorio')).toHaveLength(4);
    fireEvent.change(screen.getByLabelText(/^Cliente/), { target: { value: 'Carlos' } });
    fireEvent.change(screen.getByLabelText(/^Teléfono/), { target: { value: '1112345678' } });
    fireEvent.change(screen.getByLabelText(/^Equipo/), { target: { value: 'Moto G' } });
    fireEvent.change(screen.getByLabelText(/^Trabajo o falla/), { target: { value: 'Batería' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear orden' }));
    await waitFor(() => expect(createAdminReparacion).toHaveBeenCalledWith(expect.objectContaining({
      cliente_nombre: 'Carlos',
      dispositivo: 'Moto G',
    })));
    expect(createAdminReparacion.mock.calls[0][0]).not.toHaveProperty('codigo_seguimiento');

    await screen.findByText('Ana Pérez');
    fireEvent.click(screen.getByRole('button', { name: 'Editar la orden MC-1042' }));
    fireEvent.change(screen.getByLabelText(/^Cliente/), { target: { value: 'Ana Editada' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(updateAdminReparacion).toHaveBeenCalledWith(1, expect.objectContaining({ cliente_nombre: 'Ana Editada' })));
    expect(updateAdminReparacion.mock.calls[0][1]).not.toHaveProperty('codigo_seguimiento');

    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar orden' }));
    await waitFor(() => expect(deleteAdminReparacion).toHaveBeenCalledWith(1));
  });

  it('consulta ventas y aplica filtros', async () => {
    render(<MemoryRouter><AdminSalesPage /></MemoryRouter>);
    await screen.findByText(/VEN-1001/);
    expect(screen.getByText(/^Recaudado en/)).toBeInTheDocument();
    expect(screen.getByText('$ 850')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Libres' }));
    await waitFor(() => expect(fetchAdminVentas).toHaveBeenLastCalledWith(expect.objectContaining({ tipo: 'libre' })));

    fireEvent.click(screen.getByRole('button', { name: /Filtros/i }));
    fireEvent.change(screen.getByPlaceholderText('Mínimo'), { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Transferencia' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ver resultados' }));
    await waitFor(() => expect(fetchAdminVentas).toHaveBeenCalledWith(expect.objectContaining({
      min_monto: 1000,
      metodo_pago: 'Transferencia',
    })));
  });

  describe('nueva venta', () => {
    const abrir = (ruta = '/admin/ventas/nueva') => render(<MemoryRouter initialEntries={[ruta]}><NewSalePage /></MemoryRouter>);
    beforeEach(() => sessionStorage.clear());

    it('registra una venta con productos y descuento en efectivo', async () => {
      abrir();
      fireEvent.click(await screen.findByRole('button', { name: 'Agregar Galaxy A55' }));
      // En el celular, primero se eligen los productos y después se cobra.
      fireEvent.click(screen.getByRole('button', { name: 'Cobrar' }));
      fireEvent.click(screen.getByRole('button', { name: 'Efectivo' }));
      expect(screen.getByText(/15% de descuento en efectivo/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Registrar venta' }));
      await waitFor(() => expect(createAdminVenta).toHaveBeenCalledWith({
        monto: 425000,
        metodo_pago: 'Efectivo',
        productos: [{ producto_id: 1, cantidad: 1 }],
      }));
    });

    it('registra una venta libre solo con el monto, sin descuento', async () => {
      createAdminVenta.mockResolvedValue({ id: 3, codigo_venta: 'VEN-1003', tipo: 'libre', monto: 18500, metodo_pago: 'Efectivo', creado_en: venta.creado_en, productos: [] });
      abrir('/admin/ventas/nueva?modo=libre');
      fireEvent.change(screen.getByLabelText('¿Cuánto cobraste?'), { target: { value: '18.500' } });
      fireEvent.click(screen.getByRole('button', { name: 'Efectivo' }));
      expect(screen.queryByText(/15% de descuento/)).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Registrar venta' }));
      await waitFor(() => expect(createAdminVenta).toHaveBeenCalledWith({ tipo: 'libre', monto: 18500, metodo_pago: 'Efectivo' }));
      expect(await screen.findByText('Venta registrada')).toBeInTheDocument();
    });
  });

  it('guarda las características del producto', async () => {
    render(<MemoryRouter><AdminProductsPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Galaxy A55' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Agregar característica' }));
    fireEvent.change(screen.getByLabelText('Característica'), { target: { value: 'Color' } });
    fireEvent.change(screen.getByLabelText('Valor de Color'), { target: { value: 'Negro' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(updateAdminProducto).toHaveBeenCalled());
    expect(JSON.parse(updateAdminProducto.mock.lastCall[1].get('especificaciones'))).toEqual({ Color: 'Negro' });
  });

  it('elimina una venta confirmada y vuelve a cargar el historial', async () => {
    render(<MemoryRouter><AdminSalesPage /></MemoryRouter>);
    await screen.findByText(/VEN-1001/);
    fireEvent.click(screen.getByRole('button', { name: 'Más acciones de la venta VEN-1001' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Eliminar venta' }));
    await waitFor(() => expect(deleteAdminVenta).toHaveBeenCalledWith(1));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/stock.*ganancias/i));
    await waitFor(() => expect(fetchAdminVentas).toHaveBeenCalledTimes(2));
  });

  it('renderiza la lista de ventas del celular y abre el detalle', async () => {
    // Simula un celular: la página muestra una lista en vez de la tabla.
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = (query) => ({ matches: query.includes('max-width'), media: query, addEventListener() {}, removeEventListener() {} });
    render(<MemoryRouter><AdminSalesPage /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: 'Ver la venta VEN-1001' }));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(await screen.findByText('Total cobrado')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Imprimir ticket' })).toBeInTheDocument();
    window.matchMedia = originalMatchMedia;
  });
});
