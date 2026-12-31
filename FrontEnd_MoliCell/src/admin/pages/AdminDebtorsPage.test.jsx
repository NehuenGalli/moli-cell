import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AdminDebtorsPage from './AdminDebtorsPage';
import { createAdminDeuda, createAdminDeudaPago, deleteAdminDeuda, fetchAdminDeuda, fetchAdminDeudas, updateAdminDeuda } from '../services/adminApi';

vi.mock('../services/adminApi', () => ({
  createAdminDeuda: vi.fn(), createAdminDeudaPago: vi.fn(), deleteAdminDeuda: vi.fn(), deleteAdminDeudaPago: vi.fn(),
  fetchAdminDeuda: vi.fn(), fetchAdminDeudas: vi.fn(), updateAdminDeuda: vi.fn(),
}));

const debt = { id: 1, persona_nombre: 'Ana Pérez', telefono: '11 2345-6789', concepto: 'Venta', origen: 'Venta', referencia: 'VEN-1', monto_total: 100000, monto_pagado: 20000, saldo_pendiente: 80000, fecha: '2026-09-10', vencimiento: null, estado: 'Parcial', notas: '' };
const response = { deudas: [debt], resumen: { cantidad: 1, total_original: 100000, total_cobrado: 20000, total_pendiente: 80000 }, pagination: { currentPage: 1, totalPages: 1, totalItems: 1 } };

describe('AdminDebtorsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fetchAdminDeudas.mockResolvedValue(response);
    fetchAdminDeuda.mockResolvedValue({ ...debt, pagos: [{ id: 2, deuda_id: 1, monto: 20000, fecha: '2026-09-15', notas: 'Cuota' }] });
    createAdminDeuda.mockResolvedValue({ id: 2 });
    updateAdminDeuda.mockResolvedValue(debt);
    createAdminDeudaPago.mockResolvedValue({ id: 3 });
    deleteAdminDeuda.mockResolvedValue(debt);
  });

  it('muestra saldos y detalle de pagos', async () => {
    render(<MemoryRouter><AdminDebtorsPage /></MemoryRouter>);
    await screen.findByText('Ana Pérez');
    fireEvent.click(screen.getByRole('button', { name: 'Ver Ana Pérez' }));
    expect(await screen.findByText('Cuota')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Recordarle por WhatsApp' })).toHaveAttribute('href', expect.stringContaining('80.000'));
  });

  it('crea, edita, cobra y elimina una deuda', async () => {
    render(<MemoryRouter><AdminDebtorsPage /></MemoryRouter>);
    await screen.findByText('Ana Pérez');
    fireEvent.click(screen.getByRole('button', { name: /Nueva deuda/i }));
    fireEvent.change(screen.getByLabelText(/^Persona/i), { target: { value: 'Juan' } });
    fireEvent.change(screen.getByLabelText(/^Concepto/i), { target: { value: 'Reparación' } });
    fireEvent.change(screen.getByLabelText(/^Monto total/i), { target: { value: '50000' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar deuda/i }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Guardar deuda/i })).not.toBeInTheDocument());
    await waitFor(() => expect(createAdminDeuda).toHaveBeenCalledWith(expect.objectContaining({ persona_nombre: 'Juan', monto_total: 50000 })));

    fireEvent.click(screen.getByRole('button', { name: 'Ver Ana Pérez' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Editar datos' }));
    fireEvent.change(screen.getByLabelText(/^Teléfono/i), { target: { value: '2222' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar deuda/i }));
    await waitFor(() => expect(updateAdminDeuda).toHaveBeenCalledWith(1, expect.objectContaining({ telefono: '2222' })));

    fireEvent.click(screen.getByRole('button', { name: 'Cobrar a Ana Pérez' }));
    await screen.findByLabelText(/Cuánto pagó/i);
    fireEvent.change(screen.getByLabelText(/Cuánto pagó/i), { target: { value: '10000' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirmar pago/i }));
    await waitFor(() => expect(createAdminDeudaPago).toHaveBeenCalledWith(1, expect.objectContaining({ monto: 10000 })));

    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar deuda' }));
    await waitFor(() => expect(deleteAdminDeuda).toHaveBeenCalledWith(1));
  });

  it('toma los montos escritos con punto como miles', async () => {
    render(<MemoryRouter><AdminDebtorsPage /></MemoryRouter>);
    await screen.findByText('Ana Pérez');
    fireEvent.click(screen.getByRole('button', { name: /Nueva deuda/i }));
    fireEvent.change(screen.getByLabelText(/^Persona/i), { target: { value: 'Juan' } });
    fireEvent.change(screen.getByLabelText(/^Concepto/i), { target: { value: 'Parlante' } });
    fireEvent.change(screen.getByLabelText(/^Monto total/i), { target: { value: '45.000' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar deuda/i }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Guardar deuda/i })).not.toBeInTheDocument());
    await waitFor(() => expect(createAdminDeuda).toHaveBeenCalledWith(expect.objectContaining({ monto_total: 45000 })));

    fireEvent.click(screen.getByRole('button', { name: 'Cobrar a Ana Pérez' }));
    await screen.findByLabelText(/Cuánto pagó/i);
    fireEvent.change(screen.getByLabelText(/Cuánto pagó/i), { target: { value: '20.000' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirmar pago/i }));
    await waitFor(() => expect(createAdminDeudaPago).toHaveBeenCalledWith(1, expect.objectContaining({ monto: 20000 })));
  });

  it('conserva los centavos al editar y al cobrar todo', async () => {
    const exact = { monto_total: '100000.50', saldo_pendiente: '80000.50' };
    fetchAdminDeudas.mockResolvedValue({ ...response, deudas: [{ ...debt, ...exact }] });
    fetchAdminDeuda.mockResolvedValue({ ...debt, ...exact, pagos: [] });
    render(<MemoryRouter><AdminDebtorsPage /></MemoryRouter>);
    await screen.findByText('Ana Pérez');
    fireEvent.click(screen.getByRole('button', { name: 'Ver Ana Pérez' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Editar datos' }));
    fireEvent.click(screen.getByRole('button', { name: /Guardar deuda/i }));
    await waitFor(() => expect(updateAdminDeuda).toHaveBeenCalledWith(1, expect.objectContaining({ monto_total: 100000.5 })));

    fireEvent.click(screen.getByRole('button', { name: 'Cobrar a Ana Pérez' }));
    await screen.findByLabelText(/Cuánto pagó/i);
    fireEvent.click(screen.getByRole('button', { name: /Pagó todo/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar pago/i }));
    await waitFor(() => expect(createAdminDeudaPago).toHaveBeenCalledWith(1, expect.objectContaining({ monto: 80000.5 })));
  });
});
