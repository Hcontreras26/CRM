// QA de la #1411, ronda 2: en el Árbol de categorías, crear, editar y borrar
// solo aparecían al pasar el ratón (en el móvil y con el teclado no se veían),
// medían 22 px y se llamaban «Editar» o «Borrar» sin decir qué; la flecha de
// plegar no tenía nombre y medía 16 px (11 px en el árbol del Catálogo).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const pagina = readFileSync('src/modules/product-categories/pages/CategoriesTreePage.tsx', 'utf8');
const catalogo = readFileSync('src/modules/product-categories/components/ArbolDeCategorias.tsx', 'utf8');

describe('Árbol de categorías: acciones de cada categoría', () => {
  it('se ven en el móvil y al llegar con el teclado, no solo con el ratón', () => {
    expect(pagina).toMatch(/sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100/);
    expect(pagina).not.toMatch(/"ml-auto flex items-center gap-1 opacity-0 group-hover/);
  });
  it('dicen sobre qué categoría actúan y miden 32 px', () => {
    for (const n of ['Crear subcategoría en ${node.nombre}', 'Editar ${node.nombre}', 'Borrar ${node.nombre}']) expect(pagina).toContain(`aria-label={\`${n}\`}`);
    expect((pagina.match(/inline-flex h-8 w-8 items-center justify-center rounded/g) || []).length).toBe(3);
  });
  it('la flecha de plegar tiene nombre, dice si está abierta y mide 24 px; sin hijas no es un botón', () => {
    for (const f of [pagina, catalogo]) {
      expect(f).toMatch(/aria-expanded=\{open\}/);
      expect(f).toMatch(/inline-flex h-6 w-6 flex-shrink-0 items-center justify-center/);
    }
    expect(pagina).toMatch(/aria-label=\{open \? `Plegar \$\{node\.nombre\}` : `Desplegar \$\{node\.nombre\}`\}/);
  });
  it('en el móvil los botones bajan de línea antes que cortar el nombre, y el subtítulo no habla del ratón', () => {
    expect(pagina).toMatch(/className="group flex flex-wrap items-center gap-x-2 gap-y-1 py-2/);
    expect(pagina).toMatch(/<span className="min-w-\[8rem\] flex-1 font-medium truncate">\{node\.nombre\}<\/span>/);
    expect(pagina).not.toMatch(/Pasa el ratón/);
  });
});
