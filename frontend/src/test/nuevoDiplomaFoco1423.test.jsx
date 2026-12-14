// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor, act } from '@testing-library/react';

/**
 * CRM#1423 (tanda 9d) · «Nuevo diploma» se abría sin el foco dentro: lo mandaba al
 * buscador de clientes, que está desactivado hasta elegir campus, y el foco se quedaba
 * en el botón de la página. Quien va con teclado o lector de pantalla no se enteraba
 * de que había una ventana abierta.
 */
vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn(async () => ({ data: [] })) }, API_BASE_URL: '', getAccessToken: () => null }));
// El catálogo del campus llega cuando la prueba lo suelta: mientras, el buscador está desactivado.
const catalogo = vi.hoisted(() => ({ soltar: null }));
vi.mock('@/modules/certifex/api/certifex.api', async (orig) => ({
  ...(await orig()),
  diplomasApi: {
    formaciones: () => new Promise((ok) => { catalogo.soltar = () => ok({ data: { proyecto: { id: 5, nombre: 'ISEIH' }, motivo: null, formaciones: [] } }); }),
  },
}));
const { DialogoNuevoDiploma } = await import('@/modules/certifex/pages/CertifexDiplomasPage');

afterEach(cleanup);
const CAMPUS = [{ codigo: 'A', nombre: 'Campus A' }, { codigo: 'B', nombre: 'Campus B' }];

describe('«Nuevo diploma», al abrir', () => {
  it('sin campus elegido, el foco entra en el campo Campus', async () => {
    render(<DialogoNuevoDiploma campus={CAMPUS} alCerrar={() => {}} alCrear={() => {}} />);
    const dialogo = screen.getByRole('dialog', { name: 'Nuevo diploma' });
    await waitFor(() => expect(dialogo.contains(document.activeElement)).toBe(true));
    expect(document.activeElement.id).toBe('nuevo-diploma-campus');
    expect(document.activeElement.getAttribute('aria-label')).toBe('Campus');
  });

  it('con un solo campus (ya elegido): dentro mientras carga, y al buscador cuando se activa', async () => {
    render(<DialogoNuevoDiploma campus={[CAMPUS[0]]} alCerrar={() => {}} alCrear={() => {}} />);
    const dialogo = screen.getByRole('dialog', { name: 'Nuevo diploma' });
    const buscador = screen.getByRole('textbox', { name: 'Buscar cliente' });
    await new Promise((r) => setTimeout(r, 100));
    expect(buscador.disabled).toBe(true);
    expect(dialogo.contains(document.activeElement)).toBe(true);
    await act(async () => { catalogo.soltar(); });
    await waitFor(() => expect(buscador.disabled).toBe(false));
    await waitFor(() => expect(document.activeElement).toBe(buscador));
  });

  it('si ya se movió del campo Campus mientras cargaba, no se le quita el foco', async () => {
    render(<DialogoNuevoDiploma campus={[CAMPUS[0]]} alCerrar={() => {}} alCrear={() => {}} />);
    await new Promise((r) => setTimeout(r, 100));
    const cerrar = screen.getByRole('button', { name: 'Cerrar' });
    cerrar.focus();
    await act(async () => { catalogo.soltar(); });
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Buscar cliente' }).disabled).toBe(false));
    expect(document.activeElement).toBe(cerrar);
  });
});
