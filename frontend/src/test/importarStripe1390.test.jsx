// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, act, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  #1390 · Pagos Stripe: las importaciones largas van en un menú «Importar ▾».
  Sueltas, los cuatro botones de la cabecera caían en dos filas a 1280 px. Cada
  opción hace lo mismo que su botón de antes.
*/

const { datos, get, post } = vi.hoisted(() => {
  const datos = { pagos: [] };
  const get = vi.fn(async (url) => {
    if (url.startsWith('/stripe-payments/stats')) {
      return { success: true, data: { total_cobrado: 100, failed: 0, disputed: 0, unlinked: 0, sync: null } };
    }
    if (url.startsWith('/stripe-payments/corte')) return { success: true, data: { corte: null } };
    if (url.startsWith('/stripe-payments')) return { success: true, data: datos.pagos };
    if (url.startsWith('/integrations/stripe')) return { success: true, data: { has_secret: true } };
    return { success: true, data: null };
  });
  const post = vi.fn(async () => ({ success: true, data: { imported: 0, pages: 0 } }));
  return { datos, get, post };
});

vi.mock('@/shared/api/client', () => ({ APP_BASE_URL: '', API_BASE_URL: '/api', default: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'admin' } }) }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 3, nombre: 'Campus' }, activeIssuerId: null }),
}));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true, llevaEquipo: false }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: StripePaymentsPage } = await import('@/modules/accounting/pages/StripePaymentsPage');

const PAGO = {
  id: 1, stripe_id: 'ch_123456789012345', stripe_created_at: '2026-11-10T10:00:00Z', amount: 100,
  status: 'succeeded', disputed: false, refunded: false, conversion_id: 9, lead_nombre: 'Ana',
  customer_name: 'Ana', customer_email: 'ana@test.com', link_method: 'auto',
};

async function abrir() {
  render(<MemoryRouter><StripePaymentsPage /></MemoryRouter>);
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}

beforeEach(() => { localStorage.clear(); datos.pagos = [PAGO]; post.mockClear(); });
afterEach(() => cleanup());

describe('#1390 · Pagos Stripe, «Importar ▾»', () => {
  it('arriba: Sincronizar e Importar; las importaciones, dentro del menú', async () => {
    await abrir();
    expect(await screen.findByText('ana@test.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sincronizar/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Importar desde el alta/ })).toBeNull();
    const importar = screen.getByRole('button', { name: /^Importar$/ });
    // Los botones de la cabecera, en una fila: su contenedor no salta de línea.
    expect(importar.closest('div.relative').parentElement.className).not.toMatch(/(^|\s)flex-wrap/) /* en el móvil sí parten (max-sm:flex-wrap, QA #1413) */;
    fireEvent.click(importar);
    const menu = screen.getByRole('menu', { name: 'Importar de Stripe' });
    const opciones = within(menu).getAllByRole('menuitem').map((b) => b.textContent);
    expect(opciones).toHaveLength(2);
    expect(opciones[0]).toMatch(/Importar desde el alta/);
    expect(opciones[1]).toMatch(/Histórico absoluto/);
    // Escape lo cierra.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('«Importar desde el alta» hace lo mismo que su botón de antes', async () => {
    await abrir();
    await screen.findByText('ana@test.com');
    fireEvent.click(screen.getByRole('button', { name: /^Importar$/ }));
    await act(async () => { fireEvent.click(screen.getByRole('menuitem', { name: /Importar desde el alta/ })); });
    expect(post).toHaveBeenCalledWith('/stripe-payments/sync', { projectId: 3, fullHistory: true, desdeElPrincipio: false });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('sin cobros, el histórico absoluto no sale', async () => {
    datos.pagos = [];
    await abrir();
    await screen.findByText('Sin cobros todavía');
    fireEvent.click(screen.getByRole('button', { name: /^Importar$/ }));
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
  });
});

describe('#1390 · Pagos Stripe, los estados en castellano', () => {
  it('la etiqueta y el filtro no dicen «succeeded» ni «failed»', async () => {
    datos.pagos = [PAGO, { ...PAGO, id: 2, stripe_id: 'ch_222222222222222', status: 'failed', conversion_id: null, customer_email: 'sara@test.com' }];
    await abrir();
    await screen.findByText('sara@test.com');
    expect(screen.getByText('Fallido')).toBeInTheDocument();
    expect(screen.queryByText(/^(succeeded|failed)$/i)).toBeNull();
    expect(screen.getByRole('option', { name: 'Cobrados' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Succeeded' })).toBeNull();
  });
});

// QA de la #1413, ronda 5: con el servidor caído decía «Sin cobros todavía. La
// clave está guardada…», y el fallo se perdía sin avisar.
describe('#1413 · Pagos Stripe, si no cargan', () => {
  it('lo dice y deja reintentar', async () => {
    const normal = get.getMockImplementation();
    get.mockImplementation(async (url) => {
      if (url.startsWith('/stripe-payments')) throw { status: 500, message: 'Error interno del servidor' };
      return normal(url);
    });
    render(<MemoryRouter><StripePaymentsPage /></MemoryRouter>);
    expect(await screen.findByText('No se han podido cargar los pagos')).toBeTruthy();
    expect(screen.queryByText('Sin cobros todavía')).toBeNull();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
    get.mockImplementation(normal);
  });
});
