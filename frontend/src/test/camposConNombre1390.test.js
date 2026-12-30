// QA de la #1413, ronda 3: campos que el lector de pantalla anunciaba a secas
// («cuadro de edición», «cuadro combinado»): la etiqueta estaba al lado, pero
// sin enlazar con su campo.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
/** Cada <select …> o <input …> del archivo, con sus atributos. */
const campos = (src) => [...src.matchAll(/<(select|input)\b([^>]*?(?:=>[^>]*?)*)\/?>/g)].map((m) => ({ tipo: m[1], attrs: m[2] }));
const conNombre = (c) => /aria-label=|aria-labelledby=|\bid=/.test(c.attrs) || /type="(checkbox|radio|hidden|file)"/.test(c.attrs);

describe('cada filtro dice qué es (#1413)', () => {
  it.each([
    'modules/accounting/pages/StripePaymentsPage.tsx',
    'modules/accounting/pages/IncomePage.tsx',
    'modules/sales/pages/SalesAnalysisPage.tsx',
    'modules/sales/pages/SalesPage.tsx',
  ])('%s', (f) => {
    const src = leer(f);
    const sin = campos(src).filter((c) => !conNombre(c)).map((c) => `<${c.tipo}${c.attrs.replace(/\s+/g, ' ').slice(0, 90)}`);
    expect(sin).toEqual([]);
    // Y toda etiqueta con `htmlFor` apunta a un campo que existe.
    for (const m of src.matchAll(/htmlFor="([^"]+)"/g)) expect(src).toContain(`id="${m[1]}"`);
  });
});
