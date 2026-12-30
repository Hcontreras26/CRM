import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

/**
 * #1389 · El Catálogo del 360 con lo que tenía de mejor el de ISEIE (tanda 5
 * de unificar pantallas): el dossier de verdad en la tarjeta, la cabecera sin
 * botones partidos, cuadrícula o lista, la tarjeta que lleva a la ficha…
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

const { default: ProductsPage } = await import('./ProductsPage');

const PRODUCTOS = [
  { id: 1, project_id: 15, nombre: 'Máster en Psicología Infantil', sku: 'MPI-01', precio: 1200, active: true,
    categoria_id: 10, subcategoria_id: 11, has_dossier: true, dossier_version: 2, modalidad: 'online',
    subcategoria_nombre: 'Psicología infantil' },
  { id: 2, project_id: 15, nombre: 'Curso de Lectoescritura', sku: 'CLE-05', precio: 290, active: true,
    categoria_id: 20, subcategoria_id: 21, has_dossier: false, dossier_version: null },
  { id: 3, project_id: 15, nombre: 'Curso de Pizarra Digital', sku: 'CPD-06', precio: 190, active: false,
    categoria_id: 20, subcategoria_id: 21, has_dossier: false, dossier_version: null },
];
const ARBOL = [
  { id: 10, parent_id: null, nombre: 'Psicología', productos_count: 1, children: [
    { id: 11, parent_id: 10, nombre: 'Psicología infantil', productos_count: 1, children: [] },
  ] },
  { id: 20, parent_id: null, nombre: 'Educación', productos_count: 2, children: [
    { id: 21, parent_id: 20, nombre: 'Educación primaria', productos_count: 2, children: [] },
  ] },
];

async function pintar() {
  render(
    <MemoryRouter initialEntries={['/productos']}>
      <Routes>
        <Route path="/productos" element={<ProductsPage />} />
        <Route path="/productos/:id" element={<p>FICHA DEL PRODUCTO</p>} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByText('Máster en Psicología Infantil');
}

beforeEach(() => {
  permisos.clear();
  ctx.valor = { activeProject: { id: 15, nombre: 'Campus Capturas' }, activeIssuerId: null };
  Object.values(api).forEach((f) => f.mockReset());
  api.get.mockImplementation(async (url) => {
    if (String(url).startsWith('/products?projectId=15')) return { success: true, data: PRODUCTOS };
    if (String(url).includes('/product-categories/tree')) return { success: true, data: ARBOL };
    if (String(url).includes('/woocommerce/runs/current')) return { success: true, data: null };
    return { success: true, data: [] };
  });
});
afterEach(cleanup);

describe('#1389 · el dossier en cada tarjeta', () => {
  it('la versión del dossier activo, o que no hay', async () => {
    await pintar();
    expect(screen.getByText(/Dossier v2/)).toBeInTheDocument();
    // Solo el otro activo: por defecto se ven los activos.
    expect(screen.getAllByText('Sin dossier')).toHaveLength(1);
  });
});

describe('#1389 · la cabecera', () => {
  it('«Nuevo producto», con minúscula y con su permiso', async () => {
    permisos.add('products.create');
    await pintar();
    expect(screen.getByRole('button', { name: 'Nuevo producto' })).toHaveTextContent('Nuevo producto');
  });

  it('el subtítulo: campus y cuántos se ven', async () => {
    await pintar();
    expect(screen.getByText('Campus Capturas · 2 de 3')).toBeInTheDocument();
  });

  it('«Ocultar filtros» va junto al buscador y quita el panel', async () => {
    await pintar();
    const boton = screen.getByRole('button', { name: 'Ocultar filtros' });
    // En la misma fila que el buscador, no en la barra de arriba.
    expect(boton.parentElement).toContainElement(screen.getByPlaceholderText(/Buscar por nombre/));
    expect(screen.getByText('Educación primaria')).toBeInTheDocument();
    fireEvent.click(boton);
    expect(screen.queryByText('Educación primaria')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    expect(screen.getByText('Educación primaria')).toBeInTheDocument();
  });

  it('sin credenciales de WooCommerce, lo dice y dónde ponerlas', async () => {
    permisos.add('woocommerce.view').add('woocommerce.sync');
    // Como lo lanza el cliente (ApiError): el mensaje del servidor, el 400 y su code.
    api.post.mockRejectedValue(Object.assign(new Error('Credenciales WC no configuradas'), {
      status: 400, data: { success: false, error: 'Credenciales WC no configuradas', code: 'NO_CREDS' },
    }));
    const { toast } = await import('@/shared/hooks/useToast');
    await pintar();
    fireEvent.click(screen.getByRole('button', { name: 'Sincronizar WC' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'No se pudo iniciar', description: 'Configura primero las credenciales en la pestaña WooCommerce',
    })));
  });

  it('otro error: el mensaje del servidor, tal cual', async () => {
    permisos.add('woocommerce.sync');
    api.post.mockRejectedValue(Object.assign(new Error('Ya hay una importación en marcha'), { status: 409, data: { code: 'RUNNING' } }));
    const { toast } = await import('@/shared/hooks/useToast');
    await pintar();
    fireEvent.click(screen.getByRole('button', { name: 'Sincronizar WC' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'No se pudo iniciar', description: 'Ya hay una importación en marcha',
    })));
  });
});

describe('#1389 · cuadrícula o lista', () => {
  it('empieza en lista, una fila por producto; «Vista de cuadrícula» pone tarjetas', async () => {
    await pintar();
    expect(screen.getByRole('button', { name: 'Vista de lista' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('listitem').filter((li) => li.closest('[aria-label="Productos"]'))).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Vista de cuadrícula' }));
    expect(screen.getByRole('button', { name: 'Vista de cuadrícula' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('list', { name: 'Productos' })).toBeNull();
  });

  it('la fila: SKU, dossier y precio con su moneda, y lleva a la ficha', async () => {
    await pintar();
    fireEvent.click(screen.getByRole('button', { name: 'Vista de lista' }));
    const filas = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(filas.some((t) => /MPI-01 · .*Dossier v2/.test(t))).toBe(true);
    expect(filas.some((t) => /CLE-05 · .*Sin dossier/.test(t))).toBe(true);
    // Con el punto de los miles también a cuatro cifras (rediseño #1441).
    expect(screen.getByText(/^1\.200,00\s€$/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Máster en Psicología Infantil'));
    expect(await screen.findByText('FICHA DEL PRODUCTO')).toBeInTheDocument();
  });

  it('Editar y Desactivar, con su permiso, también en la lista', async () => {
    await pintar();
    fireEvent.click(screen.getByRole('button', { name: 'Vista de lista' }));
    expect(screen.queryByRole('button', { name: /^Editar / })).toBeNull();
    cleanup();
    permisos.add('products.edit').add('products.delete');
    await pintar();
    fireEvent.click(screen.getByRole('button', { name: 'Vista de lista' }));
    expect(screen.getByRole('button', { name: 'Editar Máster en Psicología Infantil' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Desactivar Curso de Lectoescritura' })).toBeInTheDocument();
  });

  it('un inactivo lo dice en su fila', async () => {
    await pintar();
    fireEvent.click(screen.getByRole('button', { name: 'Vista de lista' }));
    fireEvent.click(screen.getByRole('button', { name: 'Inactivos' }));
    expect(screen.getByText('Curso de Pizarra Digital').parentElement).toHaveTextContent('Inactivo');
  });
});

describe('#1389 · la tarjeta', () => {
  it('lleva a la ficha del producto (antes no se llegaba)', async () => {
    await pintar();
    fireEvent.click(screen.getByText('Máster en Psicología Infantil'));
    expect(await screen.findByText('FICHA DEL PRODUCTO')).toBeInTheDocument();
  });

  it('precio con su moneda, modalidad y subcategoría', async () => {
    await pintar();
    const tarjeta = screen.getByText('Máster en Psicología Infantil').closest('a');
    expect(tarjeta).toHaveTextContent(/1\.200,00\s€/);
    expect(tarjeta).toHaveTextContent('online');
    expect(tarjeta).toHaveTextContent('Psicología infantil');
    expect(tarjeta).toHaveTextContent('MPI-01');
  });

  it('un inactivo lleva INACTIVO; un activo no lleva etiqueta', async () => {
    await pintar();
    expect(screen.queryByText('Inactivo')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Inactivos' }));
    expect(screen.getByText('Curso de Pizarra Digital').closest('a')).toHaveTextContent('Inactivo');
  });

  it('Editar no lleva a la ficha: abre el formulario', async () => {
    permisos.add('products.edit');
    await pintar();
    fireEvent.click(screen.getByRole('button', { name: 'Editar Máster en Psicología Infantil' }));
    expect(screen.queryByText('FICHA DEL PRODUCTO')).toBeNull();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});

describe('#1389 · desactivar solo lo activo', () => {
  it('un inactivo no tiene papelera (ya lo está), ni en la tarjeta ni en la fila; sí «Editar»', async () => {
    permisos.add('products.edit').add('products.delete');
    await pintar();
    fireEvent.click(screen.getByRole('button', { name: 'Todos', exact: true }));
    expect(screen.getAllByRole('button', { name: /^Desactivar / })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Desactivar Curso de Pizarra Digital' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Editar Curso de Pizarra Digital' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Vista de lista' }));
    expect(screen.queryByRole('button', { name: 'Desactivar Curso de Pizarra Digital' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Editar Curso de Pizarra Digital' })).toBeInTheDocument();
  });
});

describe('#1389 · filtrar por subcategoría', () => {
  const nombres = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

  it('una madre trae sus productos; una hija, los suyos (van en subcategoria_id)', async () => {
    await pintar();
    fireEvent.click(screen.getByText('Educación', { exact: true }));
    expect(nombres()).toEqual(['Curso de Lectoescritura']);
    fireEvent.click(screen.getByText('Educación primaria'));
    expect(nombres()).toEqual(['Curso de Lectoescritura']);
  });
});

describe('#1389 · el panel de filtros, como en ISEIE', () => {
  it('se anuncia como «Filtros del catálogo» y su primera opción es «Todas» (las categorías)', async () => {
    await pintar();
    const panel = screen.getByRole('complementary', { name: 'Filtros del catálogo' });
    expect(within(panel).getByText('Todas')).toBeTruthy();
  });
});
