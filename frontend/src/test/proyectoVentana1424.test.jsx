import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';

/*
  CRM#1424 (tanda 9e) · Configuración › Proyectos, «Configurar» un campus.

  Visto en el navegador (11/12, superadmin, 1280 en claro): la ventana
  «Configurar Campus Capturas» se anunciaba como diálogo, pero el foco se
  quedaba en el botón «Configurar» de detrás. Con dos Tab se iba a los
  botones «Configurar» de las otras tarjetas. Tenía solo useEscapeKey; ahora
  usa el hook común useModalAccesible (sin tocarlo).
*/

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'superadmin' }, refreshUser: vi.fn() }) }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn(), put: vi.fn() }));
vi.mock('@/shared/api/client', () => ({ default: api }));

const { default: ProjectSettingsDialog } = await import('@/modules/settings/components/ProjectSettingsDialog');
const CAMPUS = { id: 5, nombre: 'Psiko Aprende', slug: 'psiko', type: 'crm', modules: {} };
const espera = (ms = 60) => act(async () => { await new Promise((ok) => setTimeout(ok, ms)); });

let detras;
beforeEach(() => {
  api.get.mockReset();
  api.get.mockImplementation(async (url) => (url === '/projects/5' ? { success: true, data: { ...CAMPUS } } : { success: true, data: [] }));
  detras = document.createElement('button');
  detras.textContent = 'Configurar';
  document.body.appendChild(detras);
  detras.focus();
});

describe('«Configurar» un campus (#1424)', () => {
  it('al abrir, el foco entra en la ventana', async () => {
    render(<ProjectSettingsDialog project={CAMPUS} onClose={vi.fn()} />);
    await espera();
    const dialogo = screen.getByRole('dialog', { name: 'Configurar Psiko Aprende' });
    expect(dialogo.contains(document.activeElement)).toBe(true);
  });

  it('el Tab no sale de la ventana', async () => {
    render(<ProjectSettingsDialog project={CAMPUS} onClose={vi.fn()} />);
    await espera();
    const dialogo = screen.getByRole('dialog', { name: 'Configurar Psiko Aprende' });
    const botones = dialogo.querySelectorAll('button:not([disabled])');
    botones[botones.length - 1].focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(dialogo.contains(document.activeElement)).toBe(true);
  });

  it('Escape la cierra y el foco vuelve al botón de detrás', async () => {
    const onClose = vi.fn();
    const { unmount } = render(<ProjectSettingsDialog project={CAMPUS} onClose={onClose} />);
    await espera();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    expect(document.activeElement).toBe(detras);
  });
});
