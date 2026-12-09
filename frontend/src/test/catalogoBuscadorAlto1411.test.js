// QA de la #1411, ronda 9: el buscador de categorías del Catálogo medía 21 px
// de alto, por debajo de los 24 px mínimos para pulsarlo (en el móvil, sobre
// todo). Ahora tiene 32 px.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const catalogo = readFileSync('src/modules/products/pages/ProductsPage.tsx', 'utf8');
describe('buscador de categorías del Catálogo', () => {
  it('es lo bastante alto para pulsarlo', () => {
    const i = catalogo.indexOf('aria-label="Buscar categoría"');
    expect(catalogo.slice(i, i + 200)).toMatch(/className="h-8 flex-1 text-xs px-1 bg-transparent border-b/);
  });
});
