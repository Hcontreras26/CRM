// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';

/**
 * CRM#1423 (tanda 9d) · «Nuevo diploma» se abría sin el foco dentro: lo mandaba al
 * buscador de clientes, que está desactivado hasta elegir campus, y el foco se quedaba
 * en el botón de la página. Quien va con teclado o lector de pantalla no se enteraba
 * de que había una ventana abierta.
 */
vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn(async () => ({ data: [] })) }, API_BASE_URL: '', getAccessToken: () => null }));
vi.mock('@/modules/certifex/api/certifex.api', async (orig) => ({
  ...(await orig()),
  diplomasApi: { formaciones: async () => ({ data: { proyecto: { id: 5, nombre: 'ISEIH' }, motivo: null, formaciones: [] } }) },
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

  it('con un solo campus (ya elegido), el foco va al buscador de clientes', async () => {
    render(<DialogoNuevoDiploma campus={[CAMPUS[0]]} alCerrar={() => {}} alCrear={() => {}} />);
    const buscador = screen.getByRole('textbox', { name: 'Buscar cliente' });
    await waitFor(() => expect(buscador.disabled).toBe(false));
    await waitFor(() => expect(document.activeElement).toBe(buscador));
  });
});
