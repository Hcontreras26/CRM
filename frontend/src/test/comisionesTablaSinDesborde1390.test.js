// QA de la #1413, ronda 4: a 768 px Comisiones se desplazaba 84 px a lo ancho.
// La cabecera «Acciones» de la tabla es `sr-only` (posición absoluta) y, como la
// caja con scroll de la tabla no era su contenedor, escapaba del recorte y
// ensanchaba la página entera.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('la tabla de Comisiones recorta también lo que solo lee el lector (#1413)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'modules/commissions/pages/CommissionsPage.tsx'), 'utf8');
  it('la caja con scroll de la tabla es `relative`', () => {
    const m = /<div className="([^"]*overflow-x-auto[^"]*)">\s*<table/.exec(src);
    expect(m).not.toBeNull();
    expect(m[1].split(/\s+/)).toContain('relative');
  });
  it('y sigue habiendo una cabecera «Acciones» para el lector de pantalla', () => {
    expect(src).toMatch(/<span className="sr-only">Acciones<\/span>/);
  });
});
