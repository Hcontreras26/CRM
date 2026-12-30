import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * #1390 · «Ventas sin formación» es de quien ve las ventas del equipo
 * (`ventas.view_equipo`). A la gestora la pantalla le pedía la lista igual y el
 * servidor respondía 403. Ahora la ruta lleva su permiso en el menú: la pantalla
 * general de «No tienes acceso» la para antes de pedir nada, y no le salen ni
 * la pestaña de Finanzas ni el enlace de Ingresos.
 */

const h = vi.hoisted(() => ({ permisos: new Set() }));
const get = vi.hoisted(() => vi.fn(async (url) => (String(url).startsWith('/ventas/sin-formacion')
  ? { success: true, data: { filas: [], total: 0, conSugerencia: 0, sinTexto: 0, importe: 0, cobrado: 0 } }
  : String(url).startsWith('/ventas/resumen') ? { success: true, data: null }
    : { success: true, data: [], pagination: { total: 0 } })));
vi.mock('@/shared/api/client', () => ({ APP_BASE_URL: '', API_BASE_URL: '/api', default: { get: (...a) => get(...a), post: vi.fn(), patch: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 7, role: 'gestor' } }) }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({
    activeProject: { id: 1, nombre: 'Campus de prueba' }, activeIssuer: null, activeIssuerId: null,
    projects: [{ id: 1, nombre: 'Campus de prueba' }], switchProject: vi.fn(), switchIssuer: vi.fn(),
  }),
}));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (p) => h.permisos.has(p) }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: IncomePage } = await import('@/modules/accounting/pages/IncomePage');

beforeEach(() => { get.mockClear(); h.permisos = new Set(['ventas.view', 'conversions.view']); });
afterEach(cleanup);

describe('#1390 · Ventas sin formación, el enlace de Ingresos', () => {
  it('en Ingresos, el enlace solo sale con el permiso', async () => {
    const { unmount } = render(<MemoryRouter><IncomePage /></MemoryRouter>);
    expect(await screen.findByRole('menuitem', { name: 'Análisis de ventas', hidden: true })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Ventas sin formación', hidden: true })).toBeNull();
    unmount();
    h.permisos.add('ventas.view_equipo');
    render(<MemoryRouter><IncomePage /></MemoryRouter>);
    expect(await screen.findByRole('menuitem', { name: 'Ventas sin formación', hidden: true })).toBeTruthy();
  });
});

describe('#1390 · la pestaña «Sin formación» de Finanzas', () => {
  it('solo sale con el permiso', async () => {
    const { rutaPermitida } = await import('@/shared/components/layout/Sidebar');
    expect(rutaPermitida('/finanzas/ventas-sin-formacion', (p) => p === 'ventas.view')).toBe(false);
    expect(rutaPermitida('/finanzas/ventas-sin-formacion', (p) => ['ventas.view', 'ventas.view_equipo'].includes(p))).toBe(true);
  });
});

// QA de la #1413, ronda 5: con el servidor caído, «Ventas sin formación» decía
// «Todas las ventas cobradas tienen su formación» e Ingresos «Sin ventas ni
// cuotas en estas fechas».
describe('#1413 · si el servidor no responde', () => {
  const caido = async () => { throw { status: 500, message: 'Error interno del servidor' }; };
  it('Ventas sin formación no dice que todo está bien', async () => {
    const { default: VentasSinFormacionPage } = await import('@/modules/sales/pages/VentasSinFormacionPage');
    h.permisos.add('ventas.view_equipo');
    get.mockImplementation(caido);
    render(<MemoryRouter><VentasSinFormacionPage /></MemoryRouter>);
    expect(await screen.findByText('No se han podido cargar las ventas sin formación')).toBeTruthy();
    expect(screen.queryByText(/Todas las ventas cobradas tienen su formación/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });
  it('Ingresos no dice «Sin ventas»', async () => {
    get.mockImplementation(caido);
    render(<MemoryRouter><IncomePage /></MemoryRouter>);
    expect(await screen.findByText('No se han podido cargar las ventas')).toBeTruthy();
    expect(screen.queryByText(/Sin ventas ni cuotas|^Sin ventas$/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });
});
