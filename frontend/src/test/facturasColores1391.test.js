import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

/*
  Tanda 7 de unificar pantallas (#1391) · Las pantallas de Facturas pintan con
  los colores del tema (warning, success, destructive…), no con los de la paleta
  de Tailwind escritos a mano (amber-600, emerald-100…): así se ven igual en los
  dos CRM, y en el modo oscuro sin un `dark:` por cada clase.
*/

const SUELTO = /\b(?:amber|red|emerald|green|blue|yellow|orange|rose|sky|slate|gray|zinc|indigo|violet|purple|teal)-\d{2,3}\b/;
const archivos = (dir) => readdirSync(dir).flatMap((n) => {
  const ruta = join(dir, n);
  if (statSync(ruta).isDirectory()) return archivos(ruta);
  return /\.(tsx|jsx)$/.test(n) && !/\.test\./.test(n) ? [ruta] : [];
});

describe('Facturas sin colores sueltos (#1391)', () => {
  for (const modulo of ['invoices', 'factura-automatica']) {
    it(`${modulo}: ninguna clase de la paleta a mano`, () => {
      const raiz = resolve(__dirname, '..', 'modules', modulo);
      const con = archivos(raiz).flatMap((f) => readFileSync(f, 'utf8').split(/\r?\n/)
        .map((l, i) => (SUELTO.test(l) ? `${f.slice(raiz.length + 1)}:${i + 1} ${l.match(SUELTO)[0]}` : null)).filter(Boolean));
      expect(con).toEqual([]);
    });
  }
});
