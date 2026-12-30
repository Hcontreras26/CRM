import { describe, it, expect, beforeAll, afterAll } from 'vitest';

/**
 * CRM#1388 · Clientes: el filtro «Estado de cuotas», en el servidor.
 *
 * Es el mismo filtro que ya tenía CRM-ISEIE (`installmentStatus`). En el 360 la
 * lista de Clientes solo filtraba en el navegador la página que tenía cargada:
 * con más de una página, los clientes de las demás no salían nunca.
 *
 * Cuatro personas en un campus propio:
 *   A · una venta con una cuota sin cobrar      → «pending»
 *   B · una venta con todas sus cuotas cobradas → «completed»
 *   C · una venta sin plan de cuotas            → «no_plan»
 *   D · un prospecto sin venta                  → nunca es cliente
 *
 *   npx vitest run tests/clientesEstadoCuotas1388.test.js
 */

const { default: pool } = await import('../src/shared/config/db.js');
const leadModel = await import('../src/modules/leads/lead.model.js');
const { listLeadsSchema } = await import('../src/modules/leads/lead.validation.js');

const MARCA = `CUO${Date.now().toString(36)}`;
const q = (sql, p) => pool.query(sql, p).then((r) => r.rows);
const ids = { projects: [], leads: [], conversions: [] };
let P;
const L = {};

async function persona(clave) {
  const [l] = await q(`INSERT INTO leads (project_id, nombre, email) VALUES ($1, $2, $3) RETURNING id`,
    [P, `${MARCA} ${clave}`, `${clave.toLowerCase()}@${MARCA.toLowerCase()}.test`]);
  ids.leads.push(l.id);
  L[clave] = l.id;
  return l.id;
}

async function venta(leadId, cuotas) {
  const [v] = await q(`INSERT INTO conversions (lead_id, project_id, producto_contratado, importe_total)
                       VALUES ($1, $2, 'Máster 1388', 900) RETURNING id`, [leadId, P]);
  ids.conversions.push(v.id);
  let n = 1;
  for (const cobrada of cuotas) {
    await q(`INSERT INTO conversion_installments (conversion_id, numero, importe_previsto, fecha_vencimiento, fecha_cobro)
             VALUES ($1, $2, 450, '2026-12-01', $3)`, [v.id, n++, cobrada ? '2026-12-01' : null]);
  }
}

const nombres = async (installmentStatus) => {
  const r = await leadModel.findAll({ projectId: P, page: 1, limit: 50, conConversion: true, installmentStatus });
  return r.leads.map((l) => l.id).sort((a, b) => a - b);
};
const de = (...claves) => claves.map((c) => L[c]).sort((a, b) => a - b);

beforeAll(async () => {
  const [p] = await q(`INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
    [`${MARCA} Campus`, MARCA.toLowerCase(), `${MARCA}-key`]);
  P = p.id; ids.projects.push(P);
  await venta(await persona('A'), [true, false]);
  await venta(await persona('B'), [true, true]);
  await venta(await persona('C'), []);
  await persona('D');
}, 60000);

afterAll(async () => {
  await q(`DELETE FROM conversion_installments WHERE conversion_id = ANY($1)`, [ids.conversions]);
  await q(`DELETE FROM conversions WHERE id = ANY($1)`, [ids.conversions]);
  await q(`DELETE FROM leads WHERE id = ANY($1)`, [ids.leads]);
  await q(`DELETE FROM projects WHERE id = ANY($1)`, [ids.projects]);
});

describe('Clientes · Estado de cuotas en el servidor (#1388)', () => {
  it('sin filtro salen los tres clientes, y nunca el prospecto sin venta', async () => {
    expect(await nombres(undefined)).toEqual(de('A', 'B', 'C'));
  });

  it('«pending»: solo quien tiene alguna cuota sin cobrar', async () => {
    expect(await nombres('pending')).toEqual(de('A'));
  });

  it('«completed»: tiene cuotas y están todas cobradas', async () => {
    expect(await nombres('completed')).toEqual(de('B'));
  });

  it('«no_plan»: tiene venta pero ninguna cuota', async () => {
    expect(await nombres('no_plan')).toEqual(de('C'));
  });

  it('el total de la paginación cuenta lo filtrado, no todo', async () => {
    const r = await leadModel.findAll({ projectId: P, page: 1, limit: 1, conConversion: true, installmentStatus: 'pending' });
    expect(Number(r.total)).toBe(1);
  });

  it('la validación acepta los tres valores y rechaza uno inventado', () => {
    for (const v of ['pending', 'completed', 'no_plan']) {
      expect(listLeadsSchema.safeParse({ projectId: '1', installmentStatus: v }).success).toBe(true);
    }
    expect(listLeadsSchema.safeParse({ projectId: '1', installmentStatus: 'todas' }).success).toBe(false);
  });
});
