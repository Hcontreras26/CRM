import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

/**
 * CRM#1423 (tanda 9d) · Matrículas quitaba `?pestana=` de la dirección al abrir (era para
 * la de webhooks), también en Diplomas, donde `pestana` es la pestaña de Diplomas. Un
 * enlace a «Emitidos», o a la ficha de un diploma (`?pestana=emitidos&exp=…`), abría
 * «Pendientes», y recargar en otra pestaña volvía a «Pendientes».
 */
const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/shared/lib/certifexPanel', () => ({ useCertifexPanel: () => true }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContextOpcional: () => null, useProjectContext: () => ({ activeProject: { id: 3, nombre: 'ISEIH' } }) }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true, tieneRol: () => true }) }));
vi.mock('@/shared/api/client', () => ({ default: { get, post: vi.fn(), patch: vi.fn() }, API_BASE_URL: '/crm/api' }));
vi.mock('@/modules/certifex/pages/CertifexDiplomasPage', () => ({ default: () => <p>Panel de Diplomas</p> }));

import MatriculasPage from '@/modules/matriculas/pages/MatriculasPage';

function Direccion() { const l = useLocation(); return <output data-testid="dir">{l.pathname + l.search}</output>; }
const abrir = (ruta) => render(<MemoryRouter initialEntries={[ruta]}><MatriculasPage /><Direccion /></MemoryRouter>);

describe('la pestaña de Diplomas en la dirección', () => {
  beforeEach(() => { get.mockResolvedValue({ success: true, data: [], stats: { total: 0 } }); });

  it('en Diplomas, `?pestana=` se queda', async () => {
    abrir('/clientes/matriculas/diplomas?pestana=emitidos&exp=ISEIE-2026-000009-BBBB');
    expect(await screen.findByText('Panel de Diplomas')).toBeTruthy();
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getByTestId('dir').textContent).toBe('/clientes/matriculas/diplomas?pestana=emitidos&exp=ISEIE-2026-000009-BBBB');
  });

  it('en el listado, `?pestana=` se sigue quitando al salir de webhooks', async () => {
    abrir('/clientes/matriculas?pestana=otra');
    await waitFor(() => expect(screen.getByTestId('dir').textContent).toBe('/clientes/matriculas'));
  });
});
