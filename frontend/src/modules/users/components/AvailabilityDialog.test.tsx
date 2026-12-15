// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

/*
  Sección «Ya no trabaja aquí» en AvailabilityDialog (CRM#1401/#1431): se
  confirma antes de marcar o deshacer, llama al endpoint nuevo y no toca
  `active` ni pisa el motivo de «no disponible».
*/

const get = vi.fn();
const patch = vi.fn();
vi.mock('@/shared/api/client', () => ({
  default: {
    get: (...a: unknown[]) => get(...a),
    patch: (...a: unknown[]) => patch(...a),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: AvailabilityDialog } = await import('./AvailabilityDialog');

const USER = { id: 42, nombre: 'Gestora Prueba', role: 'gestor' };

beforeEach(() => {
  get.mockReset();
  patch.mockReset();
  get.mockResolvedValue({ success: true, data: [] });
});
afterEach(() => cleanup());

describe('AvailabilityDialog · «Ya no trabaja aquí»', () => {
  it('marcarla pide confirmación y, al confirmar, llama al endpoint nuevo', async () => {
    patch.mockResolvedValue({ success: true });
    const onChange = vi.fn();
    render(<AvailabilityDialog user={USER} estadoInicial={null} onClose={vi.fn()} onChange={onChange} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Marcar como baja' }));
    expect(screen.getByText('¿Marcar como que ya no trabaja aquí?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Marcar' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/users/42/ya-no-trabaja', { ya_no_trabaja_aqui: true }));
    expect(await screen.findByRole('button', { name: 'Deshacer baja' })).toBeInTheDocument();
    expect(onChange).toHaveBeenCalled();
  });

  it('cancelar la confirmación no llama al endpoint', async () => {
    render(<AvailabilityDialog user={USER} estadoInicial={null} onClose={vi.fn()} onChange={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Marcar como baja' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(patch).not.toHaveBeenCalled();
    expect(screen.queryByText('¿Marcar como que ya no trabaja aquí?')).not.toBeInTheDocument();
  });

  it('ya marcada: se puede deshacer, y el mensaje avisa que no vuelve a disponible sola', async () => {
    patch.mockResolvedValue({ success: true });
    const estadoInicial = {
      id: 42, nombre: USER.nombre, email: '', role: 'gestor', active: true,
      is_available: false, unavailable_reason: null, unavailable_since: null,
      ya_no_trabaja_aqui: true, ya_no_trabaja_aqui_desde: '2026-12-01',
      bloque_activo: null, bloques_futuros: 0,
    };
    render(<AvailabilityDialog user={USER} estadoInicial={estadoInicial} onClose={vi.fn()} onChange={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Deshacer baja' }));
    expect(screen.getByText('¿Deshacer la baja?')).toBeInTheDocument();
    expect(screen.getByText(/No recibirá prospectos nuevos hasta que también se le active la disponibilidad/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/users/42/ya-no-trabaja', { ya_no_trabaja_aqui: false }));
    expect(await screen.findByRole('button', { name: 'Marcar como baja' })).toBeInTheDocument();
  });

  it('ya marcada: el botón de disponibilidad no reactiva sola (no puede quedar disponible y de baja a la vez)', async () => {
    const estadoInicial = {
      id: 42, nombre: USER.nombre, email: '', role: 'gestor', active: true,
      is_available: false, unavailable_reason: null, unavailable_since: null,
      ya_no_trabaja_aqui: true, ya_no_trabaja_aqui_desde: '2026-12-01',
      bloque_activo: null, bloques_futuros: 0,
    };
    render(<AvailabilityDialog user={USER} estadoInicial={estadoInicial} onClose={vi.fn()} onChange={vi.fn()} />);
    expect(await screen.findByRole('button', { name: 'No disponible' })).toBeDisabled();
  });
});