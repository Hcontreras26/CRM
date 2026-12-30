import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * CRM#1424 (tanda 9e) · El Registro cuando el servidor no contesta.
 *
 * Visto en el navegador (11/12) con la lista cortada (502): arriba salía
 * «Error 502» y, debajo, «No hay nada que enseñar · Todavía no ha pasado nada
 * que deje rastro». Las dos cosas juntas se contradicen: no es que no haya
 * pasado nada, es que no llegó. Ahora el aviso lo dice en palabras, con cómo
 * reintentarlo, y la lista no dice que esté vacía.
 */

const get = vi.hoisted(() => vi.fn());
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({ activeProject: { id: 10 }, activeIssuerId: null, projects: [{ id: 10, nombre: 'Psiko' }] }) }));
vi.mock('@/shared/api/client', () => ({ default: { get }, API_BASE_URL: '/api', getAccessToken: () => null }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: RegistroPage } = await import('@/modules/registro/pages/RegistroPage');
const espera = () => act(async () => { await new Promise((ok) => setTimeout(ok, 450)); });
const caido = (status) => Object.assign(new Error(`Error ${status}`), { status });

beforeEach(() => { get.mockReset(); });

describe('El Registro sin servidor (#1424)', () => {
  it('un 502: el aviso en palabras y sin «No hay nada que enseñar»', async () => {
    get.mockImplementation(async (url) => {
      if (String(url).startsWith('/registro/fuentes')) return { success: true, data: [] };
      if (String(url).startsWith('/registro?')) throw caido(502);
      return { success: true, data: [] };
    });
    render(<MemoryRouter><RegistroPage /></MemoryRouter>);
    await espera();
    expect(screen.queryByText('No hay nada que enseñar')).toBeNull();
    const aviso = screen.getByRole('alert');
    expect(aviso.textContent).toMatch(/No se pudo leer el registro: el servidor no respondió/);
    expect(aviso.textContent).toMatch(/«Actualizar» lo vuelve a intentar/);
    expect(aviso.textContent).not.toMatch(/Error 502/);
  });

  it('un error con su texto (400) lo dice tal cual', async () => {
    get.mockImplementation(async (url) => {
      if (String(url).startsWith('/registro?')) throw Object.assign(new Error('La fecha «Desde» no es válida'), { status: 400 });
      return { success: true, data: [] };
    });
    render(<MemoryRouter><RegistroPage /></MemoryRouter>);
    await espera();
    expect(screen.getByRole('alert').textContent).toMatch(/No se pudo leer el registro: La fecha «Desde» no es válida/);
  });

  it('vacío de verdad: sigue diciendo que no hay nada', async () => {
    get.mockImplementation(async (url) => {
      if (String(url).startsWith('/registro?')) return { success: true, data: { filas: [], sinTabla: [], fallaron: [] } };
      return { success: true, data: [] };
    });
    render(<MemoryRouter><RegistroPage /></MemoryRouter>);
    await espera();
    expect(screen.getByText('No hay nada que enseñar')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
