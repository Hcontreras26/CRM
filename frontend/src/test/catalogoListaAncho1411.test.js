// QA de la #1411, ronda 5: en la vista de lista, con un nombre de producto muy
// largo, la columna de la derecha crecía más que la pantalla y se salía (buscador,
// «Ocultar filtros» y las filas cortadas por la derecha). Una columna `1fr`
// no encoge por debajo de su contenido; `minmax(0,1fr)` sí.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const catalogo = readFileSync('src/modules/products/pages/ProductsPage.tsx', 'utf8');
describe('Catálogo en lista con nombres largos', () => {
  it('la columna de los productos puede encoger', () => {
    expect(catalogo).toContain("lg:grid-cols-[260px_minmax(0,1fr)]");
    expect(catalogo).not.toContain("lg:grid-cols-[260px_1fr]");
  });
});
