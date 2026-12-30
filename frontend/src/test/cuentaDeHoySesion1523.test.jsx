import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

/*
  Hallazgo pequeño de la auditoría de botones (QA ronda 1 de CRM#1523): la cuenta
  de Hoy del menú (`cuentasDelMenu`) la publica la cola al cargarse y se quedaba
  para siempre. Al cerrar sesión, quien entraba después en ese navegador veía la
  cuenta de la persona anterior; al cambiar de campus, la del campus de antes
  hasta volver a abrir Hoy.
*/

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/shared/api/client', () => ({
  default: { get, post },
  setAccessToken: vi.fn(),
  setOnAuthFailure: vi.fn(),
}));

import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { cuentaPublicada, publicarCuenta } from '@/shared/lib/cuentasDelMenu';

const PROYECTOS = [
  { id: 1, nombre: 'Campus Uno', sociedad_emisora_id: 7 },
  { id: 2, nombre: 'Campus Dos', sociedad_emisora_id: 7 },
];

function Botones() {
  const { loading, logout, switchProject, switchIssuer } = useAuth();
  if (loading) return <p>cargando</p>;
  return (
    <>
      <button type="button" onClick={() => logout()}>salir</button>
      <button type="button" onClick={() => switchProject(2)}>campus dos</button>
      <button type="button" onClick={() => switchIssuer(7)}>empresa</button>
    </>
  );
}

beforeEach(() => {
  localStorage.clear();
  get.mockReset();
  get.mockResolvedValue({ success: true, data: { user: { id: 1, role: 'admin' }, permissions: {}, projects: PROYECTOS } });
  post.mockReset();
  post.mockResolvedValue({ success: true });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: { accessToken: 't' } }) }));
});
afterEach(() => vi.unstubAllGlobals());

describe('la cuenta de Hoy del menú no sobrevive a la sesión ni al campus', () => {
  it('cerrar sesión borra las cuentas del menú', async () => {
    render(<AuthProvider><Botones /></AuthProvider>);
    await screen.findByText('salir');
    publicarCuenta('hoy', 9);
    publicarCuenta('whatsapp', 3);
    fireEvent.click(screen.getByText('salir'));
    await waitFor(() => expect(cuentaPublicada('hoy')).toBeUndefined());
    expect(cuentaPublicada('whatsapp')).toBeUndefined();
  });

  it('cambiar de campus o de empresa borra la de Hoy (la vuelve a dar la cola)', async () => {
    render(<AuthProvider><Botones /></AuthProvider>);
    await screen.findByText('campus dos');
    publicarCuenta('hoy', 9);
    fireEvent.click(screen.getByText('campus dos'));
    expect(cuentaPublicada('hoy')).toBeUndefined();
    publicarCuenta('hoy', 4);
    fireEvent.click(screen.getByText('empresa'));
    expect(cuentaPublicada('hoy')).toBeUndefined();
  });
});
