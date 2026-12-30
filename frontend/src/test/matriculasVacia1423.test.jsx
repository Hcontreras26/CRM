import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * CRM#1423 (tanda 9d) · Solicitud de admisión vacía. Decía a todo el mundo
 * «Conecta el formulario de admisión en la pestaña Webhooks de admisión»,
 * también a quien no ve esa pestaña (la gestora): una instrucción imposible.
 */

const { roles, get } = vi.hoisted(() => ({ roles: { value: ['superadmin'] }, get: vi.fn() }));

vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContextOpcional: () => null,
  useProjectContext: () => ({ activeIssuerId: null, activeIssuer: null, activeProject: { id: 3, nombre: 'ISEIH' } }),
}));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({
  can: () => true,
  tieneRol: (...r) => r.some((x) => roles.value.includes(x)),
}) }));
vi.mock('@/shared/api/client', () => ({ default: { get, post: vi.fn(), patch: vi.fn() }, API_BASE_URL: '/crm/api' }));
// #1278: ya no es una constante suelta, es un hook que lee /auth/me (useAuth).
// En producción está apagado hasta aprobarse; aquí, como en pruebas, true.
vi.mock('@/shared/lib/certifexPanel', () => ({ useCertifexPanel: () => true }));

import MatriculasPage from '@/modules/matriculas/pages/MatriculasPage';

const VACIA = { success: true, data: [], stats: { total: 0, pendientes: 0, validadas: 0, rechazadas: 0 } };
const abrir = () => render(<MemoryRouter initialEntries={['/clientes/matriculas']}><MatriculasPage /></MemoryRouter>);

describe('Solicitud de admisión, sin ninguna solicitud', () => {
  beforeEach(() => { vi.clearAllMocks(); get.mockResolvedValue(VACIA); });

  it('a quien ve «Webhooks de admisión», le dice que conecte allí el formulario', async () => {
    roles.value = ['admin'];
    abrir();
    expect(await screen.findByText('Aún no ha llegado ninguna solicitud')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Webhooks de admisión/ })).toBeTruthy();
    expect(screen.getByText(/Conecta el formulario de admisión en la pestaña Webhooks de admisión/)).toBeTruthy();
  });

  it('a la gestora, que no ve esa pestaña, no la manda a ella', async () => {
    roles.value = ['gestor'];
    abrir();
    expect(await screen.findByText('Aún no ha llegado ninguna solicitud')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Webhooks/ })).toBeNull();
    expect(screen.queryByText(/pestaña Webhooks/)).toBeNull();
    expect(screen.getByText(/Cuando alguien envíe el formulario de admisión, saldrá aquí/)).toBeTruthy();
  });
});
