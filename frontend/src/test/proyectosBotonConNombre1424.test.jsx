import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';

/*
  CRM#1424 (tanda 9e) · Configuración › Proyectos.

  Cada tarjeta lleva su botón «Configurar». Visto en el navegador (11/12):
  todos se llamaban igual, «Configurar», y con un lector de pantalla o la
  lista de botones no se sabía de qué campus era cada uno (la tarjeta no es
  un botón; el nombre del campus está fuera de él). Ahora cada uno lleva el
  suyo: «Configurar Psiko Aprende».
*/

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'superadmin' }, refreshUser: vi.fn() }) }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/shared/api/client', () => ({
  default: {
    get: vi.fn(async () => ({ success: true, data: [
      { id: 5, nombre: 'Psiko Aprende', slug: 'psiko', type: 'crm', active: true, modules: {} },
      { id: 6, nombre: 'Fono Aprende', slug: 'fono', type: 'crm', active: true, modules: {} },
    ] })),
    post: vi.fn(), patch: vi.fn(), delete: vi.fn(),
  },
}));

const { default: ProjectsTab } = await import('@/modules/settings/components/settings/ProjectsTab');

describe('Proyectos · el botón de cada tarjeta (#1424)', () => {
  it('cada «Configurar» dice de qué campus es', async () => {
    render(<ProjectsTab />);
    await act(async () => { await new Promise((ok) => setTimeout(ok, 40)); });
    expect(screen.getByRole('button', { name: 'Configurar Psiko Aprende' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Configurar Fono Aprende' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Configurar' })).toBeNull();
  });
});
