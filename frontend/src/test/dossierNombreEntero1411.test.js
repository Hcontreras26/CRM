// QA de la #1411, ronda 10: a 375 px el nombre del dossier se corta («Dossier
// Máster Psic…») y no había forma de leerlo entero. Ahora lo dice al pasar por
// encima (title), en el activo, en el que se va a subir y en el historial.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const panel = readFileSync('src/modules/products/components/DossierPanel.tsx', 'utf8');
describe('nombre del dossier cortado', () => {
  it('cada nombre cortado lleva el nombre entero', () => {
    expect(panel).toMatch(/<p className="font-medium truncate" title=\{activeDossier\.filename_original\}>/);
    expect(panel).toMatch(/<span className="flex-1 truncate text-sm" title=\{pendingFile\.name\}>/);
    expect(panel).toMatch(/<p className="text-sm truncate" title=\{/);
  });
});
