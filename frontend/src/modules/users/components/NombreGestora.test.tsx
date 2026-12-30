// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';

/*
  NombreGestora (CRM#1401/#1431): nombre normal salvo que la persona ya no
  trabaje en la empresa, caso en el que se pinta en gris con un tooltip — sin
  ocultarlo ni tocar a quién pertenece la venta/prospecto.
*/

const get = vi.fn();
vi.mock('@/shared/api/client', () => ({
  default: { get: (...a: unknown[]) => get(...a) },
}));

beforeEach(() => {
  vi.resetModules();
  get.mockReset();
});
afterEach(() => cleanup());

describe('NombreGestora', () => {
  it('nombre normal cuando el id no está en la lista de bajas', async () => {
    get.mockResolvedValue({ success: true, data: [99] });
    const { default: NombreGestora } = await import('./NombreGestora');
    render(<NombreGestora id={42} nombre="Gestora Activa" />);
    const el = await screen.findByText('Gestora Activa');
    await waitFor(() => expect(get).toHaveBeenCalledWith('/users/ya-no-trabajan'));
    expect(el).not.toHaveAttribute('title');
  });

  it('en gris, con tooltip, cuando el id está en la lista', async () => {
    get.mockResolvedValue({ success: true, data: [42] });
    const { default: NombreGestora } = await import('./NombreGestora');
    render(<NombreGestora id={42} nombre="Gestora De Baja" />);
    const el = await waitFor(() => screen.getByText('Gestora De Baja'));
    expect(el).toHaveAttribute('title', 'Ya no trabaja aquí');
    expect(el.className).toContain('text-muted-foreground');
  });

  it('sin nombre no pinta nada', async () => {
    get.mockResolvedValue({ success: true, data: [] });
    const { default: NombreGestora } = await import('./NombreGestora');
    const { container } = render(<NombreGestora id={42} nombre={null} />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('varios componentes montados a la vez piden la lista una sola vez', async () => {
    get.mockResolvedValue({ success: true, data: [1] });
    const { default: NombreGestora } = await import('./NombreGestora');
    render(<>
      <NombreGestora id={1} nombre="Uno" />
      <NombreGestora id={2} nombre="Dos" />
      <NombreGestora id={3} nombre="Tres" />
    </>);
    await screen.findByText('Uno');
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
  });
});