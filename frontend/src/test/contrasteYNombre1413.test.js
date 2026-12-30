// QA de la #1413, ronda 9 (otro perfil, tema claro y oscuro):
// - a 1280 px la barra de arriba corta el nombre del cliente («Jorge P…») y el
//   curso: la ficha de la venta los enseña enteros en «Datos de la venta»;
// - en Ventas, «antes 0 €» y las asesoras de cada cliente iban al 70 % del gris
//   (2,7:1 y 2,8:1 sobre blanco; el mínimo es 4,5:1);
// - los números 1, 2, 3 de «Cómo funciona» (Comisiones) quedaban en 4,17:1.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

describe('se lee todo (#1413)', () => {
  it('la ficha de la venta dice el cliente y el programa enteros, no solo en la barra', () => {
    const src = leer('modules/sales/pages/SaleDetailPage.tsx');
    const tarjeta = src.slice(src.indexOf('Datos de la venta'), src.indexOf('<FechaInicioEditable'));
    expect(tarjeta).toMatch(/>Cliente<\/span>/);
    expect(tarjeta).toMatch(/>Programa<\/span>/);
    expect(tarjeta).toMatch(/break-words[^>]*>\{venta\.lead_nombre/);
  });
  it('Ventas: los textos pequeños no van al 70 % del gris', () => {
    expect(leer('modules/sales/components/EvolucionVentas.jsx')).not.toMatch(/text-\[1[01]px\] text-muted-foreground\/70/);
    // La leyenda de la gráfica, en el color del texto y no en el de cada línea.
    expect(leer('modules/sales/components/EvolucionVentas.jsx')).toMatch(/<Legend[\s\S]{0,120}formatter=/);
    expect(leer('modules/sales/components/ClientesVentas.jsx')).not.toMatch(/text-\[10px\] text-muted-foreground\/70/);
  });
  it('Comisiones: los números de «Cómo funciona» tienen contraste', () => {
    const src = leer('modules/commissions/pages/CommissionsPage.tsx');
    expect(src).not.toMatch(/bg-primary\/15 text-primary text-\[10px\]/);
  });
});
