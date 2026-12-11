import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  CRM#1424 (tanda 9e) · Campos personalizados, «Crear» con doble clic.

  Visto en el navegador (11/12): dos POST, el primero creaba el campo y el
  segundo daba error (500; el servidor ya dice 409). El botón no se paraba
  mientras guardaba. Ahora, mientras guarda, «Crear» está desactivado y dice
  «Guardando…», y un segundo clic no manda nada.
*/

vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
// Quien administra: «Configurar campos».
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (k) => k === 'field_defs.edit' || k === 'field_defs.view' }) }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({ activeProject: { id: 1115, nombre: 'Campus Capturas' } }) }));
const api = vi.hoisted(() => ({
  listFields: vi.fn().mockResolvedValue([]),
  createField: vi.fn(), updateField: vi.fn(), deleteField: vi.fn(), reorderFields: vi.fn(),
}));
vi.mock('@/modules/field-definitions/api/fields.api', () => api);

const { default: FieldDefinitionsPage } = await import('@/modules/field-definitions/pages/FieldDefinitionsPage');
const espera = (ms = 60) => act(async () => { await new Promise((ok) => setTimeout(ok, ms)); });

describe('«Crear» un campo, con doble clic (#1424)', () => {
  it('manda una sola alta y el botón se para mientras guarda', async () => {
    let acabar;
    api.createField.mockImplementation(() => new Promise((ok) => { acabar = ok; }));
    render(<MemoryRouter><FieldDefinitionsPage /></MemoryRouter>);
    await espera();
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo campo' }));
    await espera();
    fireEvent.change(screen.getByLabelText(/Etiqueta visible/), { target: { value: 'Colegio' } });

    const crear = screen.getByRole('button', { name: 'Crear' });
    fireEvent.click(crear);
    fireEvent.click(crear);
    await espera(10);
    expect(api.createField).toHaveBeenCalledTimes(1);
    const guardando = screen.getByRole('button', { name: 'Guardando…' });
    expect(guardando.disabled).toBe(true);

    await act(async () => { acabar({ id: 9 }); });
    await espera();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.createField).toHaveBeenCalledTimes(1);
  });

  it('si falla, el botón vuelve a estar disponible para reintentar', async () => {
    api.createField.mockReset();
    api.createField.mockRejectedValueOnce(Object.assign(new Error('Ya existe'), { data: { error: 'Ya existe un campo con esa clave' } }));
    render(<MemoryRouter><FieldDefinitionsPage /></MemoryRouter>);
    await espera();
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo campo' }));
    await espera();
    fireEvent.change(screen.getByLabelText(/Etiqueta visible/), { target: { value: 'Colegio' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
    await espera();
    const crear = screen.getByRole('button', { name: 'Crear' });
    expect(crear.disabled).toBe(false);
  });
});
