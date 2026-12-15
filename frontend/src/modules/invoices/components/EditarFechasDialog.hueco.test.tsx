// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

/*
  15/12/2026, en producción: la 2026/0149 (14/12) se quería con fecha 10/12. El
  diálogo «Cambiar fecha» proponía mover cinco facturas anteriores al 10/12,
  cuando en la serie había un HUECO, la 0143, entre la 0142 (09/12) y la 0144
  (11/12), donde el 10/12 cabe sin tocar nada más. Ahora ofrece ese hueco.
*/

const patch = vi.fn();
const get = vi.fn();
vi.mock('@/shared/api/client', () => ({
  default: { patch: (...a: unknown[]) => patch(...a), get: (...a: unknown[]) => get(...a) },
}));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: EditarFechasDialog } = await import('./EditarFechasDialog');

const FACTURA = {
  id: 659, codigo: '2026/0149', ano: 2026, numero: 149, fecha_emision: '2026-12-14', fecha_pago: '2026-12-10',
  cliente_nombre: 'Cliente de prueba', cliente_nif: 'B00000000', cliente_email: null, total: 100, iva_pct: 21,
  estado: 'pagada' as const, sent_at: null, tipo: 'normal' as const,
};
const MARGEN = { desde: { codigo: 'R-2026/0148', fecha: '2026-12-14' }, hasta: null };
const HUECO_0143 = { numero: 143, codigo: '2026/0143', desde: '2026-12-09', hasta: '2026-12-11' };

beforeEach(() => {
  patch.mockReset(); get.mockReset();
  get.mockResolvedValue({ success: true, data: { ...FACTURA, margen_fecha: MARGEN, huecos_serie: [HUECO_0143] } });
});
afterEach(() => { cleanup(); });

describe('15/12 · «Cambiar fecha» ofrece el hueco donde la fecha cabe', () => {
  it('con un hueco que encaja: lo ofrece, y no la oferta de mover las anteriores', async () => {
    render(<EditarFechasDialog invoice={FACTURA} onClose={vi.fn()} onSaved={vi.fn()} />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText('Fecha de emisión'), { target: { value: '2026-12-10' } });
    expect(await screen.findByTestId('usar-hueco')).toHaveTextContent('Usar la 2026/0143 con fecha 10/12/2026');
    expect(screen.queryByText(/te diremos qué facturas anteriores habría que mover/)).toBeNull();
  });

  it('al usarlo, número y fecha en una sola llamada a «corregir»', async () => {
    patch.mockResolvedValue({ success: true, data: { ...FACTURA, numero: 143, codigo: '2026/0143', fecha_emision: '2026-12-10' } });
    const onSaved = vi.fn();
    render(<EditarFechasDialog invoice={FACTURA} onClose={vi.fn()} onSaved={onSaved} />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText('Fecha de emisión'), { target: { value: '2026-12-10' } });
    fireEvent.click(await screen.findByTestId('usar-hueco'));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenCalledWith('/invoices/659/corregir', { numero: 143, fechaEmision: '2026-12-10' });
  });

  it('sin hueco donde quepa, como antes: se ofrece mover las anteriores', async () => {
    get.mockResolvedValue({ success: true, data: { ...FACTURA, margen_fecha: MARGEN, huecos_serie: [] } });
    render(<EditarFechasDialog invoice={FACTURA} onClose={vi.fn()} onSaved={vi.fn()} />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    fireEvent.change(screen.getByLabelText('Fecha de emisión'), { target: { value: '2026-12-10' } });
    expect(await screen.findByText(/te diremos qué facturas anteriores habría que mover/)).toBeInTheDocument();
    expect(screen.queryByTestId('usar-hueco')).toBeNull();
  });
});
