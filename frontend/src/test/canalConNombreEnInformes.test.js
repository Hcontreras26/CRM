import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { conNombreDeCanal } from '../modules/reports/lib/canales';

describe('los canales de Informes salen con su nombre', () => {
  it('traduce las claves y deja lo que no conoce', () => {
    const d = conNombreDeCanal({ otra: 1, leads_por_canal: [{ canal: 'meta_whatsapp', total: 3 }, { canal: 'meta_ads', total: 2 }, { canal: 'sin_canal', total: 1 }, { canal: 'nuevo_canal', total: 1 }] });
    expect(d.leads_por_canal.map((r) => r.canal)).toEqual(['Meta · WhatsApp', 'Meta Ads', 'Sin canal', 'nuevo_canal']);
    expect(d.leads_por_canal[0].total).toBe(3);
    expect(d.otra).toBe(1);
  });
  it('sin canales no falla', () => {
    expect(conNombreDeCanal({ leads: {} })).toEqual({ leads: {} });
  });
  it('la página lo aplica al recibir los datos', () => {
    expect(readFileSync(resolve(__dirname, '../modules/reports/pages/ReportsPage.tsx'), 'utf8')).toMatch(/setData\(conNombreDeCanal\(/);
  });
});
