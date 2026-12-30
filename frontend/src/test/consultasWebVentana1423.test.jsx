// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  CRM#1423 (tanda 9d) · Certificaciones › Consultas de la web: la ficha de una consulta se
  abría sin ser un diálogo para el lector de pantalla y con el foco en la lista de detrás;
  el Tab seguía por la página. Ahora es un diálogo con nombre, el foco entra, Tab no sale,
  Escape cierra y el foco vuelve a la consulta.
*/
const consulta = {
  id: 1, certifexId: 501, tipo: 'centro', nombre: 'Laura Benítez', email: 'laura@academia-sur.test', telefono: null,
  organizacion: 'Academia Sur', urlCampus: null, mensaje: '¿Cómo empezamos?', idioma: 'es', estado: 'nueva',
  notaInterna: null, atendidaPor: null, recibidaEn: '2026-12-10T09:30:00Z', creadaEnCertifex: null, updatedAt: '2026-12-10T09:30:00Z',
};
vi.mock('@/shared/hooks/useToast', () => ({ toast: () => {}, useToast: () => ({ toasts: [], addListener: () => () => {} }) }));
vi.mock('@/modules/certifex/api/certifex.api', () => ({
  certifexApi: {
    listar: async () => ({ success: true, data: { filas: [consulta], total: 1, pagina: 1, limite: 50, nuevas: 1 } }),
    actualizar: vi.fn(),
  },
}));
const { default: CertifexConsultasPage } = await import('@/modules/certifex/pages/CertifexConsultasPage');
afterEach(cleanup);

describe('la ficha de una consulta de la web', () => {
  it('es un diálogo con nombre, con el foco dentro, y Escape la cierra devolviendo el foco', async () => {
    render(<MemoryRouter><CertifexConsultasPage embebida /></MemoryRouter>);
    const fila = (await screen.findByText('Academia Sur')).closest('button');
    fila.focus();
    fireEvent.click(fila);
    const dialogo = await screen.findByRole('dialog', { name: 'Academia Sur' });
    expect(dialogo.getAttribute('aria-modal')).toBe('true');
    await waitFor(() => expect(dialogo.contains(document.activeElement)).toBe(true));
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(fila));
  });
});
