import { describe, it, expect, beforeAll, afterAll } from 'vitest';

/**
 * CRM#1388 · Clientes: el filtro «Estado de pago», en el servidor.
 *
 * Antes lo aplicaba el navegador sobre la página que tenía cargada: con más de
 * una página, los clientes de las demás no salían nunca. Ahora lo hace el
 * servidor, con las mismas sumas que la lista (importe_total e importe_pagado de
 * todas sus ventas) y las mismas reglas que tenía el navegador:
 *
 *   PAGADO   · 900 facturado, 900 cobrado                    → «pagado»
 *   PARCIAL  · 900 facturado, 300 cobrado                    → «parcial»
 *   NADA     · 900 facturado, 0 cobrado                      → «sin_pagar»
 *   CERO     · una venta de 0 €                              → «sin_ventas»
 *   DOS      · dos ventas: 500 cobrada entera y 400 sin nada → «parcial» (suma las dos)
 *
 *   npx vitest run tests/clientesEstadoPago1388.test.js
 */

const { default: pool } = await import('../src/shared/config/db.js');
const leadModel = await import('../src/modules/leads/lead.model.js');
const { listLeadsSchema } = await import('../src/modules/leads/lead.validation.js');

const MARCA = `PAG${Date.now().toString(36)}`;
const q = (sql, p) => pool.query(sql, p).then((r) => r.rows);
const ids = { projects: [], leads: [], conversions: [] };
let P;
const L = {};

async function cliente(clave, ventas) {
  const [l] = await q(`INSERT INTO leads (project_id, nombre, email) VALUES ($1, $2, $3) RETURNING id`,
    [P, `${MARCA} ${clave}`, `${clave.toLowerCase()}@${MARCA.toLowerCase()}.test`]);
  ids.leads.push(l.id);
  L[clave] = l.id;
  for (const [total, pagado] of ventas) {
    const [v] = await q(`INSERT INTO conversions (lead_id, project_id, producto_contratado, importe_total, importe_pagado)
                         VALUES ($1, $2, 'Máster 1388', $3, $4) RETURNING id`, [l.id, P, total, pagado]);
    ids.conversions.push(v.id);
  }
}

const quienes = async (estadoPago) => {
  const r = await leadModel.findAll({ projectId: P, page: 1, limit: 50, conConversion: true, estadoPago });
  return r.leads.map((l) => l.id).sort((a, b) => a - b);
};
const de = (...claves) => claves.map((c) => L[c]).sort((a, b) => a - b);

beforeAll(async () => {
  const [p] = await q(`INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
    [`${MARCA} Campus`, MARCA.toLowerCase(), `${MARCA}-key`]);
  P = p.id; ids.projects.push(P);
  await cliente('PAGADO', [[900, 900]]);
  await cliente('PARCIAL', [[900, 300]]);
  await cliente('NADA', [[900, 0]]);
  await cliente('CERO', [[0, 0]]);
  await cliente('DOS', [[500, 500], [400, 0]]);
}, 60000);

afterAll(async () => {
  await q(`DELETE FROM conversions WHERE id = ANY($1)`, [ids.conversions]);
  await q(`DELETE FROM leads WHERE id = ANY($1)`, [ids.leads]);
  await q(`DELETE FROM projects WHERE id = ANY($1)`, [ids.projects]);
});

describe('Clientes · Estado de pago en el servidor (#1388)', () => {
  it('los importes quedan como se han puesto (nada los recalcula por detrás)', async () => {
    const [r] = await q(`SELECT SUM(importe_pagado)::int AS cobrado FROM conversions WHERE lead_id = $1`, [L.DOS]);
    expect(r.cobrado).toBe(500);
  });

  it('sin filtro salen los cinco', async () => {
    expect(await quienes(undefined)).toEqual(de('PAGADO', 'PARCIAL', 'NADA', 'CERO', 'DOS'));
  });

  it('«pagado»: lo cobrado llega a lo facturado', async () => {
    expect(await quienes('pagado')).toEqual(de('PAGADO'));
  });

  it('«parcial»: algo cobrado y no todo, sumando todas sus ventas', async () => {
    expect(await quienes('parcial')).toEqual(de('PARCIAL', 'DOS'));
  });

  it('«sin_pagar»: facturado y nada cobrado', async () => {
    expect(await quienes('sin_pagar')).toEqual(de('NADA'));
  });

  it('«sin_ventas»: lo facturado es 0', async () => {
    expect(await quienes('sin_ventas')).toEqual(de('CERO'));
  });

  it('se puede juntar con el de cuotas: ninguno de estos tiene cuotas', async () => {
    const r = await leadModel.findAll({ projectId: P, page: 1, limit: 50, conConversion: true, estadoPago: 'parcial', installmentStatus: 'no_plan' });
    expect(r.leads.map((l) => l.id).sort((a, b) => a - b)).toEqual(de('PARCIAL', 'DOS'));
  });

  it('el total de la paginación cuenta lo filtrado', async () => {
    const r = await leadModel.findAll({ projectId: P, page: 1, limit: 1, conConversion: true, estadoPago: 'parcial' });
    expect(Number(r.total)).toBe(2);
    expect(r.leads).toHaveLength(1);
  });

  it('la validación acepta los cuatro valores y rechaza uno inventado', () => {
    for (const v of ['pagado', 'parcial', 'sin_pagar', 'sin_ventas']) {
      expect(listLeadsSchema.safeParse({ projectId: '1', estadoPago: v }).success).toBe(true);
    }
    expect(listLeadsSchema.safeParse({ projectId: '1', estadoPago: 'todo' }).success).toBe(false);
  });
});
