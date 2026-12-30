import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { BUNDLES } from '../src/bundles/manifest.js';

/**
 * Cada módulo de app.js (`{ name: '…', mod: … }`) tiene que estar en algún
 * paquete del manifiesto. Si no, en cualquier instalación con installation_bundles
 * (todas las de verdad) se salta sin decir nada y sus rutas dan 404: le pasó a
 * `whatsapp-app` (CRM#1572), y sus pruebas, que montan el router a mano, no lo
 * veían.
 */
describe('los módulos de app.js están en el manifiesto de paquetes', () => {
  it('ninguno se queda fuera', () => {
    const app = fs.readFileSync(path.resolve(import.meta.dirname, '../src/app.js'), 'utf8');
    const nombres = [...app.matchAll(/\{\s*name:\s*'([^']+)',\s*mod:/g)].map((m) => m[1]);
    expect(nombres.length).toBeGreaterThan(30);
    const enPaquetes = new Set(Object.values(BUNDLES).flatMap((b) => b.modules));
    expect(nombres.filter((n) => !enPaquetes.has(n))).toEqual([]);
  });
});
