import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fechaDeFactura } from '../src/modules/invoices/fecha-factura.js';

/*
  El PDF de la factura imprimía el día ANTERIOR al de la factura en un servidor
  al oeste de UTC: `new Date('2026-11-20')` es medianoche UTC, y
  `toLocaleDateString` la pasaba a la hora local. La columna es DATE y llega
  como texto: el día se lee del texto.
*/
describe('La fecha del PDF de la factura', () => {
  it('sale del texto de la columna DATE, sin moverse de día', () => {
    expect(fechaDeFactura('2026-11-20')).toBe('20/11/2026');
    expect(fechaDeFactura('2026-01-01')).toBe('1/1/2026');
    expect(fechaDeFactura('2026-12-31')).toBe('31/12/2026');
  });

  it('con la hora detrás (una marca de tiempo en texto) vale su día escrito', () => {
    expect(fechaDeFactura('2026-11-20T00:00:00.000Z')).toBe('20/11/2026');
    expect(fechaDeFactura('2026-11-20 00:00:00')).toBe('20/11/2026');
  });

  it('un Date (el «hoy» de una factura sin fecha) da su día local', () => {
    expect(fechaDeFactura(new Date(2026, 10, 20, 23, 30))).toBe('20/11/2026');
    expect(fechaDeFactura(new Date(2026, 10, 20, 0, 5))).toBe('20/11/2026');
  });

  it('sin fecha no escribe «Invalid Date»', () => {
    expect(fechaDeFactura(null)).toBe('');
    expect(fechaDeFactura('')).toBe('');
    expect(fechaDeFactura(new Date('nada'))).toBe('');
  });

  it('el PDF usa esta función en sus dos dibujos (el propio y el de plantilla)', () => {
    const fuente = readFileSync(new URL('../src/modules/invoices/invoices.service.js', import.meta.url), 'utf8');
    expect(fuente).not.toMatch(/new Date\(inv\.fecha_emision\)\.toLocaleDateString/);
    expect(fuente.match(/Fecha: \$\{fechaDeFactura\(inv\.fecha_emision\)\}/g)).toHaveLength(2);
  });
});
