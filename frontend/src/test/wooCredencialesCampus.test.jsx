import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * WooCommerce · guardar las credenciales. Desde el repaso de seguridad del
 * 03/11 (#218) la ruta pide el campus en la dirección (`?projectId=`), que es
 * lo que comprueba projectAccess; la pantalla lo mandaba solo en el cuerpo
 * (`project_id`) y el servidor respondía 400 «projectId requerido». No se
 * podían guardar, ni tampoco «Auto-detectar CPTs» ni probar el scraper, que
 * guardan antes.
 */

const get = vi.hoisted(() => vi.fn());
const CAMPUS = vi.hoisted(() => ({ actual: { id: 10, nombre: 'Psiko' } }));
const put = vi.hoisted(() => vi.fn());
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: CAMPUS.actual, isAllProjects: false, activeIssuerId: null, switchProject: vi.fn() }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, role: 'superadmin', roles_extra: [] }, permissions: {} }),
}));
vi.mock('@/shared/api/client', () => ({ default: { get, put, post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: WooCommercePage } = await import('@/modules/woocommerce/pages/WooCommercePage');

beforeEach(() => {
  CAMPUS.actual = { id: 10, nombre: 'Psiko' };
  get.mockReset(); put.mockReset();
  get.mockResolvedValue({ success: true, data: null });
  put.mockResolvedValue({ success: true, data: {} });
});

describe('WooCommerce · guardar las credenciales', () => {
  it('manda el campus en la dirección, que es lo que comprueba el servidor', async () => {
    render(<MemoryRouter><WooCommercePage /></MemoryRouter>);
    fireEvent.change(await screen.findByPlaceholderText('https://tu-tienda.com'), { target: { value: 'https://tienda.test' } });
    fireEvent.change(screen.getByPlaceholderText('Consumer key (ck_...)'), { target: { value: 'ck_x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(put).toHaveBeenCalled());
    const [url, cuerpo] = put.mock.calls[0];
    expect(url).toBe('/woocommerce/credentials?projectId=10');
    expect(cuerpo).toMatchObject({ store_url: 'https://tienda.test', consumer_key: 'ck_x' });
  });

  // QA de la #1409, ronda 3: al pasar a un campus sin tienda, el formulario se
  // quedaba con la dirección y la clave del campus anterior, y «Guardar»
  // conectaba esa tienda al campus nuevo.
  it('al cambiar a un campus sin tienda, el formulario se vacía', async () => {
    get.mockImplementation(async (url) => (String(url).includes('credentials?projectId=10')
      ? { success: true, data: { store_url: 'https://psiko.test', consumer_key: 'ck_psiko', source_strategy: 'wc_only' } }
      : { success: true, data: url.includes('credentials') ? null : [] }));
    const { rerender } = render(<MemoryRouter><WooCommercePage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByPlaceholderText('https://tu-tienda.com')).toHaveValue('https://psiko.test'));
    CAMPUS.actual = { id: 20, nombre: 'Fono' };
    rerender(<MemoryRouter><WooCommercePage /></MemoryRouter>);
    await waitFor(() => expect(get).toHaveBeenCalledWith('/woocommerce/credentials?projectId=20'));
    await waitFor(() => expect(screen.getByPlaceholderText('https://tu-tienda.com')).toHaveValue(''));
    expect(screen.getByPlaceholderText('Consumer key (ck_...)')).toHaveValue('');
  });
});
