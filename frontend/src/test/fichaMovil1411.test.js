// QA de la #1411, ronda 1: en la ficha del producto, a 375 px, la tarjeta del
// dossier dejaba el nombre en «D.» y los datos en una columna de una palabra
// (los botones no cedían sitio); y la convocatoria decía «1 ocupadas».
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const dossier = readFileSync('src/modules/products/components/DossierPanel.tsx', 'utf8');
const ficha = readFileSync('src/modules/products/pages/ProductDetailPage.tsx', 'utf8');
const form = readFileSync('src/modules/products/components/ProductFormDialog.tsx', 'utf8');

describe('ficha del producto en el móvil', () => {
  it('los botones del dossier bajan de línea antes de aplastar el nombre', () => {
    const fila = dossier.slice(dossier.indexOf('{activeDossier && ('), dossier.indexOf('{previewUrl && ('));
    expect(fila).toMatch(/className="flex flex-wrap items-center gap-3 p-4"/);
    expect(fila).toMatch(/className="flex-1 min-w-\[10rem\]"/);
  });
  it('«1 ocupada», no «1 ocupadas»', () => {
    // el servidor lo manda como texto («1»): hay que pasarlo a número
    expect(ficha).toMatch(/Number\(product\.plazas_ocupadas\) === 1 \? 'ocupada' : 'ocupadas'/);
    expect(form).toMatch(/Number\(product\.plazas_ocupadas\) === 1 \? 'ocupada' : 'ocupadas'/);
  });
});
