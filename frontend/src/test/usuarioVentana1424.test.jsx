import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';

/*
  CRM#1424 (tanda 9e) · Configuración › Usuarios, «Crear usuario» y la ficha.

  Visto en el navegador (11/12, 1280 en claro, superadmin): la ventana tenía
  role="dialog" pero no tenía nombre. Al abrirla, el foco se quedaba en el
  botón «Crear usuario» de detrás. Con el teclado, el primer Tab salía por la
  página y no por la ventana. Al cerrar con Escape, el foco caía al principio
  de la página («Saltar al contenido»). Solo tenía useEscapeKey; ahora usa el
  hook común useModalAccesible (sin tocarlo), como las demás ventanas.
*/

vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/shared/components/ui/portal', () => ({ default: ({ children }) => children }));
vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ success: true, data: [] }), post: vi.fn() } }));
vi.mock('@/modules/permissions/api/permissions.api', () => ({
  getCatalogo: vi.fn(async () => ({ roles: [], secciones: [] })),
  getFicha: vi.fn(async () => null),
  guardarExcepciones: vi.fn(), cambiarRolAMedida: vi.fn(), vistaPreviaDeAlta: vi.fn(async () => null),
}));

const { default: UserFormDialog } = await import('@/modules/users/components/UserFormDialog');

const props = {
  user: null, projects: [], canResetPassword: false, canChangeEmail: false, loading: false,
  onClose: vi.fn(), onSubmit: vi.fn(), onCheckEmail: vi.fn().mockResolvedValue(null), onResetPassword: vi.fn(),
};
const espera = (ms = 60) => act(async () => { await new Promise((ok) => setTimeout(ok, ms)); });

let detras;
beforeEach(() => {
  vi.clearAllMocks();
  detras = document.createElement('button');
  detras.textContent = 'Crear usuario';
  document.body.appendChild(detras);
  detras.focus();
});

describe('«Crear usuario» (#1424)', () => {
  it('la ventana se llama como su título y el foco entra en ella', async () => {
    render(<UserFormDialog {...props} />);
    await espera();
    const dialogo = screen.getByRole('dialog', { name: 'Crear usuario' });
    expect(dialogo.contains(document.activeElement)).toBe(true);
  });

  it('Escape la cierra y, al irse, el foco vuelve al botón que la abrió', async () => {
    const { unmount } = render(<UserFormDialog {...props} />);
    await espera();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(props.onClose).toHaveBeenCalledTimes(1);
    unmount();
    expect(document.activeElement).toBe(detras);
  });

  it('el Tab no sale de la ventana', async () => {
    render(<UserFormDialog {...props} />);
    await espera();
    const dialogo = screen.getByRole('dialog', { name: 'Crear usuario' });
    const botones = dialogo.querySelectorAll('button:not([disabled])');
    botones[botones.length - 1].focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(dialogo.contains(document.activeElement)).toBe(true);
  });

  it('mientras guarda, Escape no la cierra a medias', async () => {
    render(<UserFormDialog {...props} loading />);
    await espera();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(props.onClose).not.toHaveBeenCalled();
  });
});
