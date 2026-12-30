import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * #1390 · Análisis de ventas: «1 cuota» (decía «1 cuotas») y cada etiqueta de
 * los filtros junto a su control (sueltos, «Reparto» se quedaba al final de una
 * fila y su desplegable saltaba a la siguiente).
 */

const get = vi.hoisted(() => vi.fn());
vi.mock('@/shared/api/client', () => ({ APP_BASE_URL: '', API_BASE_URL: '/api', default: { get, post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'admin' } }) }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({
    activeProject: { id: 1, nombre: 'Campus de prueba' }, activeIssuer: null, activeIssuerId: null,
    projects: [{ id: 1, nombre: 'Campus de prueba' }], switchProject: vi.fn(), switchIssuer: vi.fn(),
  }),
}));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: SalesAnalysisPage } = await import('@/modules/sales/pages/SalesAnalysisPage');
const { default: ResumenVentas } = await import('@/modules/sales/components/ResumenVentas');

const RESUMEN = {
  ventas: 3, clientes: 3, asesoras: 1, importe: 1500, cobrado: 700, pendiente: 800,
  liquidadas: 1, con_saldo: 2, ticket_medio: 500,
  cuotas: { ventas_con_plan: 1, total: 4, cobradas: 1, pendientes: 3, vencidas: 1, importe_pendiente: 600, importe_vencido: 200 },
};

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async (url) => (url === '/ventas/resumen'
    ? { success: true, data: RESUMEN }
    : { success: true, data: [], pagination: { total: 0 } }));
});
afterEach(cleanup);

describe('#1390 · Análisis de ventas, los detalles', () => {
  it('una cuota vencida dice «1 cuota»', async () => {
    render(<MemoryRouter><SalesAnalysisPage /></MemoryRouter>);
    expect(await screen.findByText(/^1 cuota$/)).toBeTruthy();
    expect(screen.queryByText(/1 cuotas/)).toBeNull();
  });

  it('cada etiqueta de los filtros va junto a su control', async () => {
    render(<MemoryRouter><SalesAnalysisPage /></MemoryRouter>);
    // Las dos fechas van en el mismo campo (EntreFechas): no se separan al partirse la fila.
    // Salen al elegir «Elegir fechas» en el desplegable del periodo (rediseño #1441).
    fireEvent.change(screen.getByLabelText('Periodo'), { target: { value: 'fechas' } });
    const desde = screen.getByLabelText('Desde');
    expect(desde.parentElement).toBe(screen.getByLabelText('Hasta').parentElement);
    expect(desde.parentElement.className).toMatch(/inline-flex/);
    const reparto = screen.getByLabelText('Reparto');
    expect(reparto.parentElement).toBe(screen.getByText('Reparto', { selector: 'label' }).parentElement);
    expect(reparto.parentElement.className).toMatch(/inline-flex/);
  });
});

describe('#1390 · el resumen de Ventas', () => {
  it('una cuota vencida dice «1 vencida»', async () => {
    get.mockResolvedValue({ success: true, data: { ventas: 3, clientes: 2, importe: 900, cobrado: 300, pendiente: 600, liquidadas: 1, con_saldo: 2, cuotas: { total: 4, cobradas: 1, pendientes: 3, vencidas: 1 } } });
    render(<ResumenVentas projectId={1} from="2026-11-01" to="2026-11-28" />);
    expect(await screen.findByText('1 vencida')).toBeTruthy();
  });
});

// QA de la #1413, ronda 5: con el servidor caído decía «Sin datos. No hay ventas
// en este filtro.»
describe('#1413 · Análisis de ventas, si no carga', () => {
  it('lo dice y deja reintentar', async () => {
    get.mockRejectedValue({ status: 500, message: 'Error interno del servidor' });
    render(<MemoryRouter><SalesAnalysisPage /></MemoryRouter>);
    expect(await screen.findByText('No se han podido cargar las ventas')).toBeTruthy();
    expect(screen.queryByText('Sin datos')).toBeNull();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });
});
