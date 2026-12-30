// QA de la #1411, ronda 5: a 320 px, «Carga por tutora» y «Tiempos, por campus»
// se cortaban por la derecha: la rejilla no tenía columnas en el móvil y se
// ensanchaba con la tabla. Ahora es una columna que encoge y cada tabla se
// desplaza dentro de su tarjeta.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const pagina = readFileSync('src/modules/cursos-pendientes/pages/CursosPendientesPage.tsx', 'utf8');
const bloque = pagina.slice(pagina.indexOf('function SupervisionCarga'));
describe('Cursos pendientes: carga y tiempos en el móvil', () => {
  it('la rejilla es de una columna que encoge y las tarjetas se desplazan por dentro', () => {
    // Rediseño (#1441): sin tarjetas; se defiende la columna única que encoge y el desplazamiento por dentro.
    expect(bloque).toMatch(/className="grid grid-cols-1 [^"]*md:grid-cols-2"/);
    expect((bloque.match(/className="min-w-0 overflow-x-auto [^"]*"/g) || []).length).toBe(2);
  });
});
