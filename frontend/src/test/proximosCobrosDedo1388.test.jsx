import '@testing-library/jest-dom/vitest';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProximosCobros from '@/modules/clients/components/ProximosCobros';

/*
  QA de la #1406 (tanda 4, Clientes), ronda 1: a 375 px los botones de plazo de
  «Próximos cobros» (Mañana, 7 días, 30 días, Vencidas) medían 26 px de alto,
  por debajo de lo que se pulsa con el dedo sin acertar al de al lado. En el
  móvil llevan un alto mínimo de 36 px; desde `sm` vuelven a su tamaño.
*/
afterEach(cleanup);

describe('Próximos cobros · botones de plazo en el móvil (#1388)', () => {
  it('cada botón de plazo tiene alto mínimo para el dedo en el móvil', () => {
    render(<MemoryRouter><ProximosCobros cobros={[]} /></MemoryRouter>);
    for (const nombre of ['Mañana', '7 días', '30 días', 'Vencidas']) {
      const b = screen.getByRole('button', { name: nombre });
      expect(b).toHaveClass('min-h-9');
      expect(b).toHaveClass('sm:min-h-0');
    }
  });
});
