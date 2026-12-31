import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TechnicalServicePage from './TechnicalServicePage';
import { tecnicoService } from '../../services';

vi.mock('../../services', () => ({ tecnicoService: { consultarSeguimiento: vi.fn() } }));

const consultar = () => {
  const { container } = render(<TechnicalServicePage />);
  const input = container.querySelector('.tracking-card input');
  fireEvent.change(input, { target: { value: 'mc-abc123' } });
  fireEvent.submit(input.closest('form'));
};

describe('seguimiento de reparaciones', () => {
  beforeEach(() => vi.clearAllMocks());

  it('muestra el presupuesto cargado', async () => {
    tecnicoService.consultarSeguimiento.mockResolvedValue({ codigo_seguimiento: 'MC-ABC123', estado: 'Listo', presupuesto_estimado: '25000.00' });
    consultar();
    expect(await screen.findByText('$25.000')).toBeInTheDocument();
  });

  it('completa el código que viene en el link', () => {
    window.history.pushState({}, '', '/servicio-tecnico?codigo=MC-ABC123');
    const { container } = render(<TechnicalServicePage />);
    expect(container.querySelector('.tracking-card input')).toHaveValue('MC-ABC123');
    window.history.pushState({}, '', '/');
  });

  it('distingue un código inexistente de una consulta que falló', async () => {
    tecnicoService.consultarSeguimiento.mockRejectedValueOnce(Object.assign(new Error('Demasiadas consultas'), { status: 429 }));
    consultar();
    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiadas consultas');
    expect(screen.queryByText(/No se encontró ninguna orden/)).toBeNull();
  });

  it('avisa cuando el código no existe', async () => {
    tecnicoService.consultarSeguimiento.mockRejectedValueOnce(Object.assign(new Error('No existe'), { status: 404 }));
    consultar();
    expect(await screen.findByText(/No se encontró ninguna orden/)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
