// QA de la #1413, ronda 1: en el móvil, los botones de la cabecera de la ficha de
// venta, de Pagos de Stripe y de Links de pago iban en una fila que no podía
// partirse (`shrink-0`), y la página entera se desplazaba a lo ancho (152 px en
// la ficha: «Generar plan de pago» quedaba fuera de la pantalla).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const PANTALLAS = [
  'modules/accounting/pages/StripePaymentsPage.tsx',
  'modules/links-pago/pages/LinksDePagoPage.tsx',
];

// La ficha de la venta ya no lleva grupo (#1441): solo «Crear link de pago» y el «⋮», que caben siempre.
describe('los botones de la cabecera bajan de línea en el móvil (#1413)', () => {
  it.each(PANTALLAS)('%s', (f) => {
    const src = leer(f);
    const grupo = /actions=\{\s*\(?\s*<(?:span|div) className="([^"]+)"/.exec(src);
    expect(grupo, 'la cabecera lleva sus botones en un grupo').not.toBeNull();
    const clases = grupo[1].split(/\s+/);
    // En una fila desde 640 px; por debajo, parten.
    expect(clases).toContain('max-sm:flex-wrap');
    expect(clases).not.toContain('shrink-0');
    expect(clases).toContain('sm:shrink-0');
  });
});
