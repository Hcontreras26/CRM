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
const put = vi.hoisted(() => vi.fn());
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 10, nombre: 'Psiko' }, isAllProjects: false, activeIssuerId: null, switchProject: vi.fn() }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, role: 'superadmin', roles_extra: [] }, permissions: {} }),
}));
vi.mock('@/shared/api/client', () => ({ default: { get, put, post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: WooCommercePage } = await import('@/modules/woocommerce/pages/WooCommercePage');

beforeEach(() => {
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
});
