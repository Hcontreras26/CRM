import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * CRM#1420 · El Dashboard enseña los bloques que cada uno se queda en
 * Preferencias › Mi vista, y si ha quitado alguno, lo dice y dice dónde
 * volver a ponerlo (QA, ronda 3).
 *
 * Las piezas de cada bloque se cambian por un marcador: aquí solo importa
 * cuáles se pintan.
 */

const auth = vi.hoisted(() => ({ valor: {} }));
const permisos = vi.hoisted(() => ({ sin: [] }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (p) => !permisos.sin.includes(p) }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth.valor }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({ activeProject: { id: 1, nombre: 'Campus' }, activeIssuer: null, activeIssuerId: null }) }));
vi.mock('@/shared/hooks/useDashboard', () => ({
  useDashboard: () => ({ stats: { total: 0, por_estado: [], por_canal: [] }, leadsRecientes: [], today: null, loading: false, error: null, refetch: vi.fn() }),
}));
vi.mock('@/shared/hooks/useAmbito', () => ({ useIdsDelAmbito: () => [1] }));
vi.mock('@/modules/ia-dashboard/hooks/useStripeMonitor', () => ({ useStripeMonitor: () => ({}) }));
const marca = (n) => ({ default: () => <div>[{n}]</div> });
vi.mock('@/modules/reports/components/ComoVoy', () => marca('como_voy'));
vi.mock('@/shared/components/dashboard/CifrasDeHoy', () => marca('cifras_hoy'));
vi.mock('@/shared/components/dashboard/ParaHoyYManana', () => marca('para_hoy'));
vi.mock('@/modules/sales/components/CursosVendidosCard', () => marca('productos_vendidos'));
vi.mock('@/modules/sales/components/TopProductsCard', () => marca('top'));
vi.mock('@/shared/components/dashboard/ConversionFunnel', () => marca('embudo'));
vi.mock('@/shared/components/dashboard/PerformanceInsights', () => marca('insights'));
vi.mock('@/shared/components/dashboard/ResumenDeAyerYHoy', () => marca('ayer_hoy'));
vi.mock('@/shared/components/dashboard/ActividadDeHoy', () => marca('actividad'));
vi.mock('@/modules/reports/components/ActividadPorComercial', () => ({ TarjetaActividad: () => null }));
vi.mock('@/modules/invoices/components/AvisoHuecosFacturas', () => marca('aviso_facturas'));
vi.mock('@/shared/components/ui/VerRecorrido', () => ({ default: () => null }));
vi.mock('@/modules/leads/components/LeadDrawer', () => ({ default: () => null }));
// Los plegables, abiertos: así se ve lo de dentro.
vi.mock('@/shared/components/ui/BloquePlegable', () => ({ default: ({ titulo, children }) => <section><h2>{titulo}</h2>{children}</section> }));

const { default: DashboardPage } = await import('@/shared/pages/DashboardPage');

const TODOS = ['como_voy', 'cifras_hoy', 'para_hoy', 'productos_vendidos', 'embudo', 'ayer_hoy', 'prospectos_recientes'];
const pintar = (dashboard_widgets) => {
  auth.valor = { view: { dashboard_widgets, del_rol: { dashboard_widgets: TODOS } } };
  return render(<MemoryRouter><DashboardPage vista="cifras" /></MemoryRouter>);
};

// «Hoy» y «Cifras» (rediseño #1441, pasada 3) son la misma página: lo que se quitaba
// de una se comprueba en las dos juntas.
const pintarAmbas = (dashboard_widgets) => {
  auth.valor = { view: { dashboard_widgets, del_rol: { dashboard_widgets: TODOS } } };
  return render(<MemoryRouter><DashboardPage /><DashboardPage vista="cifras" /></MemoryRouter>);
};

beforeEach(() => { auth.valor = {}; permisos.sin = []; });

describe('el Dashboard lee «Mi vista» (#1420)', () => {
  it('sin `ventas.view`, «Productos vendidos» no se pinta ni pide sus cifras (daban 403)', () => {
    permisos.sin = ['ventas.view'];
    pintarAmbas(TODOS);
    expect(screen.queryByText('[productos_vendidos]')).toBeNull();
    expect(screen.getByText('[embudo]')).toBeInTheDocument();
  });

  it('sin quitar nada, todos los bloques y ningún aviso', () => {
    pintarAmbas(TODOS);
    for (const b of ['como_voy', 'cifras_hoy', 'para_hoy', 'embudo', 'ayer_hoy']) expect(screen.getByText(`[${b}]`)).toBeInTheDocument();
    for (const t of ['Productos vendidos', 'Embudo y orígenes', 'Ayer y hoy', 'Prospectos recientes']) expect(screen.getAllByRole('heading', { name: t }).length).toBeGreaterThan(0);
    expect(screen.queryByText(/bloques? quitados?/)).toBeNull();
  });

  it('solo los elegidos; el aviso de huecos en las facturas sale siempre', () => {
    pintarAmbas(['ayer_hoy', 'cifras_hoy']);
    expect(screen.getByText('[ayer_hoy]')).toBeInTheDocument();
    expect(screen.getByText('[cifras_hoy]')).toBeInTheDocument();
    for (const b of ['como_voy', 'para_hoy', 'embudo']) expect(screen.queryByText(`[${b}]`)).toBeNull();
    for (const t of ['Productos vendidos', 'Embudo y orígenes', 'Prospectos recientes']) expect(screen.queryAllByRole('heading', { name: t })).toHaveLength(0);
    expect(screen.getByText('[aviso_facturas]')).toBeInTheDocument();
  });

  it('si se han quitado, lo dice y lleva a Mis preferencias (QA ronda 3)', () => {
    pintar(['ayer_hoy', 'cifras_hoy']);
    expect(screen.getByText(/Tienes 5 bloques quitados del Dashboard/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ponerlos en Mis preferencias' })).toHaveAttribute('href', '/preferencias');
  });

  it('el recorrido de «Hoy» señala el primer plegado que se ve (QA ronda 4)', () => {
    const { container } = pintar(['ayer_hoy', 'cifras_hoy']);
    const anclas = container.querySelectorAll('[data-recorrido="hoy-plegados"]');
    expect(anclas).toHaveLength(1);
    expect(anclas[0].textContent).toContain('Ayer y hoy');
  });

  it('con todo, sigue en «Productos vendidos», como antes', () => {
    const { container } = pintar(TODOS);
    const anclas = container.querySelectorAll('[data-recorrido="hoy-plegados"]');
    expect(anclas).toHaveLength(1);
    expect(anclas[0].textContent).toContain('Productos vendidos');
  });

  it('sin vista todavía (cargando), todo, como siempre', () => {
    auth.valor = { view: null };
    render(<MemoryRouter><DashboardPage vista="cifras" /></MemoryRouter>);
    expect(screen.getByText('[embudo]')).toBeInTheDocument();
    expect(screen.queryByText(/quitados/)).toBeNull();
  });
});
