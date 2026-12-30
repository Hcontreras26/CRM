import { describe, it, expect } from 'vitest';
import { diaParaCsv } from '@/modules/clients/lib/csvClientes';

/*
  QA de la #1406 (tanda 4, Clientes), ronda 6: el CSV mezclaba formatos de fecha
  —«Próximo vencimiento» en 2026-12-18 y «Última compra» en 1/12/2026— y las dos
  de siempre pasaban por `new Date(...)` en la hora del navegador: un DATE en
  crudo (`2026-12-01`) se lee en UTC y al oeste de UTC salía el día anterior.
  Ahora las tres van en AAAA-MM-DD, el formato que las hojas de cálculo leen
  como fecha, y lo que trae hora se pasa al día de España.
*/
describe('CSV de Clientes · fechas (#1388)', () => {
  it('un DATE en crudo sale tal cual, sin moverse de día', () => {
    expect(diaParaCsv('2026-12-01')).toBe('2026-12-01');
  });
  it('un instante sale como el día de España', () => {
    // 23:30 UTC del 1 de diciembre son las 00:30 del 2 en Madrid
    expect(diaParaCsv('2026-12-01T23:30:00Z')).toBe('2026-12-02');
    expect(diaParaCsv('2026-07-15T10:00:00.000Z')).toBe('2026-07-15');
  });
  it('vacío o algo que no es una fecha: celda vacía', () => {
    expect(diaParaCsv(null)).toBe('');
    expect(diaParaCsv(undefined)).toBe('');
    expect(diaParaCsv('')).toBe('');
    expect(diaParaCsv('no-es-fecha')).toBe('');
  });
});
