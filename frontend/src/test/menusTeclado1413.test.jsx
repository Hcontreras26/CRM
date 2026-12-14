// QA de la #1413, ronda 8 (teclado): el menú «Nueva venta» de Ingresos no se
// cerraba con Escape y no tenía nombre; y al cerrar con Escape el de «Importar»
// (Pagos de Stripe), el foco no volvía a su botón.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

describe('menús de la tanda con el teclado (#1413)', () => {
  it('Ingresos · «Nueva venta»: Escape lo cierra, devuelve el foco, y el menú tiene nombre', () => {
    const src = leer('modules/accounting/pages/IncomePage.tsx');
    const efecto = /if \(!menuVenta\) return undefined;[\s\S]*?\}, \[menuVenta\]\);/.exec(src)?.[0] || '';
    expect(efecto).toMatch(/e\.key [!=]== 'Escape'/);
    expect(efecto).toMatch(/\.focus\(\)/);
    expect(src).toMatch(/role="menu" aria-label="Nueva venta"/);
  });
  it('Pagos de Stripe · «Importar»: al cerrar con Escape el foco vuelve al botón', () => {
    const src = leer('modules/accounting/pages/StripePaymentsPage.tsx');
    const efecto = /if \(!menuImportar\) return undefined;[\s\S]*?\}, \[menuImportar\]\);/.exec(src)?.[0] || '';
    expect(efecto).toMatch(/e\.key [!=]== 'Escape'/);
    expect(efecto).toMatch(/\.focus\(\)/);
  });
});
