import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

/**
 * #1248 · Reportes › Canales: «IA» y «Otros» se abren y enseñan qué hay
 * dentro (la web de la que llegó, el canal guardado), con las mismas columnas.
 */

const get = vi.hoisted(() => vi.fn());
vi.mock('@/shared/api/client', () => ({ default: { get } }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({ activeProject: { id: 3 }, activeIssuerId: null }) }));
vi.mock('@/shared/components/DetalleMetricaDialog', () => ({ default: () => null }));

const { default: RankingsPanel } = await import('@/shared/components/RankingsPanel');

const fila = (canal, nombre, leads, vendido, extra = {}) => ({
  canal, nombre, leads, leads_convertidos: 0, tasa_conversion: 0, ventas: vendido ? 1 : 0, clientes: vendido ? 1 : 0,
  vendido, cobrado: vendido, pct_prospectos: 0, ...extra,
});
const CANALES = [
  fila('ia', 'IA', 3, 500, {
    desglose_por: 'web',
    desglose: [
      { clave: 'chatgpt.com', leads: 2, ventas: 1, vendido: 500, cobrado: 500, pct_prospectos: 33.3 },
      { clave: '', leads: 1, ventas: 0, vendido: 0, cobrado: 0, pct_prospectos: 16.7 },
    ],
  }),
  fila('otros', 'Otros', 2, 200, {
    desglose_por: 'canal',
    desglose: [{ clave: 'tiktok_ads', leads: 2, ventas: 1, vendido: 200, cobrado: 200, pct_prospectos: 33.3 }],
  }),
  fila('pago_meta', 'Pago Meta', 1, 0),
];

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async (url) => ({ success: true, data: url.startsWith('/informes/canales') ? CANALES : [] }));
});

async function abrirCanales() {
  render(<RankingsPanel from="2026-10-01" to="2026-10-31" />);
  fireEvent.click(screen.getByRole('button', { name: 'Canales' }));
  await screen.findByRole('button', { name: 'Abrir IA' });
}

describe('Canales: abrir «IA» y «Otros» (#1248)', () => {
  it('cerradas al llegar; «IA» se abre y enseña sus webs con sus cifras', async () => {
    await abrirCanales();
    expect(screen.queryByText('chatgpt.com')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir IA' }));
    const fila = screen.getByText('chatgpt.com').closest('tr');
    expect(within(fila).getByText('2')).toBeTruthy();
    expect(fila.textContent).toMatch(/500,00/);
    expect(screen.getByText('Sin web de origen')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cerrar IA' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('«Otros» enseña el canal con su nombre, no la clave', async () => {
    await abrirCanales();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir Otros' }));
    expect(screen.getByText('TikTok (anuncio)')).toBeTruthy();
    expect(screen.queryByText('tiktok_ads')).toBeNull();
  });

  it('se vuelve a cerrar, y las demás categorías no tienen botón', async () => {
    await abrirCanales();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir IA' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar IA' }));
    expect(screen.queryByText('chatgpt.com')).toBeNull();
    expect(screen.queryByRole('button', { name: /Pago Meta/ })).toBeNull();
    expect(screen.getByText('Pago Meta')).toBeTruthy();
  });
});
