import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

/**
 * «Configurar esta marca» (menú lateral y Prospectos) abría la configuración
 * con el campus de `/auth/me`, que no trae la tabla de países ni el color, el
 * remitente, las cuentas… La pestaña Países salía vacía y, al guardar, borraba
 * la tabla que había; General guardaba esos campos en blanco (QA de la #1355).
 * Ahora el diálogo pide el campus completo al abrirse y no deja tocar nada
 * hasta tenerlo.
 */

const auth = vi.hoisted(() => ({ refreshUser: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'superadmin' }, refreshUser: auth.refreshUser }) }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn(), put: vi.fn() }));
vi.mock('@/shared/api/client', () => ({ default: api }));

import ProjectSettingsDialog from '@/modules/settings/components/ProjectSettingsDialog';

// Lo que trae `/auth/me`: sin tabla de países ni color.
const A_MEDIAS = { id: 5, nombre: 'Psiko Aprende', slug: 'psiko', type: 'crm', modules: {} };
let enBase;

beforeEach(() => {
  enBase = { ...A_MEDIAS, theme_color: '#123456', paises_por_subdominio: { mx: 'MX', co: 'CO' } };
  for (const f of Object.values(api)) f.mockReset();
  auth.refreshUser.mockReset();
  api.get.mockImplementation(async (url) => {
    if (url === '/projects/5') return { success: true, data: { ...enBase } };
    return { success: true, data: [] };
  });
  api.patch.mockImplementation(async (url, body) => {
    enBase = { ...enBase, ...body };
    return { success: true, data: { ...enBase } };
  });
});

const prefijos = () => screen.getAllByLabelText('Prefijo del subdominio').map((i) => i.value);

describe('«Configurar esta marca» con el campus a medias', () => {
  it('la pestaña Países enseña la tabla guardada, no una vacía', async () => {
    render(<ProjectSettingsDialog project={A_MEDIAS} onClose={() => {}} initialTab="paises" />);
    await waitFor(() => expect(prefijos()).toEqual(['mx', 'co']));
    expect(api.get).toHaveBeenCalledWith('/projects/5');
  });

  it('añadir un país y guardar no borra los que había', async () => {
    render(<ProjectSettingsDialog project={A_MEDIAS} onClose={() => {}} initialTab="paises" />);
    await waitFor(() => expect(prefijos()).toEqual(['mx', 'co']));
    fireEvent.click(screen.getByRole('button', { name: '+ Perú' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar países' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(api.patch.mock.calls[0][1]).toEqual({ paises_por_subdominio: { mx: 'MX', co: 'CO', pe: 'PE' } });
  });

  it('General enseña el color guardado, no el campo en blanco', async () => {
    render(<ProjectSettingsDialog project={A_MEDIAS} onClose={() => {}} />);
    await waitFor(() => expect(screen.getAllByDisplayValue('#123456').length).toBeGreaterThan(0));
  });

  it('mientras llega el campus no se puede guardar nada', async () => {
    api.get.mockImplementation(() => new Promise(() => {}));
    render(<ProjectSettingsDialog project={A_MEDIAS} onClose={() => {}} initialTab="paises" />);
    expect(screen.getByText(/Cargando/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Guardar países' })).toBeNull();
  });

  it('si no llega, lo dice y no deja guardar', async () => {
    api.get.mockRejectedValue(new Error('sin conexión'));
    render(<ProjectSettingsDialog project={A_MEDIAS} onClose={() => {}} initialTab="paises" />);
    await waitFor(() => expect(screen.getByText(/No se ha podido cargar/)).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Guardar países' })).toBeNull();
  });

  it('tras guardar, otra pestaña y vuelta: sale lo guardado, no lo de antes', async () => {
    render(<ProjectSettingsDialog project={A_MEDIAS} onClose={() => {}} initialTab="paises" />);
    await waitFor(() => expect(prefijos()).toEqual(['mx', 'co']));
    fireEvent.click(screen.getByRole('button', { name: '+ Perú' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar países' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: /^Webhook$/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Países$/ }));
    await waitFor(() => expect(prefijos()).toEqual(['mx', 'co', 'pe']));
  });

  it('al cambiar el nombre en General, la cabecera y el menú se enteran', async () => {
    render(<ProjectSettingsDialog project={A_MEDIAS} onClose={() => {}} />);
    const campo = await screen.findByDisplayValue('Psiko Aprende');
    fireEvent.change(campo, { target: { value: 'Psiko Aprende México' } });
    fireEvent.click(screen.getByRole('button', { name: /^Guardar/ }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Configurar Psiko Aprende México' })).toBeTruthy());
    expect(auth.refreshUser).toHaveBeenCalled();
  });
});
