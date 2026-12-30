// QA de la #1411, ronda 5: en la ficha, a 375 y 320 px, un SKU largo o una
// modalidad de una sola palabra larga sacaban la página 131–186 px por la
// derecha. Ahora parten la palabra donde haga falta.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const ficha = readFileSync('src/modules/products/pages/ProductDetailPage.tsx', 'utf8');
describe('ficha con palabras muy largas', () => {
  it('el SKU y el nombre parten la palabra', () => {
    expect(ficha).toMatch(/<span className="\[overflow-wrap:anywhere\]">SKU: \{product\.sku\}<\/span>/);
    expect(ficha).toMatch(/<p className="mb-1 font-semibold \[overflow-wrap:anywhere\] lg:hidden">\{product\.nombre\}/);
  });
  it('los datos (precio, horas, modalidad…) no se salen de la pantalla', () => {
    const pill = ficha.slice(ficha.indexOf('function MetaPill'), ficha.indexOf('function MetaPill') + 600);
    expect(pill).toMatch(/max-w-full min-w-0/);
    expect(pill).toMatch(/<span className="min-w-0 font-semibold \[overflow-wrap:anywhere\]">/);
  });
});
