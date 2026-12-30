// QA de la #1413, ronda 2: lo que se pulsa en Comisiones, Ventas, Ingresos y la
// ficha de venta medía 16–20 px de alto («Pagar», «Mes anterior», «Mes actual»,
// «Volver», los enlaces a Análisis y a Ventas sin formación), y en los filtros de
// Ventas el desplegable ocupaba 19 px dentro de una caja de 36.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
/** Las clases del elemento cuyo texto (o cuyo onClick) contiene `marca`. */
function clasesDe(src, marca) {
  const i = src.indexOf(marca);
  expect(i, `no encuentro «${marca}»`).toBeGreaterThan(-1);
  const antes = src.slice(0, i);
  const m = [...antes.matchAll(/className="([^"]+)"/g)].pop();
  const despues = /className="([^"]+)"/.exec(src.slice(i, i + 260));
  return ((despues && src.slice(i, i + 260).indexOf('className') < 200 && /onClick|to=/.test(marca) ? despues[1] : m[1]) || '').split(/\s+/);
}

describe('alto para el dedo (#1413)', () => {
  const com = leer('modules/commissions/pages/CommissionsPage.tsx');
  it('Comisiones: «Mes anterior» y «Mes actual»', () => {
    expect(clasesDe(com, 'Mes anterior')).toContain('h-8');
    expect(clasesDe(com, 'Mes actual')).toContain('h-8');
  });
  it('Comisiones: «Pagar», en la tabla y en las tarjetas del móvil', () => {
    const botones = [...com.matchAll(/onClick=\{\(\) => setPagarUna\(r\)\} className="([^"]+)"/g)];
    expect(botones).toHaveLength(2);
    for (const b of botones) expect(b[1].split(/\s+/)).toContain('min-h-8');
  });
  it('Ingresos: los enlaces a «Análisis de ventas» y «Ventas sin formación»', () => {
    const src = leer('modules/accounting/pages/IncomePage.tsx');
    const enlaces = [...src.matchAll(/<Link role="menuitem" to="\/finanzas\/ventas-(?:analisis|sin-formacion)" className=\{(OPCION)\}/g)];
    expect(enlaces).toHaveLength(2);
    // Van en el «⋮», con el alto de cualquier opción del menú (32 px).
    expect(leer('shared/components/ui/MenuAcciones.tsx')).toMatch(/OPCION = 'flex h-8 /);
  });
  it('Ficha de venta: «Volver»', () => {
    // La flecha de volver es la de la cabecera común de las fichas (PageHeader): 32 px.
    expect(leer('modules/sales/pages/SaleDetailPage.tsx')).toMatch(/alVolver=\{\(\) => navigate\(-1\)\}/);
    const cabecera = leer('shared/components/ui/PageHeader.jsx');
    expect(cabecera).toMatch(/onClick=\{alVolver\}[^>]*className=\{FLECHA\}/);
    const m = /const FLECHA = '([^']+)'/.exec(cabecera);
    expect(m).not.toBeNull();
    expect(m[1].split(/\s+/)).toContain('h-8');
  });
  it('Ventas: los desplegables de los filtros ocupan toda su caja', () => {
    const src = leer('modules/sales/pages/SalesPage.tsx');
    const sel = [...src.matchAll(/className="(bg-transparent focus:outline-none max-w-\[160px\][^"]*)"/g)];
    expect(sel.length).toBeGreaterThanOrEqual(3);
    for (const s of sel) expect(s[1].split(/\s+/)).toContain('self-stretch');
  });
});
