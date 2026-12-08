// QA de la #1413, ronda 8 (teclado): al abrir «Reglas» (Comisiones) y «Repartir
// venta» (ficha de la venta) el foco se quedaba en el botón de detrás, el
// tabulador recorría la página tapada y al cerrar el foco no volvía. Los dos
// usan ahora la pieza común `useModalAccesible`, como el resto de diálogos.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

describe.each([
  ['Reglas de comisión', 'modules/commissions/components/RulesDialog.tsx'],
  ['Repartir la venta', 'modules/sales/components/DialogoRepartoVenta.tsx'],
])('%s se maneja con el teclado (#1413)', (_n, f) => {
  const src = leer(f);
  it('usa la pieza común del modal accesible', () => {
    expect(src).toMatch(/import \{[^}]*useModalAccesible[^}]*\} from '@\/shared\/hooks\/useDialogA11y'/);
    expect(src).toMatch(/useModalAccesible\(ref, \{/);
  });
  it('el diálogo es el elemento que la pieza vigila', () => {
    expect(src).toMatch(/<div ref=\{ref\} role="dialog" aria-modal="true"/);
  });
  it('no lleva su propio escuchador de Escape', () => {
    expect(src).not.toMatch(/useEscapeKey\(|function alEscape/);
  });
});
