// QA de la #1411, ronda 2: en la cuadrícula del Catálogo, a 1280 px, los
// nombres se cortaban en una línea («Diplomado en Ansiedad …», «Máster en
// Psicología Clí…») y no había forma de leerlos enteros.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const catalogo = readFileSync('src/modules/products/pages/ProductsPage.tsx', 'utf8');

describe('Catálogo: el nombre del producto se lee', () => {
  it('en la tarjeta ocupa hasta dos líneas y, si aun así no cabe, está entero al pasar el ratón', () => {
    expect(catalogo).toMatch(/<h3 title=\{product\.nombre\} className="font-semibold text-sm leading-tight line-clamp-2 min-w-0 flex-1">/);
  });
  it('en la lista, cortado en una línea pero entero al pasar el ratón', () => {
    expect(catalogo).toMatch(/<h3 className="truncate text-sm font-medium" title=\{product\.nombre\}>\{product\.nombre\}<\/h3>/);
  });
});
