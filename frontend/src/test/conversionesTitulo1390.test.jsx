import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * #1390 · Conversiones se llama «Conversiones», como su pestaña (decía
 * «Ingresos», que es otra pantalla), y si la lista no carga lo dice.
 */

const { get, toast } = vi.hoisted(() => ({ get: vi.fn(), toast: vi.fn() }));
vi.mock('@/shared/api/client', () => ({ APP_BASE_URL: '', API_BASE_URL: '/api', default: { get } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'admin' } }) }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 1, nombre: 'Campus de prueba' }, activeIssuer: null, activeIssuerId: null }),
}));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast }));

const { default: RevenuePage } = await import('@/modules/revenue/pages/RevenuePage');

afterEach(cleanup);

describe('#1390 · Conversiones', () => {
  it('el título es «Conversiones» y un fallo de carga se avisa', async () => {
    get.mockRejectedValue(new Error('500'));
    render(<MemoryRouter><RevenuePage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Conversiones' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Ingresos' })).toBeNull();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error al cargar conversiones' })));
  });
});

// QA de la #1413, ronda 5: además del aviso que se va solo, la pantalla decía
// «No hay conversiones para este proyecto» y «0 €».
describe('#1413 · Conversiones, si no cargan', () => {
  it('lo dice en la pantalla y deja reintentar', async () => {
    get.mockRejectedValue({ status: 500, message: 'Error interno del servidor' });
    render(<MemoryRouter><RevenuePage /></MemoryRouter>);
    expect(await screen.findByText('No se han podido cargar las conversiones')).toBeTruthy();
    expect(screen.queryByText(/No hay conversiones/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });
});
