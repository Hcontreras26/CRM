// QA de la #1411, ronda 6 (teclado): la zona para subir el dossier recibía el
// foco con el tabulador, pero era role="presentation" y sin nombre: un lector
// de pantalla no decía nada. Ahora es un botón con nombre y anillo de foco.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const panel = readFileSync('src/modules/products/components/DossierPanel.tsx', 'utf8');
describe('subir el dossier con el teclado', () => {
  it('la zona es un botón con nombre', () => {
    expect(panel).toMatch(/getRootProps\(\{ role: 'button', 'aria-label': 'Subir un dossier en PDF \(/);
    expect(panel).toMatch(/focus-visible:ring-2 focus-visible:ring-ring/);
    // y el campo de archivo de debajo, que un lector de pantalla también encuentra (ronda 10)
    expect(panel).toMatch(/<input \{\.\.\.getInputProps\(\{ 'aria-label': 'Elegir el PDF del dossier' \}\)\} \/>/);
  });
});
