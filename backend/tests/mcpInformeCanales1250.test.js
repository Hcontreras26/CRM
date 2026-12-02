import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';

/**
 * #1250 · El informe «canales» de Reportes (#48) en la herramienta `informe`
 * del MCP de Claude, contra la base: da lo MISMO que `GET /api/informes/canales`
 * para el mismo campus y periodo, y a una gestora, solo lo suyo, como la pantalla.
 *
 *   npx vitest run tests/mcpInformeCanales1250.test.js
 */

const { default: pool } = await import('../src/shared/config/db.js');
const { errorHandler } = await import('../src/shared/middleware/errorHandler.js');
const { default: reports } = await import('../src/modules/reports/index.js');
const { HERRAMIENTAS, INFORMES } = await import('../src/modules/mcp/mcp.tools.js');
const { construirAmbito } = await import('../src/modules/mcp/mcp.acceso.js');

const app = express();
app.use(express.json());
app.use(reports.prefix, reports.router);
app.use(errorHandler);
const request = supertest(app);

const MARCA = `MCC${Date.now().toString(36)}`;
const m = MARCA.toLowerCase();
const q = (sql, p) => pool.query(sql, p).then((r) => r.rows);
const ids = { leads: [], conversions: [], users: [] };
let P; let ADMIN; let GESTORA;
const DESDE = '2026-10-01';
const HASTA = '2026-10-31';

const informe = HERRAMIENTAS.find((h) => h.nombre === 'informe');
const como = (u) => ({ Authorization: `Bearer ${jwt.sign({ userId: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '10m' })}` });
const ambitoDe = (u) => construirAmbito({ id: u.id, role: u.role, active: true, roles_extra: [] }, [{ id: P, nombre: `${MARCA} campus`, sociedad_id: null }], []);

async function lead(nombre, origen, responsable = null) {
  const [l] = await q(
    `INSERT INTO leads (project_id, nombre, created_at, fecha_solicitud, responsable_id) VALUES ($1, $2, '2026-10-10', '2026-10-10', $3) RETURNING id`,
    [P, `${MARCA} ${nombre}`, responsable]);
  ids.leads.push(l.id);
  if (origen) {
    await q(`INSERT INTO lead_utms (lead_id, canal_detectado, utm_source, referrer) VALUES ($1, $2, $3, $4)`,
      [l.id, origen.canal, origen.utm_source ?? null, origen.referrer ?? null]);
  }
  return l.id;
}
async function venta(leadId, total, cobrado) {
  const [c] = await q(
    `INSERT INTO conversions (lead_id, project_id, producto_contratado, importe_total, importe_pagado, fecha_conversion)
     VALUES ($1, $2, 'x', $3, $3, '2026-10-12') RETURNING id`, [leadId, P, total]);
  ids.conversions.push(c.id);
  if (cobrado) await q(`INSERT INTO conversion_payments (conversion_id, importe, fecha) VALUES ($1, $2, '2026-10-12')`, [c.id, cobrado]);
}

beforeAll(async () => {
  P = (await q(`INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
    [`${MARCA} campus`, `${m}-p`, `${MARCA}-key`]))[0].id;
  const persona = async (n, role) => {
    const [u] = await q(`INSERT INTO users (nombre, email, password_hash, role) VALUES ($1, $2, 'x', $3) RETURNING id, role`,
      [`${MARCA} ${n}`, `${n}@${m}.test`, role]);
    ids.users.push(u.id);
    await q('INSERT INTO user_projects (user_id, project_id) VALUES ($1, $2)', [u.id, P]);
    return u;
  };
  ADMIN = await persona('admin', 'admin');
  GESTORA = await persona('gestora', 'gestor');

  const a = await lead('meta', { canal: 'meta_ads', utm_source: 'fb' }, GESTORA.id);
  await venta(a, 1000, 600);
  const b = await lead('ia', { canal: 'chatgpt_ia', referrer: 'https://chatgpt.com/' });
  await venta(b, 500, 500);
  await lead('tiktok', { canal: 'tiktok_ads' }, GESTORA.id);
  await lead('sin-origen', null);
}, 60000);

afterAll(async () => {
  await q('DELETE FROM conversion_payments WHERE conversion_id = ANY($1::int[])', [ids.conversions]);
  await q('DELETE FROM conversions WHERE id = ANY($1::int[])', [ids.conversions]);
  await q('DELETE FROM lead_utms WHERE lead_id = ANY($1::int[])', [ids.leads]);
  await q('DELETE FROM leads WHERE id = ANY($1::int[])', [ids.leads]);
  await q('DELETE FROM user_projects WHERE user_id = ANY($1::int[])', [ids.users]);
  await q('DELETE FROM users WHERE id = ANY($1::int[])', [ids.users]);
  await q('DELETE FROM projects WHERE id = $1', [P]);
  await pool.end();
}, 60000);

const porCanal = (filas) => Object.fromEntries(filas.map((f) => [f.canal, f]));

describe('el tipo «canales» del informe del MCP (#1250)', () => {
  it('existe, sin soloAdmin (la pantalla la ve cada uno con lo suyo), y explica «sin origen»', () => {
    expect(INFORMES.canales).toBeTruthy();
    expect(INFORMES.canales.soloAdmin).toBeFalsy();
    expect(INFORMES.canales.descripcion).toMatch(/sin_origen.*no se reparte/);
    expect(informe.descripcion).toContain('canales (');
  });

  it('da lo mismo que GET /api/informes/canales para el mismo campus y periodo', async () => {
    const pantalla = await request.get(`/api/informes/canales?projectId=${P}&from=${DESDE}&to=${HASTA}`).set(como(ADMIN));
    expect(pantalla.status).toBe(200);
    const mcp = await informe.ejecutar(ambitoDe(ADMIN), { tipo: 'canales', proyecto_id: P, desde: DESDE, hasta: HASTA });
    expect(mcp).toMatchObject({ informe: 'canales', campus: [P], desde: DESDE, hasta: HASTA });
    expect(porCanal(mcp.datos)).toEqual(porCanal(pantalla.body.data));
    expect(porCanal(mcp.datos).pago_meta).toMatchObject({ leads: 1, ventas: 1, vendido: 1000, cobrado: 600 });
    expect(porCanal(mcp.datos).sin_origen).toMatchObject({ leads: 1, pct_prospectos: 25 });
  });

  it('a una gestora, solo lo suyo, igual que su pantalla', async () => {
    const pantalla = await request.get(`/api/informes/canales?projectId=${P}&from=${DESDE}&to=${HASTA}`).set(como(GESTORA));
    expect(pantalla.status).toBe(200);
    const mcp = await informe.ejecutar(ambitoDe(GESTORA), { tipo: 'canales', proyecto_id: P, desde: DESDE, hasta: HASTA });
    expect(porCanal(mcp.datos)).toEqual(porCanal(pantalla.body.data));
    expect(mcp.datos.map((f) => f.canal).sort()).toEqual(['otros', 'pago_meta']);
  });
});
