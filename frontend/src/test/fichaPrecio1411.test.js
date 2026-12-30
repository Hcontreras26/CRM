// QA de la #1411, ronda 5: la ficha enseñaba el precio tal cual llega
// («1200.00 EUR», «9999999.99 EUR») y el Catálogo, con formato («1.200,00 €»).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { precioDe } from '../modules/products/lib/precio';

const ficha = readFileSync('src/modules/products/pages/ProductDetailPage.tsx', 'utf8');
const catalogo = readFileSync('src/modules/products/pages/ProductsPage.tsx', 'utf8');
const sinEspacioDuro = (t) => t.replace(/\u00a0|\u202f/g, ' ');

describe('el precio de un producto, igual en la ficha y en el Catálogo', () => {
  it('con formato español y la moneda del producto', () => {
    expect(sinEspacioDuro(precioDe({ precio: '1200.00', moneda: 'EUR' }))).toBe('1.200,00 €');
    expect(sinEspacioDuro(precioDe({ precio: 9999999.99, moneda: 'EUR' }))).toBe('9.999.999,99 €');
    expect(sinEspacioDuro(precioDe({ precio: 290, moneda: 'USD' }))).toMatch(/290,00 US\$/);
    expect(precioDe({ precio: null })).toBe('—');
    expect(precioDe({ precio: 'abc' })).toBe('—');
  });
  it('la ficha y el Catálogo usan el mismo', () => {
    expect(ficha).toMatch(/value=\{precioDe\(product\)\}/);
    expect(catalogo).toMatch(/from '\.\.\/lib\/precio'/);
    expect(catalogo).not.toMatch(/function precioDe/);
  });
});
