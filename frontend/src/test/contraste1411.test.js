// QA de la #1411, ronda 7 (contraste, modo claro): varios textos quedaban entre
// 4,1 y 4,47:1, por debajo de 4,5:1. El rojo de «retrasado» sobre la fila
// rosada, el cian del elegido sobre su fondo cian y los contadores. Se usan las
// parejas del tema pensadas para fondos suaves.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const leer = (p) => readFileSync(p, 'utf8');
const catalogo = leer('src/modules/products/pages/ProductsPage.tsx');
const arbolCatalogo = leer('src/modules/product-categories/components/ArbolDeCategorias.tsx');
const arbol = leer('src/modules/product-categories/pages/CategoriesTreePage.tsx');
const dirs = ['src/modules/cursos-pendientes/pages', 'src/modules/cursos-pendientes/components'];
const pendientes = dirs.flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.tsx')).map((f) => [f, leer(`${d}/${f}`)]));

describe('contraste en Productos (modo claro)', () => {
  it('lo elegido en el Catálogo no usa el fondo cian al 15 %', () => {
    expect(catalogo).not.toMatch(/bg-primary\/15 text-primary/);
    expect(arbolCatalogo).not.toMatch(/bg-primary\/15 text-primary/);
    // el contador de «Todas», elegido, va en el color del texto, no en gris
    expect(catalogo).toMatch(/!selectedCat \? '' : 'text-muted-foreground'/);
  });
  it('el contador del árbol no es cian sobre cian', () => {
    expect(arbol).not.toMatch(/bg-primary\/10 text-primary font-mono/);
  });
  it('en Cursos pendientes, el rojo de texto es el oscuro de los fondos suaves', () => {
    for (const [f, s] of pendientes) expect(s.match(/text-destructive(?![-\w/])/g), f).toBeNull();
    expect(leer('src/modules/cursos-pendientes/pages/CursosPendientesPage.tsx')).not.toMatch(/en_desarrollo: 'bg-primary\/10 text-primary'/);
  });
});
