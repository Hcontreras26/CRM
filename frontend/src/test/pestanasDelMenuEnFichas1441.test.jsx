import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * Rediseño #1441 · La barra de pestañas de la entrada del menú (Lista, Proceso
 * comercial, Convocatorias…) va en las pantallas de la entrada, no en la ficha de
 * una persona o de una venta: la ficha trae su vuelta y sus propias pestañas.
 */

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1 }, permissions: [] }) }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({ activeProject: { id: 1, modules: [] } }) }));
vi.mock('@/shared/components/layout/Sidebar', () => ({
  esSoloColaboraciones: () => false,
  rutaPermitida: () => true,
  pestanasDeLaRuta: () => ({
    entrada: { label: 'Prospectos' },
    pestanas: [
      { label: 'Lista', to: '/prospectos' },
      { label: 'Proceso comercial', to: '/prospectos/proceso' },
    ],
  }),
}));

const { ProveedorPestanasDelMenu, BarraDePestanasDelMenu } = await import('@/shared/components/layout/PestanasDelMenu');

function pintar(ruta) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <ProveedorPestanasDelMenu><BarraDePestanasDelMenu /></ProveedorPestanasDelMenu>
    </MemoryRouter>,
  );
}

describe('las pestañas del menú y las fichas (#1441)', () => {
  it('en una pantalla de la entrada, sí', () => {
    pintar('/prospectos/proceso');
    expect(screen.getByText('Proceso comercial')).toBeInTheDocument();
  });

  it('en la ficha de una persona, no', () => {
    pintar('/prospectos/9001');
    expect(screen.queryByText('Proceso comercial')).toBeNull();
  });
});
