import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

/*
  #79 punto 3: la cabecera de Ventas, pintada de verdad.

  Sin el submenú de Finanzas, «Análisis de ventas» y «Sin formación» (#41) se
  alcanzan desde sus enlaces junto a los filtros (#1390; antes, botones de la cabecera). Y el menú «Nueva venta», ahora en la
  cabecera, se cierra al pulsar fuera (en la cabecera, una capa `fixed` quedaba encerrada por el
  `backdrop-blur` del Topbar y el resto de la pantalla no lo cerraba).
*/

// La pantalla pide datos al arrancar: se quedan esperando, que para la
// cabecera da igual.
vi.mock('@/shared/api/client', () => ({ default: { get: () => new Promise(() => {}), post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'admin' } }) }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({
    activeProject: { id: 1, nombre: 'Campus de prueba' }, activeIssuer: null, activeIssuerId: null,
    projects: [{ id: 1, nombre: 'Campus de prueba' }], switchProject: vi.fn(), switchIssuer: vi.fn(),
  }),
}));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));

const { default: IncomePage } = await import('@/modules/accounting/pages/IncomePage');

function abrir(ruta) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/finanzas/ventas" element={<IncomePage title="Ventas" />} />
        <Route path="/finanzas/ingresos" element={<IncomePage />} />
        <Route path="/finanzas/ventas-analisis" element={<p>pantalla de análisis</p>} />
        <Route path="/finanzas/ventas-sin-formacion" element={<p>ventas sin formación</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('la cabecera de Ventas (#79 punto 3)', () => {
  it('en Ventas se ve «Análisis de ventas» y lleva a Análisis de ventas', () => {
    abrir('/finanzas/ventas');
    // En el «⋮» de la cabecera: a la vista solo queda «Nueva venta».
    const vistas = screen.getByRole('menu', { name: 'Otras vistas de las ventas' });
    fireEvent.click(within(vistas).getByRole('menuitem', { name: 'Análisis de ventas' }));
    expect(screen.getByText('pantalla de análisis')).toBeInTheDocument();
  });

  it('en Ventas se ve «Ventas sin formación» y lleva a esa pantalla (#41)', () => {
    abrir('/finanzas/ventas');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Ventas sin formación' }));
    expect(screen.getByText('ventas sin formación')).toBeInTheDocument();
  });

  it('el menú «Nueva venta» se cierra al pulsar fuera', () => {
    abrir('/finanzas/ventas');
    fireEvent.click(screen.getByRole('button', { name: /Nueva venta/ }));
    expect(screen.getByRole('menu', { name: 'Nueva venta' })).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu', { name: 'Nueva venta' })).toBeNull();
  });

  it('y pulsar dentro del menú no lo cierra antes de tiempo', () => {
    abrir('/finanzas/ventas');
    fireEvent.click(screen.getByRole('button', { name: /Nueva venta/ }));
    fireEvent.mouseDown(screen.getByRole('menu', { name: 'Nueva venta' }));
    expect(screen.getByRole('menu', { name: 'Nueva venta' })).toBeInTheDocument();
  });
});
