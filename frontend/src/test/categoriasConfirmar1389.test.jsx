import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * #1389 · Árbol de categorías como en ISEIE: borrar pide confirmación con el
 * diálogo del CRM, no con el `window.confirm` del navegador, y los fallos salen
 * en un aviso, no en un `alert`.
 */

const get = vi.hoisted(() => vi.fn());
const del = vi.hoisted(() => vi.fn());
const avisos = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 10, nombre: 'Psiko' }, isAllProjects: false, activeIssuerId: null, switchProject: vi.fn() }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, role: 'superadmin', roles_extra: [] }, permissions: {} }),
}));
vi.mock('@/shared/api/client', () => ({ default: { get, delete: del, post: vi.fn(), put: vi.fn(), patch: vi.fn() } }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: avisos.toast }));

const { default: CategoriesTreePage } = await import('@/modules/product-categories/pages/CategoriesTreePage');

const ARBOL = [
  { id: 100, parent_id: null, nombre: 'Psicología', source: 'manual', productos_count: 1, children: [
    { id: 101, parent_id: 100, nombre: 'Psicología infantil', source: 'manual', productos_count: 1, children: [] },
  ] },
];

let confirmDelNavegador;
let alertDelNavegador;
beforeEach(() => {
  get.mockReset(); del.mockReset(); avisos.toast.mockReset();
  get.mockImplementation(async (url) => (String(url).startsWith('/product-categories/tree')
    ? { success: true, data: ARBOL }
    : { success: true, data: null }));
  del.mockResolvedValue({ success: true, data: null });
  confirmDelNavegador = vi.spyOn(window, 'confirm').mockReturnValue(true);
  alertDelNavegador = vi.spyOn(window, 'alert').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function pedirBorrarPsicologia() {
  render(<MemoryRouter><CategoriesTreePage /></MemoryRouter>);
  await screen.findByText('Psicología infantil');
  // El primer «Borrar» es el de la raíz, «Psicología».
  fireEvent.click(screen.getAllByTitle('Borrar')[0]);
  return screen.findByRole('dialog');
}

describe('#1389 · Borrar una categoría', () => {
  it('pide confirmación con el diálogo del CRM, diciendo cuántas subcategorías tiene', async () => {
    const dialogo = await pedirBorrarPsicologia();
    expect(within(dialogo).getByText('Borrar categoría')).toBeTruthy();
    expect(within(dialogo).getByText('"Psicología" tiene 1 subcategorías. ¿Borrar de todas formas?')).toBeTruthy();
    expect(confirmDelNavegador).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('«Cancelar» no borra nada', async () => {
    const dialogo = await pedirBorrarPsicologia();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(del).not.toHaveBeenCalled();
  });

  it('«Borrar» la borra y vuelve a cargar el árbol', async () => {
    const dialogo = await pedirBorrarPsicologia();
    const antes = get.mock.calls.length;
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Borrar' }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/product-categories/100'));
    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(antes));
  });

  it('si el servidor falla, lo dice en un aviso, no en un alert', async () => {
    del.mockRejectedValue(new Error('Tiene productos'));
    const dialogo = await pedirBorrarPsicologia();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Borrar' }));
    await waitFor(() => expect(avisos.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error', description: 'Tiene productos', variant: 'destructive' })));
    expect(alertDelNavegador).not.toHaveBeenCalled();
  });
});

describe('#1389 · cabecera y última sincronización, como en ISEIE', () => {
  it('el subtítulo dice cómo se usa el árbol, en una frase', async () => {
    render(<MemoryRouter><CategoriesTreePage /></MemoryRouter>);
    expect(await screen.findByText('Jerarquía de N niveles. Cada categoría tiene sus botones para crear una subcategoría, editarla o borrarla.')).toBeTruthy();
  });

  it('la hora de la última sincronización, en castellano (sin AM/PM)', async () => {
    get.mockImplementation(async (url) => (String(url).startsWith('/product-categories/tree') ? { success: true, data: ARBOL }
      : String(url).startsWith('/woocommerce/runs/current')
        ? { success: true, data: { id: 1, status: 'success', total_fetched: 4, total_created: 0, total_updated: 4, total_skipped: 0, elapsed_seconds: 6, started_at: '2026-12-05T13:41:26Z', finished_at: '2026-12-05T13:41:32Z' } }
        : { success: true, data: null }));
    render(<MemoryRouter><CategoriesTreePage /></MemoryRouter>);
    const linea = await screen.findByText(/finalizó/);
    expect(linea.textContent).toMatch(/finalizó \d{1,2}:\d{2}:\d{2}$/);
    expect(linea.textContent).not.toMatch(/AM|PM/);
  });
});

// QA de la #1411, ronda 3: con el servidor fallando salía solo «Fallo de prueba», sin decir qué ni dejar reintentar.
describe('#1411 · Árbol de categorías cuando el servidor falla', () => {
  it('dice que no ha cargado el árbol y deja reintentar', async () => {
    let falla = true;
    get.mockImplementation(async (url) => {
      if (falla && String(url).startsWith('/product-categories/tree')) throw new Error('Fallo de prueba');
      return String(url).startsWith('/product-categories/tree') ? { success: true, data: ARBOL } : { success: true, data: null };
    });
    render(<MemoryRouter><CategoriesTreePage /></MemoryRouter>);
    const aviso = await screen.findByRole('alert');
    expect(aviso.textContent).toMatch(/No se ha podido cargar el árbol de categorías/);
    falla = false;
    fireEvent.click(within(aviso).getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Psicología')).toBeTruthy();
    expect(screen.queryByText(/No se ha podido cargar el árbol/)).toBeNull();
  });
});
