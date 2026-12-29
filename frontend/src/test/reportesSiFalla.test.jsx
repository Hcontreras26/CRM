// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/* Si su resumen no carga, Reportes se quedaba en blanco o, al cambiar de campus, con las cifras del anterior. Ahora lo dice y deja reintentar. */
const { get, ambito } = vi.hoisted(() => ({ get: vi.fn(), ambito: { current: null } }));
vi.mock('@/shared/api/client', () => ({ default: { get: (...a) => get(...a), post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'admin' }, permissions: { '*': true }, ...ambito.current }) }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ambito.current }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true, tieneRol: () => true }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
const panel = () => ({ default: () => null });
vi.mock('@/modules/reports/components/ActividadPorComercial', () => ({ default: () => null, TarjetaActividad: () => null }));
vi.mock('@/modules/apostillas/components/CifrasApostillas', () => panel());
vi.mock('@/modules/reports/components/TasaDeCierre', () => panel());
vi.mock('@/modules/reports/components/ReportsDownloadSection', () => panel());
vi.mock('@/modules/reports/components/AsesorasPanel', () => panel());
vi.mock('@/modules/reports/components/DondePonerElDinero', () => panel());
vi.mock('@/modules/zadarma/components/LlamadasZadarma', () => panel());
vi.mock('@/modules/reports/components/PaisesDeEntrada', () => panel());
vi.mock('@/modules/reports/components/InformeMensual', () => panel());
vi.mock('@/shared/components/RankingsPanel', () => panel());
vi.mock('@/shared/components/PanelSeguimiento', () => panel());
vi.mock('@/modules/feedback/components/FeedbackEnReportes', () => ({ default: () => null, feedbackEnCsv: () => [] }));
vi.mock('@/modules/reports-ia/components/ReportsIAView', () => panel());
vi.mock('@/shared/components/PanelResumen', () => panel());
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const { default: ReportsPage } = await import('@/modules/reports/pages/ReportsPage');
const BIEN = { leads: { total: 7, nuevo: 7, por_contactar: 0, contactado: 0, en_seguimiento: 0, convertido: 0, no_interesado: 0 }, conversions: { total: 1, facturado: 300, cobrado: 300, por_cobrar: 0 },
  tasa_conversion: 14, leads_por_canal: [], leads_por_gestor: [], top_productos: [], ingresos_mensual: [], por_proyecto: [] };
const campus = (id, nombre) => ({ activeProject: { id, nombre }, projects: [{ id, nombre }], isAllProjects: false, activeIssuer: null, activeIssuerId: null });
const pantalla = () => <MemoryRouter><ReportsPage /></MemoryRouter>;
let resumen;

beforeEach(() => {
  ambito.current = campus(1, 'Campus Uno');
  resumen = async () => ({ success: true, data: BIEN });
  get.mockImplementation(async (url) => (String(url).startsWith('/informes/overview') ? resumen() : { success: true, data: [] }));
});
afterEach(cleanup);

describe('Reportes, si su resumen no carga', () => {
  it.each([
    ['falla la petición', async () => { throw new Error('Se cortó la red'); }],
    ['el servidor dice que no', async () => ({ success: false, error: 'Se cortó la red' })],
  ])('%s: lo dice, sin cifras inventadas, y «Reintentar» lo arregla', async (_n, mal) => {
    resumen = mal;
    render(pantalla());
    expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido cargar el informe');
    expect(screen.getByRole('alert')).toHaveTextContent('Se cortó la red');
    expect(screen.queryByText('Total prospectos')).toBeNull();
    resumen = async () => ({ success: true, data: BIEN });
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Total prospectos')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('al cambiar de campus y fallar, no deja las cifras del anterior', async () => {
    const { rerender } = render(pantalla());
    await screen.findByText('Total prospectos');
    resumen = async () => { throw new Error('Se cortó la red'); };
    ambito.current = campus(2, 'Campus Dos');
    rerender(pantalla());
    await screen.findByRole('alert');
    await waitFor(() => expect(screen.queryByText('Total prospectos')).toBeNull());
  });
});
