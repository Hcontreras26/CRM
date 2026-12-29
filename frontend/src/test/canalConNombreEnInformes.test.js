import { createElement as h } from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { conNombreDeCanal } from '../modules/reports/lib/canales';
import { BreakdownCard, SampleTable } from '../modules/leads/components/AudienceResults';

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

describe('y en Audiencias', () => {
  it('en «Por canal» y en la muestra', () => {
    const { container } = render(h('div', null,
      h(BreakdownCard, { title: 'Por canal', data: { meta_whatsapp: 2 }, colors: null }),
      h(SampleTable, { sample: [{ id: 1, nombre: 'Persona Ejemplo', email: 'a@ejemplo.test', telefono: '+34600000000', estado: 'nuevo', canal: 'meta_whatsapp' }], totalCount: 1 })));
    expect(container.textContent).toContain('Meta · WhatsApp');
    expect(container.textContent).not.toMatch(/meta[_ ]whatsapp/);
  });
});
