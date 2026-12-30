import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

/**
 * CRM#1420, QA ronda 5 · Los guardados de preferencias van en cola.
 *
 * Cada clic en «Mi vista» manda la lista entera. Si el primero tardaba y llegaba
 * después del segundo, lo pisaba: en pantalla, Clientes y WhatsApp escondidos;
 * en la base, solo Clientes. Ahora el segundo no sale hasta que vuelve el primero.
 */

const red = vi.hoisted(() => ({ enviados: [], soltar: [] }));
vi.mock('@/shared/api/client', () => ({
  default: {
    get: vi.fn(async () => ({ success: true, data: {} })),
    patch: vi.fn((url, body) => {
      red.enviados.push(body.hidden_sidebar_items);
      return new Promise((ok, mal) => red.soltar.push({ ok, mal }));
    }),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 5 } }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { usePreferences } = await import('@/modules/preferences/hooks/usePreferences');

beforeEach(() => { red.enviados = []; red.soltar = []; });

describe('usePreferences: un guardado detrás de otro (#1420)', () => {
  it('el segundo no sale hasta que vuelve el primero, y llegan en orden', async () => {
    const { result } = renderHook(() => usePreferences(null));
    await waitFor(() => expect(result.current.loading).toBe(false));

    let p1; let p2;
    act(() => { p1 = result.current.update({ hidden_sidebar_items: ['clients'] }); });
    act(() => { p2 = result.current.update({ hidden_sidebar_items: ['clients', 'whatsapp'] }); });
    await waitFor(() => expect(red.enviados).toHaveLength(1));
    expect(red.enviados[0]).toEqual(['clients']);

    await act(async () => { red.soltar[0].ok({}); await p1; });
    await waitFor(() => expect(red.enviados).toHaveLength(2));
    expect(red.enviados[1]).toEqual(['clients', 'whatsapp']);
    await act(async () => { red.soltar[1].ok({}); await p2; });
    expect(result.current.preferences.hidden_sidebar_items).toEqual(['clients', 'whatsapp']);
  });

  it('si uno falla, se devuelve lo suyo y el siguiente sale igual', async () => {
    const { result } = renderHook(() => usePreferences(null));
    await waitFor(() => expect(result.current.loading).toBe(false));

    let p1; let p2;
    act(() => { p1 = result.current.update({ table_density: 'compact' }); });
    act(() => { p2 = result.current.update({ hidden_sidebar_items: ['clients'] }); });
    await waitFor(() => expect(red.soltar).toHaveLength(1));
    await act(async () => { red.soltar[0].mal(new Error('502')); expect(await p1).toBe(false); });
    await waitFor(() => expect(red.soltar).toHaveLength(2));
    await act(async () => { red.soltar[1].ok({}); expect(await p2).toBe(true); });
    expect(result.current.preferences.table_density).toBe('comfortable');
    expect(result.current.preferences.hidden_sidebar_items).toEqual(['clients']);
  });
});
