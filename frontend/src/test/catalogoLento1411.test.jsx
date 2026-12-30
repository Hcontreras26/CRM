import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

/**
 * QA de la #1411, ronda 8 (red lenta y doble clic):
 * - mientras cargaba el árbol, el panel decía «Sin categorías»;
 * - «Desactivar» seguía activo mientras el servidor respondía;
 * - si el servidor rechazaba un guardado, el aviso salía bien pero el error se
 *   escapaba sin recoger (Unhandled Rejection en la consola).
 */

const ctx = vi.hoisted(() => ({ valor: {} }));
const permisos = vi.hoisted(() => new Set());
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ctx.valor }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, role: 'superadmin', roles_extra: [] }, permissions: {} }),
}));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (k) => permisos.has(k) }) }));
vi.mock('@/shared/api/client', () => ({ default: api }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/shared/hooks/useToast', () => ({ toast }));

const { default: ProductsPage } = await import('@/modules/products/pages/ProductsPage');

const ARBOL = [{ id: 10, parent_id: null, nombre: 'Psicología', productos_count: 1, children: [] }];
const PRODUCTOS = [{ id: 1, project_id: 15, nombre: 'Máster en Psicología Infantil', sku: 'MPI-01', precio: 1200, active: true, categoria_id: 10, has_dossier: false }];

function pintar() {
  render(<MemoryRouter initialEntries={['/productos']}><Routes><Route path="/productos" element={<ProductsPage />} /></Routes></MemoryRouter>);
}

beforeEach(() => {
  toast.mockReset();
  permisos.clear();
  ctx.valor = { activeProject: { id: 15, nombre: 'Campus Capturas' }, activeIssuerId: null };
  Object.values(api).forEach((f) => f.mockReset());
});

const datos = async (url) => (String(url).includes('/product-categories/tree') ? { success: true, data: ARBOL }
  : String(url).startsWith('/products') ? { success: true, data: PRODUCTOS } : { success: true, data: [] });

describe('Catálogo con la red lenta', () => {
  it('mientras carga el árbol no dice «Sin categorías»', async () => {
    api.get.mockImplementation(async (url) => (String(url).includes('/product-categories/tree') ? new Promise(() => {}) : datos(url)));
    pintar();
    expect(await screen.findByText('Máster en Psicología Infantil')).toBeTruthy();
    expect(screen.queryByText(/Sin categorías/)).toBeNull();
    expect(screen.getByText(/Cargando categorías/)).toBeTruthy();
  });

  it('«Desactivar» se bloquea mientras el servidor responde', async () => {
    ['products.edit', 'products.delete'].forEach((k) => permisos.add(k));
    api.get.mockImplementation(datos);
    let soltar; api.delete.mockImplementation(() => new Promise((r) => { soltar = r; }));
    pintar();
    fireEvent.click(await screen.findByRole('button', { name: 'Desactivar Máster en Psicología Infantil' }));
    const boton = await screen.findByRole('button', { name: 'Desactivar' });
    fireEvent.click(boton);
    await waitFor(() => expect(boton.hasAttribute('disabled')).toBe(true));
    fireEvent.click(boton);
    expect(api.delete).toHaveBeenCalledTimes(1);
    soltar({ success: true, data: { ...PRODUCTOS[0], active: false } });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Desactivar' })).toBeNull());
  });

  it('si el servidor rechaza el guardado, lo dice y el formulario sigue abierto, sin errores sueltos', async () => {
    ['products.edit', 'products.delete'].forEach((k) => permisos.add(k));
    // «Editar» trae la ficha entera antes de dejar guardar (#234).
    api.get.mockImplementation(async (url) => (/^\/products\/1(\?|$)/.test(String(url)) ? { success: true, data: PRODUCTOS[0] } : datos(url)));
    api.patch.mockRejectedValue(Object.assign(new Error('El responsable tiene que ser un tutor o un tutor redactor activo'), { status: 400 }));
    const sueltos = []; const recoger = (e) => sueltos.push(e); process.on('unhandledRejection', recoger);
    try {
      pintar();
      fireEvent.click(await screen.findByRole('button', { name: 'Editar Máster en Psicología Infantil' }));
      const guardar = await screen.findByRole('button', { name: /Guardar cambios/ });
      fireEvent.change(screen.getByDisplayValue('1200'), { target: { value: '1300' } });
      fireEvent.click(guardar);
      await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error' })));
      await new Promise((r) => setTimeout(r, 50));
      expect(screen.getByRole('dialog', { name: /Editar/ })).toBeTruthy();
      expect(sueltos).toEqual([]);
    } finally { process.off('unhandledRejection', recoger); }
  });
});
