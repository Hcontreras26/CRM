import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * CRM#1424 (tanda 9e) · Configuración › Roles, las pestañas del rol.
 *
 * «Permisos», «Vista» y «Cambios» eran botones sueltos: la elegida solo se
 * distinguía por el color, y con un lector de pantalla no se sabía cuál estaba
 * abierta ni que fueran pestañas. Ahora son pestañas (tablist / tab con
 * aria-selected), como las de Apostillas y Consultas.
 */

const { catalogo } = await import('../../../backend/src/modules/permissions/catalogo.js')
  .then((m) => ({ catalogo: m.catalogoParaPantalla() }));
const { permisosDelRol } = await import('../../../backend/src/modules/permissions/resolver.js');

const api = vi.hoisted(() => ({
  getCatalogo: vi.fn(), getRoles: vi.fn(), getSystemDefaults: vi.fn(), getRegistro: vi.fn(async () => []),
  guardarRolFijo: vi.fn(), guardarRolAMedida: vi.fn(), crearRolAMedida: vi.fn(),
}));
vi.mock('@/modules/permissions/api/permissions.api', () => api);
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/modules/permissions/components/PestanaVista', () => ({ default: () => null }));

const { default: RolesPage } = await import('@/modules/permissions/pages/RolesPage');

beforeEach(() => {
  vi.clearAllMocks();
  api.getCatalogo.mockResolvedValue(catalogo);
  api.getSystemDefaults.mockResolvedValue({});
  api.getRoles.mockResolvedValue({ fijos: [{ clave: 'admin', nombre: 'Admin', descripcion: '', permisos: permisosDelRol('admin', []), cambiados: [], personas: 1, editable: true }], aMedida: [] });
});

describe('Roles · pestañas del rol (#1424)', () => {
  it('son pestañas y dicen cuál está abierta', async () => {
    render(<MemoryRouter><RolesPage /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'Admin' });
    expect(screen.getByRole('tablist', { name: 'Qué ver del rol' })).toBeTruthy();
    const permisos = screen.getByRole('tab', { name: 'Permisos' });
    const vista = screen.getByRole('tab', { name: 'Vista' });
    expect(permisos.getAttribute('aria-selected')).toBe('true');
    expect(vista.getAttribute('aria-selected')).toBe('false');
    fireEvent.click(vista);
    expect(screen.getByRole('tab', { name: 'Vista' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Permisos' }).getAttribute('aria-selected')).toBe('false');
  });
});
