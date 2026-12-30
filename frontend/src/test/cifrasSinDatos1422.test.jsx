import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * CRM#1422 (tanda 9c) · Si no llega un dato, su cifra no sale: un 0 inventado
 * se lee como un dato. Con `/leads/today` caído, «Prospectos nuevos» decía
 * «0 este mes · 0 hoy» y la alerta «0 Sin actividad»; las tarjetas de dinero
 * ya hacían esto (si falla, no salen y el resto sí).
 */

vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 1 }, activeIssuerId: null }),
}));
// El rediseño (#1441) mira si quien entra ve cobros: aquí, sin ese permiso.
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => false, llevaEquipo: false }) }));
vi.mock('@/shared/api/client', () => ({
  default: { get: vi.fn(async () => { throw new Error('sin red'); }) },
}));

const { default: CifrasDeHoy } = await import('@/shared/components/dashboard/CifrasDeHoy');

const pintar = (props) => render(<MemoryRouter><CifrasDeHoy {...props} /></MemoryRouter>);

describe('las cifras de hoy sin algún dato', () => {
  it('sin `today`, ni «Prospectos nuevos» ni «sin actividad»; «sin gestora» sí', async () => {
    const { container } = pintar({ stats: { sin_asignar: 3 }, today: null });
    await waitFor(() => expect(container.textContent).toMatch(/Sin gestora/));
    expect(container.textContent).not.toMatch(/Prospectos nuevos/);
    expect(container.textContent).not.toMatch(/Sin actividad/);
    expect(screen.getByText('Sin gestora').closest('button').textContent).toMatch(/3/);
  });

  it('sin `stats`, «sin gestora» no sale y lo de `today` sí', async () => {
    const { container } = pintar({ stats: null, today: { nuevos_mes: 7, nuevos_hoy: 1, inactivos: 4 } });
    await waitFor(() => expect(container.textContent).toMatch(/Prospectos nuevos/));
    expect(container.textContent).not.toMatch(/Sin gestora/);
    expect(screen.getByText('Sin actividad').closest('button').textContent).toMatch(/4/);
  });

  it('sin ninguno de los dos, no queda la columna de alertas vacía', async () => {
    const { container } = pintar({ stats: null, today: null });
    await waitFor(() => expect(container.querySelector('[aria-label="Las cifras de hoy"]')).toBeTruthy());
    expect(container.querySelector('[data-recorrido="hoy-alertas"]')).toBeNull();
  });
});
