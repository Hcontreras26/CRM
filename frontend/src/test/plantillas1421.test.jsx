import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { emailTemplatesApi } from '@/modules/email-templates/api/templates.api';
import { MemoryRouter } from 'react-router-dom';

/*
  Plantillas de correo, tanda 9b (CRM#1421).

  - Una plantilla «De la casa» es común a todos los campus: se ve, se
    previsualiza y se edita, pero no se ofrece borrarla (el servidor responde
    409: borrarla dejaría sin ella a todos).
  - Borrar pregunta con la ventana de confirmar del CRM, no con la del
    navegador (en ISEIE ya era así).
  - Las ventanas de editar y de vista previa son ventanas de verdad: se
    anuncian, el foco entra (en el nombre, al editar) y vuelve al cerrar, y
    Escape las cierra; como el resto de ventanas del CRM.
  - «Eliminar» pide el permiso de BORRAR (`email_templates.delete`), que es el
    que pide el servidor; antes bastaba con el de editar.
*/

const permisos = vi.hoisted(() => ({ actuales: {} }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { role: 'admin' }, permissions: permisos.actuales }),
}));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({ activeProject: { id: 1 } }) }));

const { PLANTILLAS } = vi.hoisted(() => ({
  PLANTILLAS: [
    { id: 1, project_id: null, name: 'Avisar tutor · comisiones del mes', subject: 'Tus comisiones', body_html: '<p>x</p>', description: null, active: true },
    { id: 2, project_id: 1, name: 'Bienvenida del campus', subject: 'Hola', body_html: '<p>y</p>', description: null, active: true },
  ],
}));
vi.mock('@/modules/email-templates/api/templates.api', () => ({
  emailTemplatesApi: {
    list: vi.fn(async () => ({ success: true, data: PLANTILLAS })),
    variables: vi.fn(async () => ({ success: true, data: [] })),
    create: vi.fn(), update: vi.fn(), remove: vi.fn(async () => ({ success: true })),
    render: vi.fn(async () => ({ success: true, data: { subject: 'Hola Ana', body_html: '<p>Bienvenida</p>' } })),
  },
}));

import EmailTemplatesPage from '@/modules/email-templates/pages/EmailTemplatesPage';

const TODOS = { 'email_templates.view': true, 'email_templates.create': true, 'email_templates.edit': true, 'email_templates.delete': true };

async function tarjeta(nombre) {
  render(<MemoryRouter><EmailTemplatesPage /></MemoryRouter>);
  const titulo = await screen.findByRole('heading', { name: nombre });
  return within(titulo.closest('article'));
}

describe('Plantillas, tanda 9b (#1421)', () => {
  beforeEach(() => { vi.clearAllMocks(); permisos.actuales = { ...TODOS }; });

  it('una plantilla «De la casa» se previsualiza y se edita con su permiso, pero no se ofrece borrarla', async () => {
    permisos.actuales = { ...TODOS, 'email_templates.comunes': true };
    const t = await tarjeta('Avisar tutor · comisiones del mes');
    expect(t.getByRole('button', { name: /Vista previa/ })).toBeTruthy();
    expect(t.getByRole('button', { name: /Editar/ })).toBeTruthy();
    expect(t.queryByRole('button', { name: /Eliminar/ })).toBeNull();
  });

  // Revisión de Diego (14/12): guardar una común cambia la de todos los campus.
  it('sin el permiso de las comunes, una «De la casa» no ofrece «Editar»; la del campus sí', async () => {
    const comun = await tarjeta('Avisar tutor · comisiones del mes');
    expect(comun.getByRole('button', { name: /Vista previa/ })).toBeTruthy();
    expect(comun.queryByRole('button', { name: /Editar/ })).toBeNull();
    const delCampus = within(screen.getByRole('heading', { name: 'Bienvenida del campus' }).closest('article'));
    expect(delCampus.getByRole('button', { name: /Editar/ })).toBeTruthy();
  });

  it('al editar una común, la ventana avisa de que es de todos los campus', async () => {
    permisos.actuales = { ...TODOS, 'email_templates.comunes': true };
    const t = await tarjeta('Avisar tutor · comisiones del mes');
    fireEvent.click(t.getByRole('button', { name: /Editar/ }));
    const ventana = await screen.findByRole('dialog', { name: /Editar plantilla/ });
    expect(within(ventana).getByRole('note').textContent).toMatch(/Es común a todos los campus/);
  });

  it('al editar una del campus, no sale ese aviso', async () => {
    const t = await tarjeta('Bienvenida del campus');
    fireEvent.click(t.getByRole('button', { name: /Editar/ }));
    const ventana = await screen.findByRole('dialog', { name: /Editar plantilla/ });
    expect(within(ventana).queryByRole('note')).toBeNull();
  });

  it('una del campus sí se puede borrar', async () => {
    const t = await tarjeta('Bienvenida del campus');
    expect(t.getByRole('button', { name: /Eliminar/ })).toBeTruthy();
  });

  it('sin el permiso de borrar no sale «Eliminar», aunque se pueda editar', async () => {
    permisos.actuales = { ...TODOS, 'email_templates.delete': false };
    const t = await tarjeta('Bienvenida del campus');
    expect(t.getByRole('button', { name: /Editar/ })).toBeTruthy();
    expect(t.queryByRole('button', { name: /Eliminar/ })).toBeNull();
  });

  it('borrar pregunta con la ventana del CRM, no con la del navegador', async () => {
    const nativo = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const t = await tarjeta('Bienvenida del campus');
    fireEvent.click(t.getByRole('button', { name: /Eliminar/ }));
    const ventana = await screen.findByRole('dialog', { name: 'Eliminar plantilla' });
    expect(nativo).not.toHaveBeenCalled();
    expect(within(ventana).getByText(/Bienvenida del campus/)).toBeTruthy();
    expect(emailTemplatesApi.remove).not.toHaveBeenCalled();
    fireEvent.click(within(ventana).getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(emailTemplatesApi.remove).toHaveBeenCalledWith(2, 1));
    nativo.mockRestore();
  });

  it('cancelar no borra nada', async () => {
    const t = await tarjeta('Bienvenida del campus');
    fireEvent.click(t.getByRole('button', { name: /Eliminar/ }));
    const ventana = await screen.findByRole('dialog', { name: 'Eliminar plantilla' });
    fireEvent.click(within(ventana).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Eliminar plantilla' })).toBeNull());
    expect(emailTemplatesApi.remove).not.toHaveBeenCalled();
  });

  it('la ventana de editar se anuncia, el foco entra en el nombre y Escape la cierra', async () => {
    render(<MemoryRouter><EmailTemplatesPage /></MemoryRouter>);
    const nueva = await screen.findByRole('button', { name: /Nueva plantilla/ });
    nueva.focus();
    fireEvent.click(nueva);
    await screen.findByRole('dialog', { name: 'Nueva plantilla' });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/^Nombre interno/)));
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nueva plantilla' })).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Nueva plantilla/ }));
  });

  it('la vista previa se anuncia con su asunto y Escape la cierra', async () => {
    const t = await tarjeta('Bienvenida del campus');
    fireEvent.click(t.getByRole('button', { name: /Vista previa/ }));
    await screen.findByRole('dialog', { name: 'Hola Ana' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Hola Ana' })).toBeNull());
  });
});
