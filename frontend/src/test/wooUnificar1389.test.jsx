import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * #1389, parte 5 · WooCommerce como en ISEIE.
 */

const get = vi.hoisted(() => vi.fn());
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 10, nombre: 'Psiko' }, isAllProjects: false, activeIssuerId: null, switchProject: vi.fn() }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, role: 'superadmin', roles_extra: [] }, permissions: {} }),
}));
vi.mock('@/shared/api/client', () => ({ default: { get, put: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: WooCommercePage } = await import('@/modules/woocommerce/pages/WooCommercePage');

const CREDS = { store_url: 'https://tienda.test', consumer_key: 'ck_x', auto_sync_enabled: false, default_currency: 'EUR', source_strategy: 'wc_only' };

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async (url) => (String(url).startsWith('/woocommerce/credentials')
    ? { success: true, data: CREDS }
    : { success: true, data: [] }));
});
afterEach(cleanup);

const abrir = async () => {
  render(<MemoryRouter><WooCommercePage /></MemoryRouter>);
  return screen.findByRole('heading', { name: 'Credenciales' });
};

describe('#1389 · WooCommerce como en ISEIE', () => {
  it('la tarjeta de credenciales ocupa todo el ancho, como las demás', async () => {
    const titulo = await abrir();
    expect(titulo.parentElement.className).not.toMatch(/max-w-/);
    // Sin una importación de verdad (aquí la respuesta es una lista vacía), no hay recuadro.
    expect(screen.queryByRole('status', { name: 'Última importación' })).toBeNull();
  });

  it('el usuario de WordPress no pone de ejemplo un usuario de verdad', async () => {
    await abrir();
    expect(screen.getByPlaceholderText('Usuario WP admin')).toBeTruthy();
    expect(document.body.innerHTML).not.toMatch(/SEOdiego/);
  });

  it('enseña la última importación, en castellano', async () => {
    const run = { id: 7, status: 'success', started_at: '2026-12-05T11:30:09Z', finished_at: '2026-12-05T11:30:10Z', elapsed_seconds: 1, total_fetched: 4, total_created: 1, total_updated: 3, total_skipped: 0 };
    get.mockImplementation(async (url) => (String(url).startsWith('/woocommerce/credentials') ? { success: true, data: CREDS }
      : String(url).startsWith('/woocommerce/runs/current') ? { success: true, data: run } : { success: true, data: [] }));
    await abrir();
    const recuadro = await screen.findByRole('status', { name: 'Última importación' });
    expect(recuadro.textContent).toMatch(/Correcta/);
    expect(recuadro.textContent).toMatch(/Traídos: 4/);
    expect(recuadro.textContent).toMatch(/Creados: 1/);
    expect(recuadro.textContent).toMatch(/Actualizados: 3/);
    expect(recuadro.textContent).not.toMatch(/success/i);
  });

  it('mientras corre pregunta cada 2 s y, al terminar, recarga el historial', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let corriendo = true;
      const run = () => ({ id: 8, status: corriendo ? 'running' : 'success', started_at: '2026-12-05T11:30:09Z', finished_at: corriendo ? null : '2026-12-05T11:30:20Z', elapsed_seconds: 3, total_fetched: 2 });
      get.mockImplementation(async (url) => (String(url).startsWith('/woocommerce/credentials') ? { success: true, data: CREDS }
        : String(url).startsWith('/woocommerce/runs/current') ? { success: true, data: run() } : { success: true, data: [] }));
      await abrir();
      expect((await screen.findByRole('status', { name: 'Última importación' })).textContent).toMatch(/En curso/);
      const historial = () => get.mock.calls.filter(([u]) => /\/woocommerce\/runs\?/.test(u)).length;
      const antes = historial();
      corriendo = false;
      await vi.advanceTimersByTimeAsync(2100);
      expect((await screen.findByRole('status', { name: 'Última importación' })).textContent).toMatch(/Correcta/);
      expect(historial()).toBeGreaterThan(antes);
      // Terminada, deja de preguntar.
      const preguntas = get.mock.calls.filter(([u]) => String(u).includes('/runs/current')).length;
      await vi.advanceTimersByTimeAsync(6000);
      expect(get.mock.calls.filter(([u]) => String(u).includes('/runs/current')).length).toBe(preguntas);
    } finally { vi.useRealTimers(); }
  });

  it('el historial, en castellano y con las palabras del recuadro', async () => {
    const runs = [
      { id: 2, status: 'success', started_at: '2026-12-05T11:30:09Z', total_fetched: 4, total_created: 1, total_updated: 3, total_skipped: 0 },
      { id: 1, status: 'error', started_at: '2026-12-04T10:00:00Z', total_fetched: 0, total_created: 0, total_updated: 0, total_skipped: 0, error_message: 'WC fetch 401' },
    ];
    get.mockImplementation(async (url) => (String(url).startsWith('/woocommerce/credentials') ? { success: true, data: CREDS }
      : /\/woocommerce\/runs\?/.test(url) ? { success: true, data: runs } : { success: true, data: [] }));
    await abrir();
    expect(await screen.findByText('Historial de importaciones')).toBeTruthy();
    const tabla = document.querySelector('table');
    const titulos = [...tabla.querySelectorAll('th')].map((th) => th.textContent);
    expect(titulos).toEqual(['Inicio', 'Estado', 'Traídos', 'Creados', 'Actualizados', 'Saltados', 'Error']);
    expect(tabla.textContent).toMatch(/Correcta/);
    expect(tabla.textContent).toMatch(/Con error/);
    expect(document.body.textContent).not.toMatch(/Fetched|Created|Updated|Skipped|imports/);
  });

  it('«Auto-detectar CPTs» sin emoji, como los demás botones', async () => {
    await abrir();
    expect(screen.getByRole('button', { name: 'Auto-detectar CPTs' }).textContent.trim()).toBe('Auto-detectar CPTs');
  });
});

// QA de la #1411, ronda 3: si las credenciales no cargaban, el formulario salía vacío, como si la
// tienda no estuviera configurada, y «Guardar» seguía activo: se podían escribir encima sin saberlo.
describe('#1411 · WooCommerce cuando el servidor falla', () => {
  it('dice que no ha cargado, no deja guardar y deja reintentar', async () => {
    const { fireEvent, within } = await import('@testing-library/react');
    let falla = true;
    get.mockImplementation(async (url) => {
      if (falla && /\/woocommerce\/(credentials|runs\?)/.test(String(url))) throw new Error('Fallo de prueba');
      return String(url).startsWith('/woocommerce/credentials') ? { success: true, data: CREDS } : { success: true, data: [] };
    });
    render(<MemoryRouter><WooCommercePage /></MemoryRouter>);
    const aviso = await screen.findByRole('alert');
    expect(aviso.textContent).toMatch(/No se han podido cargar las credenciales/);
    expect(screen.getByRole('button', { name: /Guardar/ }).hasAttribute('disabled')).toBe(true);
    expect(screen.queryByText('Sin importaciones todavía')).toBeNull();
    falla = false;
    fireEvent.click(within(aviso).getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByDisplayValue('https://tienda.test')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Guardar/ }).hasAttribute('disabled')).toBe(false);
  });
});
