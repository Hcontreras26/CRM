import { describe, it, expect, vi } from 'vitest';
import { render as pintar, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  CRM#1424 (tanda 9e) · Configuración › Campos personalizados, «Nuevo campo».

  Visto en el navegador (11/12, 1280 en claro): la ventana no era un diálogo.
  Sin nombre ni `role`, Escape no la cerraba y el Tab salía a la página de
  detrás. Además se pintaba dentro de la página, que lleva una animación con
  `transform`: el fondo oscuro (`fixed inset-0`) se medía desde ella y dejaba
  sin tapar una franja de 20 px arriba, con la barra y el menú a la vista.
  Igual que «Crear usuario»: en un Portal y con el hook común del teclado.
*/

vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
// Quien administra: «Configurar campos».
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (k) => k === 'field_defs.edit' || k === 'field_defs.view' }) }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({ activeProject: { id: 1115, nombre: 'Campus Capturas' } }) }));
vi.mock('@/modules/field-definitions/api/fields.api', () => ({
  listFields: vi.fn().mockResolvedValue([]),
  createField: vi.fn(), updateField: vi.fn(), deleteField: vi.fn(), reorderFields: vi.fn(),
}));

const { default: FieldDefinitionsPage } = await import('@/modules/field-definitions/pages/FieldDefinitionsPage');
const render = (ui) => pintar(<MemoryRouter>{ui}</MemoryRouter>);
const espera = (ms = 60) => act(async () => { await new Promise((ok) => setTimeout(ok, ms)); });

describe('Campos personalizados · «Nuevo campo» (#1424)', () => {
  it('es un diálogo con su nombre, fuera de la página, y Escape lo cierra devolviendo el foco', async () => {
    const { container } = render(<FieldDefinitionsPage />);
    await espera();
    const boton = screen.getByRole('button', { name: 'Nuevo campo' });
    boton.focus();
    fireEvent.click(boton);
    await espera();

    const dialogo = screen.getByRole('dialog', { name: 'Nuevo campo' });
    expect(dialogo.getAttribute('aria-modal')).toBe('true');
    // En un Portal: fuera del árbol de la página, que es lo que lleva el transform.
    expect(container.contains(dialogo)).toBe(false);
    expect(dialogo.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });
    await espera();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Nuevo campo' }));
  });

  it('el Tab no sale de la ventana', async () => {
    render(<FieldDefinitionsPage />);
    await espera();
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo campo' }));
    await espera();
    const dialogo = screen.getByRole('dialog', { name: 'Nuevo campo' });
    const ultimo = screen.getByRole('button', { name: 'Crear' });
    ultimo.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(dialogo.contains(document.activeElement)).toBe(true);
  });
});
