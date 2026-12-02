import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';

/**
 * #1271, contra la base: el `gclid` (338) y el `ttclid` (343, #1246) se
 * guardaban en `lead_utms` y solo se veían en la ficha. Ahora salen:
 *
 *   1. en la lista de prospectos (`GET /api/leads`), que es de donde sale la
 *      exportación a CSV («Clic de Google (gclid)» y «Clic de TikTok (ttclid)»);
 *   2. en `ver_prospecto` del MCP de Claude, con el mismo nombre.
 *
 * Vacíos (null) si el prospecto no los trajo.
 *
 *   cd backend && npx vitest run tests/gclidTtclidCsvMcp1271.test.js
 */

const { default: pool } = await import('../src/shared/config/db.js');
const { default: leads } = await import('../src/modules/leads/index.js');
const { errorHandler } = await import('../src/shared/middleware/errorHandler.js');
const { HERRAMIENTAS } = await import('../src/modules/mcp/mcp.tools.js');

const app = express();
app.use(express.json());
app.use(leads.prefix, leads.router);
app.use(errorHandler);
const request = supertest(app);

const MARCA = `CLD${Date.now().toString(36)}`;
const m = MARCA.toLowerCase();
const uno = async (sql, p) => (await pool.query(sql, p)).rows[0];
const ids = { leads: [] };
let P; let SUPER; let CON_LOS_DOS; let SOLO_TIKTOK; let SIN_NADA;

const como = (u) => ({ Authorization: `Bearer ${jwt.sign({ userId: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '10m' })}` });
const AMBITO = () => ({ userId: SUPER.id, rol: 'superadmin', projectIds: [P], proyectos: [{ id: P, nombre: `${MARCA} Campus` }] });
const verProspecto = (id) => HERRAMIENTAS.find((h) => h.nombre === 'ver_prospecto').ejecutar(AMBITO(), { id });

beforeAll(async () => {
  P = (await uno(`INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
    [`${MARCA} Campus`, `${m}-p`, `${MARCA}-key`])).id;
  SUPER = await uno(`INSERT INTO users (nombre, email, password_hash, role) VALUES ($1, $2, 'x', 'superadmin') RETURNING id, role`,
    [`${MARCA} Super`, `super@${m}.test`]);
  const lead = async (n, utm) => {
    const l = await uno(`INSERT INTO leads (project_id, nombre, email) VALUES ($1, $2, $3) RETURNING id`,
      [P, `${MARCA} ${n}`, `${n}@${m}.test`]);
    ids.leads.push(l.id);
    if (utm) {
      await pool.query(`INSERT INTO lead_utms (lead_id, canal_detectado, gclid, ttclid) VALUES ($1, $2, $3, $4)`,
        [l.id, utm.canal, utm.gclid ?? null, utm.ttclid ?? null]);
    }
    return l.id;
  };
  CON_LOS_DOS = await lead('dos', { canal: 'google_ads', gclid: 'Cj0KCQ-1271', ttclid: 'E.C.P.1271' });
  SOLO_TIKTOK = await lead('tiktok', { canal: 'tiktok_ads', ttclid: 'E.C.P.solo-1271' });
  SIN_NADA = await lead('nada', null);
}, 60000);

afterAll(async () => {
  await pool.query('DELETE FROM lead_utms WHERE lead_id = ANY($1::int[])', [ids.leads]);
  await pool.query('DELETE FROM lead_status_history WHERE lead_id = ANY($1::int[])', [ids.leads]).catch(() => {});
  await pool.query('DELETE FROM leads WHERE id = ANY($1::int[])', [ids.leads]);
  await pool.query('DELETE FROM users WHERE id = $1', [SUPER.id]);
  await pool.query('DELETE FROM projects WHERE id = $1', [P]);
  await pool.end();
}, 60000);

describe('la lista de prospectos (de donde sale el CSV) trae el gclid y el ttclid (#1271)', () => {
  it('con los dos, con uno y sin ninguno', async () => {
    const r = await request.get(`/api/leads?projectId=${P}&limit=50&includeConverted=true`).set(como(SUPER));
    expect(r.status).toBe(200);
    const fila = (id) => r.body.data.find((l) => l.id === id);
    expect(fila(CON_LOS_DOS)).toMatchObject({ gclid: 'Cj0KCQ-1271', ttclid: 'E.C.P.1271' });
    expect(fila(SOLO_TIKTOK)).toMatchObject({ gclid: null, ttclid: 'E.C.P.solo-1271' });
    expect(fila(SIN_NADA)).toMatchObject({ gclid: null, ttclid: null });
  });
});

describe('ver_prospecto del MCP trae el gclid y el ttclid (#1271)', () => {
  it('con el mismo nombre que en la base', async () => {
    expect(await verProspecto(CON_LOS_DOS)).toMatchObject({ canal: 'google_ads', gclid: 'Cj0KCQ-1271', ttclid: 'E.C.P.1271' });
    expect(await verProspecto(SOLO_TIKTOK)).toMatchObject({ canal: 'tiktok_ads', gclid: null, ttclid: 'E.C.P.solo-1271' });
  });

  it('sin origen, los dos vacíos', async () => {
    expect(await verProspecto(SIN_NADA)).toMatchObject({ gclid: null, ttclid: null });
  });
});
