// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  CRM#1424 (tanda 9e) · Soporte cuando el servidor no contesta.

  Visto en el navegador (11/12), cortando una a una las llamadas con un 502:

    - /soporte decía «Todavía no hay tickets.» y el panel flotante, «Sin
      tickets aún»: la lista caída se tomaba por una lista vacía, y quien
      tenía tickets abiertos creía que se habían perdido;
    - la ficha de un ticket decía «Este ticket no existe o no es de tu
      alcance.», que es falso: existe, solo que no llegó;
    - las cifras de arriba («Abiertos», «Sin responder»…) desaparecían sin
      decir nada.

  Ahora cada una dice que no se pudo cargar, y cómo reintentarlo. Un 404 o un
  403 en la ficha sigue diciendo que no existe o no es de su alcance.
*/

const get = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ user: null, permissions: null }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 1, nombre: 'Psiko Aprende' }, projects: [{ id: 1, nombre: 'Psiko Aprende' }] }),
}));
vi.mock('@/shared/api/client', () => ({ default: { get, post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: SoportePage } = await import('@/modules/soporte/pages/SoportePage');
const { default: TicketDetail } = await import('@/modules/soporte/components/TicketDetail');
const { default: TicketsLauncher } = await import('@/modules/soporte/components/TicketsLauncher');
const { resolverPermisos } = await import('../../../backend/src/modules/permissions/resolver.js');

const como = (role) => {
  auth.user = { id: 41, nombre: 'Prueba', email: 'p@empresa.com', role, roles_extra: [], active: true };
  auth.permissions = resolverPermisos({ role }).mapa;
};
const caido = (status = 502) => Object.assign(new Error(`Error ${status}`), { status });
const TIEMPOS = { total: 3, abiertos: 2, sinResponder: 1, medianaRespuestaSeg: 600, medianaCierreSeg: 7200 };
const TICKET = {
  id: '12', kind: 'bug', severity: 'high', status: 'open', title: 'No se ve la factura', description: '',
  steps: '', expected: '', actual: '', whyItMatters: '', url: null, autor: 'Ana', autorId: 7,
  projectId: null, projectName: null, createdAt: '2026-11-30T20:00:00Z', updatedAt: '2026-11-30T20:00:00Z',
  primeraRespuestaAt: null, cerradoAt: null, attachments: [], comments: [],
};
const espera = (ms = 30) => act(async () => { await new Promise((ok) => setTimeout(ok, ms)); });

beforeEach(() => { cleanup(); get.mockReset(); });

describe('/soporte sin servidor (#1424)', () => {
  it('la lista caída lo dice, no «Todavía no hay tickets», y «Actualizar» lo reintenta', async () => {
    como('superadmin');
    get.mockImplementation(async (url) => {
      if (url === '/soporte/tiempos') return { success: true, data: TIEMPOS };
      if (url === '/soporte') throw caido();
      return { success: true, data: [] };
    });
    render(<MemoryRouter><SoportePage /></MemoryRouter>);
    await espera();
    expect(screen.queryByText('Todavía no hay tickets.')).toBeNull();
    expect(screen.getByRole('alert').textContent).toMatch(/No se pudieron cargar los tickets/);

    get.mockImplementation(async (url) => (url === '/soporte/tiempos'
      ? { success: true, data: TIEMPOS } : { success: true, data: [TICKET] }));
    fireEvent.click(screen.getByRole('button', { name: /Actualizar/ }));
    await espera();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('No se ve la factura')).toBeTruthy();
  });

  it('las cifras caídas lo dicen en vez de desaparecer', async () => {
    como('superadmin');
    get.mockImplementation(async (url) => {
      if (url === '/soporte/tiempos') throw caido();
      return { success: true, data: [TICKET] };
    });
    render(<MemoryRouter><SoportePage /></MemoryRouter>);
    await espera();
    expect(screen.getByText(/No se pudieron cargar las cifras de soporte/)).toBeTruthy();
  });

  it('con la lista vacía de verdad, sigue diciendo «Todavía no hay tickets.»', async () => {
    como('superadmin');
    get.mockImplementation(async (url) => (url === '/soporte/tiempos'
      ? { success: true, data: { ...TIEMPOS, total: 0, abiertos: 0, sinResponder: 0 } } : { success: true, data: [] }));
    render(<MemoryRouter><SoportePage /></MemoryRouter>);
    await espera();
    expect(screen.getByText('Todavía no hay tickets.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('La ficha de un ticket sin servidor (#1424)', () => {
  it('un 502 dice que no se pudo cargar, con «Reintentar»', async () => {
    como('gestor');
    get.mockRejectedValueOnce(caido(502));
    render(<MemoryRouter><TicketDetail id="12" /></MemoryRouter>);
    await espera();
    expect(screen.queryByText(/no existe o no es de tu alcance/)).toBeNull();
    expect(screen.getByRole('alert').textContent).toMatch(/No se pudo cargar el ticket/);
    get.mockResolvedValueOnce({ success: true, data: TICKET });
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await espera();
    expect(screen.getByText('No se ve la factura')).toBeTruthy();
  });

  it('un 404 sigue diciendo que no existe o no es de su alcance', async () => {
    como('gestor');
    get.mockRejectedValueOnce(caido(404));
    render(<MemoryRouter><TicketDetail id="999" /></MemoryRouter>);
    await espera();
    expect(screen.getByText(/Este ticket no existe o no es de tu alcance/)).toBeTruthy();
  });
});

describe('El panel flotante sin servidor (#1424)', () => {
  it('no dice «Sin tickets aún»: dice que no se pudieron cargar', async () => {
    como('gestor');
    get.mockRejectedValue(caido());
    render(<MemoryRouter><TicketsLauncher /></MemoryRouter>);
    await espera();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir panel de tickets' }));
    await espera();
    expect(screen.queryByText('Sin tickets aún')).toBeNull();
    expect(screen.getByRole('alert').textContent).toMatch(/No se pudieron cargar tus tickets/);
    // Y la cabecera no cuenta «0 tickets»: no se sabe cuántos hay.
    expect(screen.queryByText('0 tickets')).toBeNull();
  });
});
