import { describe, it, expect } from 'vitest';
import { getLeadExportColumns } from '@/modules/leads/lib/leadFormat';

/*
  #1271 · El gclid y el ttclid en la exportación a CSV de la lista de
  prospectos (y en el informe de Reportes, que usa las mismas columnas).
  Vacíos si el prospecto no los trajo.
*/

const columna = (key) => getLeadExportColumns().find((c) => c.key === key);

describe('exportar prospectos: el clic de Google y el de TikTok (#1271)', () => {
  it('dos columnas con su nombre en castellano, detrás de «Origen»', () => {
    expect(columna('gclid')?.label).toBe('Clic de Google (gclid)');
    expect(columna('ttclid')?.label).toBe('Clic de TikTok (ttclid)');
    const claves = getLeadExportColumns().map((c) => c.key);
    expect(claves.indexOf('gclid')).toBe(claves.indexOf('origen') + 1);
    expect(claves.indexOf('ttclid')).toBe(claves.indexOf('origen') + 2);
  });

  it('con el valor, o vacías', () => {
    const lead = { gclid: 'Cj0KCQ-1271', ttclid: 'E.C.P.1271' };
    expect(columna('gclid').value(lead)).toBe('Cj0KCQ-1271');
    expect(columna('ttclid').value(lead)).toBe('E.C.P.1271');
    expect(columna('gclid').value({ gclid: null })).toBe('');
    expect(columna('ttclid').value({})).toBe('');
  });
});
