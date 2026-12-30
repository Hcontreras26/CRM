// QA de la #1413, ronda 6 (datos extremos): un nombre de 90 letras o un correo sin
// espacios se cortaban con «…» en las tarjetas del móvil, donde no hay ratón que
// enseñe el resto; y a 320 px los botones de la cabecera de Comisiones se salían
// 13 px de la pantalla.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

describe('los datos largos se leen enteros en el móvil (#1413)', () => {
  it('Comisiones: el nombre de la tarjeta parte en vez de cortarse', () => {
    const src = leer('modules/commissions/pages/CommissionsPage.tsx');
    expect(src).toMatch(/className="font-(semibold|medium) break-words">\{r\.lead_nombre\}/);
    expect(src).not.toMatch(/truncate">\{r\.(lead_nombre|product_nombre)/);
  });
  it('Comisiones: los botones de la cabecera bajan de línea', () => {
    const src = leer('modules/commissions/pages/CommissionsPage.tsx');
    const grupo = /actions=\{\s*\(?\s*<div className="([^"]+)"/.exec(src);
    expect(grupo[1].split(/\s+/)).toContain('max-sm:flex-wrap');
  });
  it('Ingresos: el cliente de la tarjeta parte en vez de cortarse', () => {
    const src = leer('modules/accounting/pages/IncomePage.tsx');
    expect(src).not.toMatch(/font-semibold truncate">\{r\.cliente/);
    expect(src).toMatch(/break-words">\{r\.cliente/);
  });
  it('Ficha de la venta: el correo se parte, no se corta', () => {
    const src = leer('modules/sales/pages/SaleDetailPage.tsx');
    expect(src).not.toMatch(/truncate">\{venta\.lead_email/);
    expect(src).toMatch(/break-all[^"]*">\{venta\.lead_email/);
  });
  it('Comisiones: un importe de siete cifras cabe en su tarjeta y no se pega al porcentaje', () => {
    const src = leer('modules/commissions/pages/CommissionsPage.tsx');
    // La cifra de la tarjeta puede partir; antes se cortaba y perdía el «€».
    // Desde el rediseño la cifra es la de la franja (CifraFranja), que parte igual.
    expect(src).toMatch(/<CifraFranja titulo=\{label\}/);
    expect(leer('shared/components/ui/FranjaCifras.tsx')).toMatch(/text-xl font-semibold[^']*\[overflow-wrap:anywhere\]/);
    // Base y Comisión se llevan el ancho; el % solo el suyo.
    expect(src).toMatch(/grid grid-cols-\[1fr_auto_1fr\] gap-3 text-sm/);
  });
});
