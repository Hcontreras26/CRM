import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

/**
 * QA de la #1411, ronda 3: si el servidor fallaba, el Catálogo enseñaba el
 * error crudo arriba y, debajo, «No hay productos en este proyecto · Crear
 * primer producto» y «Sin categorías. Sincroniza WC»: como si el campus
 * estuviera vacío. Ahora dice que no se ha podido cargar y deja reintentar.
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
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: ProductsPage } = await import('@/modules/products/pages/ProductsPage');

const ARBOL = [{ id: 10, parent_id: null, nombre: 'Psicología', productos_count: 1, children: [] }];
const PRODUCTOS = [{ id: 1, project_id: 15, nombre: 'Máster en Psicología Infantil', sku: 'MPI-01', precio: 1200, active: true, categoria_id: 10, has_dossier: false }];

function pintar() {
  render(<MemoryRouter initialEntries={['/productos']}><Routes><Route path="/productos" element={<ProductsPage />} /></Routes></MemoryRouter>);
}

beforeEach(() => {
  permisos.clear();
  ctx.valor = { activeProject: { id: 15, nombre: 'Campus Capturas' }, activeIssuerId: null };
  Object.values(api).forEach((f) => f.mockReset());
});

describe('Catálogo cuando el servidor falla', () => {
  it('no dice que el campus está vacío: dice que no ha cargado y deja reintentar', async () => {
    let falla = true;
    api.get.mockImplementation(async (url) => {
      if (falla) throw Object.assign(new Error('Fallo de prueba'), { status: 500 });
      if (String(url).includes('/product-categories/tree')) return { success: true, data: ARBOL };
      return { success: true, data: PRODUCTOS };
    });
    pintar();
    expect(await screen.findByText('No se ha podido cargar el catálogo')).toBeTruthy();
    expect(screen.getByText(/No se han podido cargar las categorías/)).toBeTruthy();
    expect(screen.queryByText(/No hay productos/)).toBeNull();
    expect(screen.queryByText(/Sin categorías/)).toBeNull();
    falla = false;
    for (const b of screen.getAllByRole('button', { name: 'Reintentar' })) fireEvent.click(b);
    expect(await screen.findByText('Máster en Psicología Infantil')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/No se han podido cargar las categorías/)).toBeNull());
    expect(screen.getAllByText('Psicología').length).toBeGreaterThan(0);
  });
});
