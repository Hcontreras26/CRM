import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';

/*
  CRM#1263 · el «Ver recorrido» de «Cuenta de Moodle por campus» en la ficha de Usuarios
  (Diego, 01/12): para qué sirve enlazar la cuenta de Moodle.

  - Con `users.edit` el bloque trae su botón; sin él, no.
  - Cada paso señala algo que está en el bloque (los anclajes `data-recorrido`).
  - Se abre solo al pulsar, desde dentro de la ficha, y la ficha no lo cierra.
*/

const permisos = vi.hoisted(() => new Set());
const red = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 7, role: 'admin' } }) }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (k) => permisos.has(k) }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/shared/components/ui/portal', () => ({ default: ({ children }) => children }));
vi.mock('@/shared/api/client', () => ({ default: red }));
vi.mock('@/modules/permissions/api/permissions.api', () => ({
  getCatalogo: vi.fn(async () => ({ roles: [], secciones: [] })),
  getFicha: vi.fn(async () => null),
  guardarExcepciones: vi.fn(), cambiarRolAMedida: vi.fn(), vistaPreviaDeAlta: vi.fn(),
}));

const { default: UserFormDialog } = await import('@/modules/users/components/UserFormDialog');
const { RECORRIDOS_COBROS } = await import('@/shared/lib/recorridosCobros');

const barbara = { id: 4, nombre: 'Bárbara', email: 'barbara@empresa.com', role: 'admin', projects: [] };
const base = {
  user: barbara, projects: [], canResetPassword: false, canChangeEmail: false, loading: false,
  onClose: vi.fn(), onSubmit: vi.fn(), onCheckEmail: vi.fn().mockResolvedValue(null), onResetPassword: vi.fn(),
};
const campus = (extra) => ({
  project_id: 1, campus: 'ISEIE', gestionable: true, estado: 'sin_cuenta', moodle_user_id: null, cuenta: null, aviso: null, error: null,
  admin_sitio_excepcion: false, admin_sitio_excepcion_at: null, admin_sitio_excepcion_por: null, ...extra,
});
const DATOS = { aplica: true, campus: [
  campus({ project_id: 1, estado: 'enlazada', moodle_user_id: 77, cuenta: { id: 77, nombre: 'Bárbara Moodle', usuario: 'barbara.m', email: 'b@m.test', suspendido: false } }),
  campus({ project_id: 2, campus: 'ISECD', estado: 'pendiente' }),
] };
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

beforeEach(() => {
  vi.clearAllMocks();
  permisos.clear();
  permisos.add('users.edit');
  localStorage.clear();
  red.get.mockImplementation(async (url) => {
    if (url === '/users/4/moodle-campus') return { success: true, data: DATOS };
    throw Object.assign(new Error('No'), { status: 404 });
  });
});
afterEach(cleanup);

describe('CRM#1263 · «Ver recorrido» de la cuenta de Moodle en la ficha', () => {
  it('con users.edit, el botón está en el bloque y los anclajes de sus pasos también', async () => {
    render(<UserFormDialog {...base} verCuentaMoodle />);
    await screen.findByTestId('cuenta-moodle-por-campus');
    expect(screen.getByRole('button', { name: 'Ver recorrido: La cuenta de Moodle de una persona' })).toBeInTheDocument();
    // La ficha es la ventana que el recorrido explica: no lo cierra.
    expect(document.querySelector('[data-recorrido="ficha-usuario"][role="dialog"]')).not.toBeNull();
    for (const p of RECORRIDOS_COBROS['cuenta-moodle'].pasos.filter((x) => x.donde)) {
      expect(document.querySelector(p.donde), p.donde).not.toBeNull();
    }
  });

  it('sin users.edit, ni bloque ni botón', async () => {
    permisos.clear();
    render(<UserFormDialog {...base} verCuentaMoodle={false} />);
    await esperar();
    expect(screen.queryByRole('button', { name: /Ver recorrido/ })).toBeNull();
  });

  it('no se abre solo; al pulsar cuenta para qué sirve y sigue abierto con la ficha debajo', async () => {
    render(<UserFormDialog {...base} verCuentaMoodle />);
    await screen.findByTestId('cuenta-moodle-por-campus');
    await esperar();
    expect(document.getElementById('recorrido-titulo')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Ver recorrido: La cuenta de Moodle de una persona' }));
    expect(document.getElementById('recorrido-titulo')).toHaveTextContent('Para qué sirve');
    // El vigía de «otra ventana encima» corre cada 400 ms: la ficha no cuenta.
    await act(async () => { await new Promise((r) => setTimeout(r, 900)); });
    expect(document.getElementById('recorrido-titulo')).not.toBeNull();
  });
});
