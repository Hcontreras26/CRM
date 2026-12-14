import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  #1390 · Comisiones de tutores: el campus y el mes bajan de la cabecera a la
  pantalla. Con ellos arriba, el título se cortaba a 1280 px.
*/

const h = vi.hoisted(() => ({ user: null, permissions: null, get: null, tutores: {}, pedidos: [] }));
h.get = vi.fn();
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: h.user, permissions: h.permissions }) }));
const CAMPUS = vi.hoisted(() => [{ id: 1, nombre: 'Psiko' }]);
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 1, nombre: 'Psiko' }, projects: CAMPUS, activeIssuer: null, activeIssuerId: null }),
}));
vi.mock('@/shared/hooks/useAmbito', () => ({ useProyectosDelAmbito: () => CAMPUS, useIdsDelAmbito: () => [1] }));
vi.mock('@/shared/api/client', () => ({ default: { get: (...a) => h.get(...a), post: vi.fn(), patch: vi.fn() }, API_BASE_URL: '/crm/api' }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/modules/tutores/api/tutores.api', () => ({
  tutoresApi: new Proxy({}, { get: (_t, k) => h.tutores[k] || (async () => ({ success: true, data: [] })) }),
}));
vi.mock('@/modules/tutores/components/Entregables', () => ({ default: () => null }));
vi.mock('@/modules/tutores/components/LoQueFactura', () => ({ default: () => null }));


const { resolverPermisos } = await import('../../../backend/src/modules/permissions/resolver.js');
const { default: ComisionesTutoresPage } = await import('@/modules/tutores/pages/ComisionesTutoresPage');

beforeEach(() => {
  vi.clearAllMocks();
  h.user = { id: 5, role: 'admin', roles_extra: [] };
  h.permissions = resolverPermisos({ role: 'admin', roles_extra: [], excepciones: {} }).mapa;
  h.get.mockResolvedValue({ success: true, data: [] });
  h.tutores = {};
});
afterEach(cleanup);

describe('#1390 · Comisiones de tutores, la cabecera', () => {
  it('arriba, solo acciones; el mes, en la pantalla', async () => {
    render(<MemoryRouter><ComisionesTutoresPage /></MemoryRouter>);
    const titulo = await screen.findByRole('heading', { name: 'Comisiones de tutores' });
    const cabecera = titulo.closest('div').parentElement;
    const mes = screen.getByLabelText('Mes');
    expect(cabecera.contains(mes)).toBe(false);
    expect(within(cabecera).getByRole('button', { name: /Calcular/ })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Periodo' }).contains(mes)).toBe(true);
  });
});

// QA de la #1413, ronda 5: con el servidor caído decía «Ninguna comisión en…
// Pulsa Calcular…» y «0,00 €», y el fallo se perdía sin avisar.
describe('#1413 · Comisiones de tutores, si no cargan', () => {
  it('lo dice y deja reintentar', async () => {
    h.tutores = { resumenComisiones: async () => { throw { status: 500, message: 'Error interno del servidor' }; } };
    render(<MemoryRouter><ComisionesTutoresPage /></MemoryRouter>);
    expect(await screen.findByText('No se han podido cargar las comisiones de los tutores')).toBeTruthy();
    expect(screen.queryByText(/Ninguna comisión/)).toBeNull();
    // Ni ceros que parezcan cifras: «0,00 €» y «0 tutores» son datos, y no los hay.
    expect(screen.queryByText(/0,00/)).toBeNull();
    expect(screen.queryByText(/0 tutores/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });
});
