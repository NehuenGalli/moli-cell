import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AdminProfitsPage from './AdminProfitsPage';
import { fetchAdminGanancias } from '../services/adminApi';
import { formatDate, todayISO } from '../utils/format';

vi.mock('../services/adminApi', () => ({ fetchAdminGanancias: vi.fn() }));

const renderWithRouter = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

const report = {
  resumen: {
    desde: '2032-04-01', hasta: '2032-04-30', ingresos_ventas: 850, ingresos_ventas_libres: 330,
    ingresos_servicios: 2000, cobros_deudas: 100, ingresos_totales: 2950,
    costo_productos: 400, gastos: 100, deudas_generadas: 300,
    egresos_totales: 800, ganancia_neta: 2150,
  },
  detalle: {
    ventas: [
      { id: 1, fecha: '2032-04-15', codigo_venta: 'V-1', metodo_pago: 'Efectivo', subtotal: 1000, descuento_monto: 150, monto: 850, costo_productos: 400 },
      { id: 2, fecha: '2032-04-16', codigo_venta: 'V-2', metodo_pago: 'Efectivo', subtotal: 500, descuento_monto: 75, monto: 425, costo_productos: 200 },
      { id: 3, fecha: '2032-04-17', codigo_venta: 'V-3', metodo_pago: 'Tarjeta', subtotal: 600, descuento_monto: 0, monto: 600, costo_productos: 300 },
      { id: 4, fecha: '2032-04-18', codigo_venta: 'V-4', metodo_pago: 'Efectivo', subtotal: 700, descuento_monto: 105, monto: 595, costo_productos: 350 },
      { id: 5, fecha: '2032-04-19', codigo_venta: 'V-5', metodo_pago: 'Efectivo', subtotal: 800, descuento_monto: 120, monto: 680, costo_productos: 400 },
      { id: 6, fecha: '2032-04-20', codigo_venta: 'V-6', metodo_pago: 'Transferencia', subtotal: 900, descuento_monto: 0, monto: 900, costo_productos: 450 },
      { id: 7, fecha: '2032-04-21', codigo_venta: 'V-7', metodo_pago: 'Efectivo', subtotal: 100, descuento_monto: 0, monto: 100, costo_productos: 50 },
      { id: 8, fecha: '2032-04-22', codigo_venta: 'V-8', metodo_pago: 'Efectivo', subtotal: 100, descuento_monto: 0, monto: 100, costo_productos: 50 },
      { id: 9, fecha: '2032-04-23', codigo_venta: 'V-9', metodo_pago: 'Efectivo', es_libre: true, subtotal: 330, descuento_monto: 0, monto: 330, costo_productos: 0 },
    ],
    servicios: [{ id: 2, fecha_reconocimiento: '2032-04-15T10:00:00Z', codigo_seguimiento: 'MC-TEST01', cliente_nombre: 'Ana', dispositivo: 'iPhone', estado: 'Listo', presupuesto_estimado: 2000 }],
    gastos: [{ id: 3, fecha: '2032-04-15', descripcion: 'Insumo', categoria: 'Proveedor', proveedor: 'ACME', monto: 100 }],
    deudas: [{ id: 4, fecha: '2032-04-15', persona_nombre: 'Juan', concepto: 'Saldo', origen: 'Venta', monto_total: 300, monto_pagado: 100 }],
    cobros: [{ id: 5, fecha: '2032-04-15', persona_nombre: 'Juan', concepto: 'Saldo', notas: 'Cuota', monto: 100 }],
  },
};

describe('AdminProfitsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchAdminGanancias.mockResolvedValue(report);
  });

  it('muestra el resultado y permite navegar por pestañas con paginación local', async () => {
    renderWithRouter(<AdminProfitsPage />);
    // Venta inicial visible
    expect(await screen.findByText(/^V-1,/)).toBeInTheDocument();
    expect(screen.getByText(/^V-8,/)).toBeInTheDocument();
    // V-9 está en la página 2
    expect(screen.queryByText(/^V-9/)).not.toBeInTheDocument();
    expect(screen.getByText('1 de 2')).toBeInTheDocument();

    // Navegar a página 2 de ventas
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(screen.getByText(/^V-9/)).toBeInTheDocument();
    expect(screen.queryByText(/^V-1,/)).not.toBeInTheDocument();

    // La venta libre se identifica y no tiene costo
    expect(screen.getByText('Venta libre')).toBeInTheDocument();
    expect(screen.getByText('Sin costo')).toBeInTheDocument();

    // Cambiar a pestaña Servicios
    fireEvent.click(screen.getByRole('tab', { name: /servicios/i }));
    expect(screen.getByText('MC-TEST01')).toBeInTheDocument();

    // Cambiar a pestaña Gastos
    fireEvent.click(screen.getByRole('tab', { name: /gastos/i }));
    expect(screen.getByText('Insumo')).toBeInTheDocument();

    // Cambiar a pestaña Deudas
    fireEvent.click(screen.getByRole('tab', { name: /deudas nuevas/i }));
    expect(screen.getByText('Juan')).toBeInTheDocument();

    // Las ventas libres van en su propio renglón, separadas de las que tienen productos
    expect(screen.getByText('Ventas con productos').closest('div')).toHaveTextContent('$ 520');
    expect(screen.getByText('Ventas libres').closest('div')).toHaveTextContent('$ 330');

    // Totales financieros
    expect(screen.getByText('$ 2.150')).toBeInTheDocument();
    expect(screen.getByText('$ 2.950')).toBeInTheDocument();
    expect(screen.getByText('$ 800')).toBeInTheDocument();
  });

  it('consulta semana, día y rango personalizado', async () => {
    renderWithRouter(<AdminProfitsPage />);
    await screen.findByText(/^V-1,/);

    fireEvent.click(screen.getByRole('button', { name: /^Período:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Semana' }));
    await waitFor(() => expect(fetchAdminGanancias).toHaveBeenLastCalledWith(expect.objectContaining({ periodo: 'semana' })));

    fireEvent.click(screen.getByRole('button', { name: 'Día' }));
    await waitFor(() => expect(fetchAdminGanancias).toHaveBeenLastCalledWith(expect.objectContaining({ periodo: 'dia' })));

    fireEvent.click(screen.getByRole('button', { name: 'Entre fechas' }));
    const [year, month] = todayISO().split('-');
    fireEvent.click(screen.getByRole('button', { name: formatDate(`${year}-${month}-03`) }));
    fireEvent.click(screen.getByRole('button', { name: formatDate(`${year}-${month}-12`) }));
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    await waitFor(() => expect(fetchAdminGanancias).toHaveBeenLastCalledWith({ periodo: 'personalizado', desde: `${year}-${month}-03`, hasta: `${year}-${month}-12` }));
  });

  it('informa errores de carga', async () => {
    fetchAdminGanancias.mockRejectedValueOnce(new Error('Reporte no disponible'));
    renderWithRouter(<AdminProfitsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Reporte no disponible');
  });
});

