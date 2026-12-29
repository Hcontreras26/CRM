import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * «Editar producto» se abría con la fila de la LISTA, que no trae las secciones
 * y recorta la descripción a 280 letras: el formulario salía vacío y «Guardar
 * cambios», sin tocar nada, borraba las secciones y cortaba la descripción (#234).
 */
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
const avisos = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({ activeProject: { id: 15, nombre: 'Campus Ejemplo' }, activeIssuerId: null }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'superadmin', roles_extra: [] }, permissions: {} }) }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/shared/api/client', () => ({ default: api }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: avisos.toast }));

const { default: ProductsPage } = await import('@/modules/products/pages/ProductsPage');

const LARGA = 'Descripción del curso. '.repeat(30).trim();
const FILA = {
  id: 1, project_id: 15, nombre: 'Curso de Ejemplo', precio: '1200.00', moneda: 'EUR', active: true, categoria_id: 10, subcategoria_id: 11,
  plazas_totales: null, num_modulos: null, descripcion: LARGA.slice(0, 280),
};
const FICHA = {
  ...FILA, descripcion: LARGA, presentacion_texto: 'Una presentación', objetivos_texto: 'Unos objetivos',
  modulos_texto: '<ul class="t"><li>M&oacute;dulo 1</li><li>M&oacute;dulo 2</li></ul>',
  profesores_texto: 'Luc&iacute;a Prado',
};
let ficha;

beforeEach(() => {
  vi.clearAllMocks();
  ficha = async () => ({ success: true, data: FICHA });
  api.patch.mockResolvedValue({ success: true, data: FICHA });
  api.get.mockImplementation(async (url) => {
    if (String(url).startsWith('/products?projectId=15')) return { success: true, data: [FILA] };
    if (url === '/products/1') return ficha();
    if (String(url).includes('/woocommerce/runs/current')) return { success: true, data: null };
    return { success: true, data: [] };
  });
});
afterEach(cleanup);

async function editar() {
  render(<MemoryRouter initialEntries={['/productos']}><ProductsPage /></MemoryRouter>);
  await screen.findByText('Curso de Ejemplo');
  fireEvent.click(screen.getAllByRole('button', { name: /^Editar/ })[0]);
  return screen.findByRole('dialog', { name: 'Editar Producto' });
}
const guardar = (d) => fireEvent.click(within(d).getByRole('button', { name: 'Guardar cambios' }));

describe('«Editar producto»', () => {
  it('enseña la ficha entera: las secciones y la descripción sin cortar', async () => {
    const d = await editar();
    expect(await within(d).findByLabelText('Presentación')).toHaveValue('Una presentación');
    expect(within(d).getByLabelText('Descripción')).toHaveValue(LARGA);
  });

  it('el Profesorado y los Módulos salen limpios, como en la ficha', async () => {
    const d = await editar();
    expect(await within(d).findByLabelText('Profesorado')).toHaveValue('Lucía Prado');
    expect(within(d).getByLabelText('Módulos / Temario')).toHaveValue('• Módulo 1\n• Módulo 2');
  });

  it('guardar sin tocar nada no manda nada', async () => {
    const d = await editar();
    await within(d).findByLabelText('Presentación');
    guardar(d);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('solo manda lo que se ha tocado', async () => {
    const d = await editar();
    await within(d).findByLabelText('Presentación');
    fireEvent.change(within(d).getByLabelText('Precio'), { target: { value: '1300' } });
    fireEvent.change(within(d).getByLabelText('Objetivos'), { target: { value: '' } });
    fireEvent.click(within(d).getByRole('checkbox', { name: /Sin desarrollar/ }));
    guardar(d);
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0]).toEqual(['/products/1?projectId=15', { precio: 1300, objetivos_texto: '', sin_desarrollar: true }]);
  });

  it('cambiar el enlace de pago lo guarda, y no toca lo demás', async () => {
    const url = 'https://buy.stripe.com/test_1';
    ficha = async () => ({ success: true, data: { ...FICHA, stripe_link: url } });
    const d = await editar();
    await within(d).findByLabelText('Presentación');
    fireEvent.change(within(d).getByDisplayValue(url), { target: { value: `${url}2` } });
    guardar(d);
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0][1]).toEqual({ stripe_link: `${url}2`, payment_links: [{ label: 'Pago completo', url: `${url}2`, tipo: 'completo' }] });
  });

  it('si la ficha no carga, lo dice, no deja guardar y se puede reintentar', async () => {
    ficha = async () => { throw new Error('Error interno'); };
    const d = await editar();
    expect(await within(d).findByRole('alert')).toHaveTextContent('No se pudo cargar el producto');
    expect(within(d).queryByRole('button', { name: 'Guardar cambios' })).toBeNull();
    ficha = async () => ({ success: true, data: FICHA });
    fireEvent.click(within(d).getByRole('button', { name: 'Reintentar' }));
    expect(await within(d).findByLabelText('Presentación')).toHaveValue('Una presentación');
  });

  it('mientras carga tampoco deja guardar', async () => {
    ficha = () => new Promise(() => {});
    const d = await editar();
    expect(within(d).getByRole('status')).toHaveTextContent('Cargando');
    expect(within(d).queryByRole('button', { name: 'Guardar cambios' })).toBeNull();
  });
});
