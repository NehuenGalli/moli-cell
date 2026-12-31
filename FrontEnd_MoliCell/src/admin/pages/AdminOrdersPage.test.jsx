import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AdminOrdersPage from './AdminOrdersPage';
import { createAdminPedido, fetchAdminPedidos, fetchAdminProductos, updateAdminPedidoEstado } from '../services/adminApi';

vi.mock('../services/adminApi', () => ({
  createAdminPedido: vi.fn(), fetchAdminPedidos: vi.fn(), fetchAdminProductos: vi.fn(), updateAdminPedidoEstado: vi.fn(),
}));

const product = { id: 1, name: 'Equipo', precio: 1000, precio_costo: 400, stock: 5, activo: true };
const order = {
  id: 1, codigo_pedido: 'PED-1001', cliente_nombre: 'Ana', cliente_telefono: '11223344',
  estado: 'Pendiente', tipo_entrega: 'Envío', direccion_entrega: 'Calle 123', metodo_pago: 'Efectivo',
  subtotal: 1000, descuento_porcentaje: 15, descuento_monto: 150, monto: 850, fecha: '2033-06-10', venta_id: null,
  productos: [{ producto_id: 1, name: 'Equipo', precio: 1000, precio_costo: 400, cantidad: 1 }],
};
const response = {
  pedidos: [order], resumen: { cantidad: 1, total: 850, pendientes: 1, preparados: 0, entregados: 0 },
  pagination: { totalItems: 1, totalPages: 1, currentPage: 1, limit: 20 },
};

describe('AdminOrdersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    // La página pide cada columna por separado.
    fetchAdminPedidos.mockImplementation(async ({ estado }) => (estado === 'Pendiente' ? response : { pedidos: [], resumen: {}, pagination: {} }));
    fetchAdminProductos.mockResolvedValue([product]);
    createAdminPedido.mockResolvedValue(order);
    updateAdminPedidoEstado.mockResolvedValue({ ...order, estado: 'Entregado', venta_id: 9 });
  });

  it('lista, filtra y muestra el detalle de pedidos', async () => {
    render(<MemoryRouter><AdminOrdersPage /></MemoryRouter>);
    expect(await within(await screen.findByRole('region', { name: 'Pendientes' })).findByText(/PED-1001/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Envíos' }));
    await waitFor(() => expect(fetchAdminPedidos).toHaveBeenLastCalledWith(expect.objectContaining({ tipo_entrega: 'Envío', estado: 'Entregado' })));
    fireEvent.click(screen.getByRole('button', { name: 'Ver PED-1001 de Ana' }));
    expect(screen.getByText('Envío a Calle 123')).toBeInTheDocument();
    expect(screen.queryByText(/La venta se registró/)).not.toBeInTheDocument();
  });

  it('registra un pedido en efectivo con productos', async () => {
    render(<MemoryRouter><AdminOrdersPage /></MemoryRouter>);
    await screen.findByText(/PED-1001/);
    fireEvent.click(screen.getByRole('button', { name: /Nuevo pedido/i }));
        fireEvent.change(screen.getByLabelText(/^Cliente/i), { target: { value: 'Carlos' } });
    fireEvent.change(screen.getByLabelText('Buscar producto'), { target: { value: 'equi' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Agregar Equipo' }));
    expect(fetchAdminProductos).toHaveBeenCalledWith(expect.objectContaining({ search: 'equi', status: 'activos' }));
    expect(screen.getByRole('group', { name: 'Cantidad de Equipo' })).toBeInTheDocument();
    expect(screen.getByText(/15% de descuento/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Guardar pedido/i }));
    await waitFor(() => expect(createAdminPedido).toHaveBeenCalledWith(expect.objectContaining({
      cliente_nombre: 'Carlos', metodo_pago: 'Efectivo', tipo_entrega: 'Retiro en local',
      productos: [{ producto_id: 1, cantidad: 1 }],
    })));
  });

  it('muestra lo que falta entregar aunque sea de otro mes', async () => {
    render(<MemoryRouter><AdminOrdersPage /></MemoryRouter>);
    await screen.findByText(/PED-1001/);
    const query = (estado) => fetchAdminPedidos.mock.calls.map(([params]) => params).find((params) => params.estado === estado);
    expect(query('Pendiente').periodo).toBe('personalizado');
    expect(query('Preparado').periodo).toBe('personalizado');
    expect(query('Entregado').periodo).toBe('mes');
  });

  it('confirma la entrega y genera la venta mediante el backend', async () => {
    fetchAdminPedidos.mockImplementation(async ({ estado }) => (estado === 'Preparado' ? { ...response, pedidos: [{ ...order, estado }] } : { pedidos: [], resumen: {}, pagination: {} }));
    render(<MemoryRouter><AdminOrdersPage /></MemoryRouter>);
    await screen.findByText(/PED-1001/);
    fireEvent.click(screen.getByRole('button', { name: 'Entregar' }));
    await waitFor(() => expect(updateAdminPedidoEstado).toHaveBeenCalledWith(1, 'Entregado'));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/venta.*stock.*ganancias/i));
  });
});
