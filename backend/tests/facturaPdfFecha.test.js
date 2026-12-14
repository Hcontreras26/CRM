import { describe, it, expect, afterEach } from 'vitest';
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

/*
  QA (#1443). Lo mismo, pero en la zona horaria que sea: Node relee `TZ` cuando
  cambia, así que aquí se prueba el servidor en Caracas, en Madrid, en UTC y en
  los dos extremos del mapa (UTC−11 y UTC+14), con todos los días de cinco años.
*/
const ZONAS = ['UTC', 'Europe/Madrid', 'America/Caracas', 'America/Mexico_City', 'America/Bogota', 'Pacific/Pago_Pago', 'Pacific/Kiritimati', 'Asia/Kolkata'];
const dos = (n) => String(n).padStart(2, '0');
function* todosLosDias(desde = 2024, hasta = 2028) {
  for (let a = desde; a <= hasta; a++) for (let m = 1; m <= 12; m++) {
    const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
    for (let d = 1; d <= dias; d++) yield [a, m, d];
  }
}
const comoAntes = (texto) => new Date(texto).toLocaleDateString('es-ES');

describe('La fecha del PDF, con el servidor en cualquier zona horaria', () => {
  const zonaDeLaPrueba = process.env.TZ;
  afterEach(() => { if (zonaDeLaPrueba === undefined) delete process.env.TZ; else process.env.TZ = zonaDeLaPrueba; });

  it.each(ZONAS)('en %s, cada día de 2024 a 2028 sale con su día (bisiestos incluidos)', (zona) => {
    process.env.TZ = zona;
    let n = 0;
    for (const [a, m, d] of todosLosDias()) {
      const texto = `${a}-${dos(m)}-${dos(d)}`;
      if (fechaDeFactura(texto) !== `${d}/${m}/${a}`) throw new Error(`${zona}: ${texto} sale «${fechaDeFactura(texto)}»`);
      n++;
    }
    expect(n).toBe(366 + 365 + 365 + 365 + 366);
    expect(fechaDeFactura('2024-02-29')).toBe('29/2/2024');
    expect(fechaDeFactura('2028-02-29')).toBe('29/2/2028');
  });

  it('el fallo de antes, a la vista: al oeste de UTC el día salía movido; con la función, no', () => {
    for (const zona of ['America/Caracas', 'America/Mexico_City', 'America/Bogota', 'Pacific/Pago_Pago']) {
      process.env.TZ = zona;
      expect(comoAntes('2026-11-20')).toBe('19/11/2026');
      expect(comoAntes('2026-01-01')).toBe('31/12/2025'); // cambiaba hasta de año
      expect(fechaDeFactura('2026-11-20')).toBe('20/11/2026');
      expect(fechaDeFactura('2026-01-01')).toBe('1/1/2026');
    }
  });

  it('donde ya salía bien (UTC y España) el texto es idéntico al de antes: mismo formato, sin ceros delante', () => {
    for (const zona of ['UTC', 'Europe/Madrid']) {
      process.env.TZ = zona;
      for (const [a, m, d] of todosLosDias(2025, 2027)) {
        const texto = `${a}-${dos(m)}-${dos(d)}`;
        if (fechaDeFactura(texto) !== comoAntes(texto)) throw new Error(`${zona}: ${texto} era «${comoAntes(texto)}» y ahora «${fechaDeFactura(texto)}»`);
      }
    }
  });

  it('los cambios de hora de España (marzo y octubre) no mueven el día', () => {
    process.env.TZ = 'Europe/Madrid';
    for (const t of ['2026-03-28', '2026-03-29', '2026-03-30', '2026-10-24', '2026-10-25', '2026-10-26']) {
      const [a, m, d] = t.split('-').map(Number);
      expect(fechaDeFactura(t)).toBe(`${d}/${m}/${a}`);
    }
  });

  it('lo que no es una fecha no rompe el PDF ni escribe «Invalid Date»', () => {
    for (const raro of [undefined, null, '', 0, 'sin fecha', '20/11/2026', {}, [], NaN]) {
      const r = fechaDeFactura(raro);
      expect(typeof r).toBe('string');
      expect(r).not.toMatch(/Invalid|NaN|undefined|null|object/);
    }
    expect(fechaDeFactura('20/11/2026')).toBe('20/11/2026');
  });
});

