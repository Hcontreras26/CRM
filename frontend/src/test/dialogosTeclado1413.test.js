// QA de la #1413, ronda 8 (teclado): al abrir «Reglas» (Comisiones) y «Repartir
// venta» (ficha de la venta) el foco se quedaba en el botón de detrás, el
// tabulador recorría la página tapada y al cerrar el foco no volvía. Los dos
// usan ahora el diálogo común (`Dialogo`, #1441), como el resto.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

describe.each([
  ['Reglas de comisión', 'modules/commissions/components/RulesDialog.tsx'],
  ['Repartir la venta', 'modules/sales/components/DialogoRepartoVenta.tsx'],
])('%s se maneja con el teclado (#1413)', (_n, f) => {
  const src = leer(f);
  it('usa el diálogo común, que atrapa el foco, cierra con Escape y lo devuelve (#1441)', () => {
    expect(src).toContain("import Dialogo from '@/shared/components/ui/Dialogo'");
    expect(src).toMatch(/<Dialogo open onClose=/);
    expect(src).not.toMatch(/role="dialog"|fixed inset-0/);
  });
  it('no lleva su propio escuchador de Escape', () => {
    expect(src).not.toMatch(/useEscapeKey\(|function alEscape/);
  });
});
