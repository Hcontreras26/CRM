import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * #1390 · La cabecera de Ventas solo lleva acciones: los filtros (gestora,
 * país, reparto) bajan junto al periodo. Con ellos arriba, los botones caían
 * en cuatro filas a 1280 px.
 */

const get = vi.hoisted(() => vi.fn());
vi.mock('@/shared/api/client', () => ({ default: { get, post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'admin' } }) }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({
    activeProject: { id: 1, nombre: 'Campus de prueba' }, activeIssuer: null, activeIssuerId: null,
    projects: [{ id: 1, nombre: 'Campus de prueba' }], switchProject: vi.fn(), switchIssuer: vi.fn(),
  }),
}));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true, veGestoras: true }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: SalesPage } = await import('@/modules/sales/pages/SalesPage');

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async (url) => (String(url).startsWith('/ventas/resumen')
    ? { success: true, data: null }
    : String(url).startsWith('/users') ? { success: true, data: [{ id: 7, nombre: 'Ana Gestora', role: 'gestor' }] }
      : { success: true, data: [], pagination: { total: 0 } }));
});
afterEach(cleanup);

describe('#1390 · Ventas, la cabecera', () => {
  it('solo acciones arriba; los filtros, junto al periodo', async () => {
    render(<MemoryRouter><SalesPage /></MemoryRouter>);
    const titulo = await screen.findByRole('heading', { name: 'Ventas' });
    // La cabecera: el bloque del título y sus acciones (PageHeader).
    const cabecera = titulo.closest('div').parentElement;
    const reparto = screen.getByLabelText('Reparto');
    expect(cabecera.contains(reparto)).toBe(false);
    expect(cabecera.querySelector('select')).toBeNull();
    // Arriba siguen las acciones.
    expect(cabecera.textContent).toMatch(/Nueva venta/);
    // El filtro de reparto está junto a los botones del periodo.
    const zonaFiltros = screen.getByRole('group', { name: 'Filtros de las ventas' });
    expect(zonaFiltros.contains(reparto)).toBe(true);
    expect(zonaFiltros.textContent).toMatch(/Hoy/);
  });
});
