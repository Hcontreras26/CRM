import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';

/**
 * Google Ads en Integraciones del campus (revisión de Diego en la PR #1145) y
 * la app de Google del CRM desde la pantalla (CRM#1273), contra la base de
 * verdad y con Google simulado (nada sale a la red):
 *
 *   #1145 · el ID de cliente se valida; sin autorizar no se guarda; «Conectar con
 *           Google» manda a Google con el cliente de la app y vuelve guardando el
 *           refresh token cifrado; «Probar» hace una llamada real y explica en
 *           castellano (también la cuenta que ya está en otro campus); «Quitar»;
 *           el refresh token no sale en ninguna respuesta.
 *   #1273 · el cliente OAuth y el developer token: con valor en la pantalla, solo
 *           en el `.env` y sin ninguno; la pantalla manda; nunca vuelven enteros;
 *           «Probar» con Google; solo quien ve el CRM entero; el Registro sin
 *           valores; la renovación del token usa el de la pantalla.
 *
 *   cd backend && npx vitest run tests/googleAdsIntegraciones1145.test.js
 */

const { default: app } = await import('../src/app.js');
const { default: pool } = await import('../src/shared/config/db.js');
const { appDeGoogle } = await import('../src/modules/google-ads/google-ads.app.js');
const { tokenDeAcceso } = await import('../src/modules/google-ads/google-ads.client.js');
const { abrirEstado } = await import('../src/modules/google-ads/google-ads.conexion.js');

const request = supertest(app);
const MARCA = `GADS1145${Date.now().toString(36)}`;
const q = (sql, p) => pool.query(sql, p).then((r) => r.rows);
const one = async (sql, p) => (await q(sql, p))[0];

const CLIENTE_PANTALLA = '111111111111-pantalla1145.apps.googleusercontent.com';
const SECRETO_PANTALLA = 'GOCSPX-secreto-de-la-pantalla-1145';
const CLIENTE_ENV = '222222222222-servidor1145.apps.googleusercontent.com';
const SECRETO_ENV = 'GOCSPX-secreto-del-servidor-1145';
const DEV_PANTALLA = 'devtoken-pantalla-1145-XYZW';
const REFRESH = '1//refresh-de-prueba-1145-no-debe-salir';
const CLIENTE_ADS = '123-456-7890';

const U = {};
const T = {};
let CAMPUS; let OTRO;

async function persona(clave, role, { overrides = [], campus = [] } = {}) {
  const u = await one(`INSERT INTO users (nombre, email, password_hash, role) VALUES ($1, $2, 'x', $3) RETURNING id, email`,
    [`${MARCA} ${clave}`, `${clave.toLowerCase()}_${MARCA.toLowerCase()}@test.local`, role]);
  for (const [resource, action, allowed] of overrides) {
    await q('INSERT INTO user_permission_overrides (user_id, resource, action, allowed) VALUES ($1, $2, $3, $4)', [u.id, resource, action, allowed]);
  }
  for (const p of campus) await q('INSERT INTO user_projects (user_id, project_id) VALUES ($1, $2)', [u.id, p]);
  U[clave] = u;
  T[clave] = jwt.sign({ userId: u.id, email: u.email, role, roles_extra: [], customRoleId: null }, process.env.JWT_SECRET, { expiresIn: '1h' });
}
const como = (c) => ({ Authorization: `Bearer ${T[c]}` });

// ── Google de mentira ───────────────────────────────────────────────────────
const resp = (status, body) => ({ ok: status < 400, status, json: async () => body });
const llamadas = [];
function googleFalso(url, init = {}) {
  const u = String(url);
  const cuerpo = init.body instanceof URLSearchParams ? Object.fromEntries(init.body) : {};
  llamadas.push({ url: u, cuerpo, headers: init.headers || {} });
  if (u.startsWith('https://oauth2.googleapis.com/token')) {
    const buenos = { [CLIENTE_PANTALLA]: SECRETO_PANTALLA, [CLIENTE_ENV]: SECRETO_ENV };
    if (buenos[cuerpo.client_id] !== cuerpo.client_secret) return resp(401, { error: 'invalid_client', error_description: 'The OAuth client was not found.' });
    if (cuerpo.grant_type === 'authorization_code') {
      const idToken = `x.${Buffer.from(JSON.stringify({ email: 'gestor.ads@cedia.test' })).toString('base64url')}.y`;
      return resp(200, { access_token: 'acc', refresh_token: REFRESH, id_token: idToken, expires_in: 3600 });
    }
    if (cuerpo.refresh_token === REFRESH) return resp(200, { access_token: 'acc-renovado', expires_in: 3600 });
    return resp(400, { error: 'invalid_grant', error_description: 'Bad Request' });
  }
  if (u.startsWith('https://googleads.googleapis.com/')) {
    return resp(200, { results: [{ customer: { id: '1234567890', descriptiveName: 'CEDIA Ads', currencyCode: 'EUR' } }] });
  }
  throw new Error(`llamada inesperada a ${u}`);
}

const ENV = ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'GOOGLE_ADS_DEVELOPER_TOKEN', 'GOOGLE_ADS_REDIRECT_URI', 'CRM_BASE_URL', 'GOOGLE_ADS_LOGIN_CUSTOMER_ID'];
const envAntes = {};
let fetchOriginal;

const limpiarApp = () => q(`UPDATE api_credentials SET active = false WHERE service = 'google_ads_app'`);

beforeAll(async () => {
  for (const k of ENV) { envAntes[k] = process.env[k]; delete process.env[k]; }
  ({ id: CAMPUS } = await one(`INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
    [`${MARCA} Campus`, `${MARCA.toLowerCase()}-a`, `${MARCA}-a`]));
  ({ id: OTRO } = await one(`INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
    [`${MARCA} Otro`, `${MARCA.toLowerCase()}-b`, `${MARCA}-b`]));
  await persona('super', 'superadmin');
  await persona('soporte', 'soporte'); // google_ads.edit sí, google_ads.app no
  await persona('adminCampus', 'admin', { campus: [CAMPUS], overrides: [['google_ads', 'app', true]] });
  await persona('gestora', 'gestor', { campus: [CAMPUS] });
  await limpiarApp();
  fetchOriginal = globalThis.fetch;
});

beforeEach(() => {
  llamadas.length = 0;
  globalThis.fetch = vi.fn(googleFalso);
  process.env.CRM_BASE_URL = 'https://crm.test/crm';
});

afterEach(async () => {
  globalThis.fetch = fetchOriginal;
  for (const k of ENV) delete process.env[k];
});

afterAll(async () => {
  for (const k of ENV) { if (envAntes[k] === undefined) delete process.env[k]; else process.env[k] = envAntes[k]; }
  await limpiarApp();
  const ids = Object.values(U).map((u) => u.id);
  await q(`DELETE FROM api_credentials WHERE project_id = ANY($1::int[])`, [[CAMPUS, OTRO]]);
  await q(`DELETE FROM api_credentials WHERE service = 'google_ads_app' AND active = false AND (metadata->>'updated_by')::int = ANY($1::int[])`, [ids]);
  await q(`DELETE FROM google_ads_cuentas WHERE project_id = ANY($1::int[])`, [[CAMPUS, OTRO]]).catch(() => {});
  await q(`DELETE FROM user_activity_log WHERE user_id = ANY($1::int[])`, [ids]);
  await q(`DELETE FROM user_permission_overrides WHERE user_id = ANY($1::int[])`, [ids]);
  await q(`DELETE FROM user_projects WHERE user_id = ANY($1::int[])`, [ids]);
  await q(`DELETE FROM users WHERE id = ANY($1::int[])`, [ids]);
  await q(`DELETE FROM projects WHERE id = ANY($1::int[])`, [[CAMPUS, OTRO]]);
  await pool.end();
}, 60000);

const nadaSecreto = (body) => {
  const t = JSON.stringify(body);
  for (const s of [SECRETO_PANTALLA, SECRETO_ENV, DEV_PANTALLA, REFRESH]) expect(t).not.toContain(s);
};

// ─────────────────────────────────────────────────────────────────────────────
describe('#1273 · la app de Google: pantalla, servidor o ninguna', () => {
  it('sin ninguna: no hay cliente, y la tarjeta lo dice y no deja conectar', async () => {
    const a = await appDeGoogle({ marcar: false });
    expect(a).toMatchObject({ clientId: '', clientSecret: '', developerToken: '', origen: { cliente: null, developer_token: null } });
    const r = await request.get('/api/google-ads/app').set(como('super'));
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({ guardada: false, cliente: { configurado: false, origen: null }, developer_token: { configurado: false, origen: null } });
    const c = await request.get(`/api/google-ads/conexion?projectId=${CAMPUS}`).set(como('super'));
    expect(c.body.data.oauth).toMatchObject({ disponible: false });
    expect(c.body.data.oauth.falta).toMatch(/cliente OAuth/);
    expect((await request.post('/api/google-ads/conexion/autorizar').set(como('super')).send({ projectId: CAMPUS, customer_id: CLIENTE_ADS })).status).toBe(409);
  });

  it('solo en el .env: se usa ese y dice «del servidor», con el secreto tapado', async () => {
    process.env.GOOGLE_OAUTH_CLIENT_ID = CLIENTE_ENV;
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = SECRETO_ENV;
    process.env.GOOGLE_ADS_DEVELOPER_TOKEN = 'dev-del-servidor-9876';
    expect(await appDeGoogle({ marcar: false })).toMatchObject({ clientId: CLIENTE_ENV, origen: { cliente: 'servidor', developer_token: 'servidor' } });
    const r = await request.get('/api/google-ads/app').set(como('super'));
    expect(r.body.data.cliente).toMatchObject({ origen: 'servidor', client_id: CLIENTE_ENV, secreto: '••••1145' });
    expect(r.body.data.developer_token).toMatchObject({ origen: 'servidor', valor: '••••9876' });
    nadaSecreto(r.body);
  });

  it('en la pantalla: se guarda cifrado, manda sobre el .env, se prueba con Google y no vuelve entero', async () => {
    process.env.GOOGLE_OAUTH_CLIENT_ID = CLIENTE_ENV;
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = SECRETO_ENV;
    const r = await request.put('/api/google-ads/app').set(como('super'))
      .send({ client_id: CLIENTE_PANTALLA, client_secret: SECRETO_PANTALLA, developer_token: DEV_PANTALLA });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.data.prueba).toMatchObject({ ok: true });
    expect(r.body.data.prueba.mensaje).toMatch(/reconoce el cliente/);
    expect(r.body.data.estado.cliente).toMatchObject({ origen: 'pantalla', client_id: CLIENTE_PANTALLA, secreto: '••••1145', servidor_tiene: true });
    expect(r.body.data.estado.developer_token).toMatchObject({ origen: 'pantalla', valor: '••••XYZW' });
    nadaSecreto(r.body);
    const fila = await one(`SELECT encrypted_value FROM api_credentials WHERE service = 'google_ads_app' AND project_id IS NULL AND active = true`);
    expect(fila.encrypted_value).not.toContain(SECRETO_PANTALLA);
    // La llamada de «Probar» fue con el de la pantalla.
    expect(llamadas.at(-1).cuerpo.client_id).toBe(CLIENTE_PANTALLA);
    expect(await appDeGoogle({ marcar: false })).toMatchObject({ clientId: CLIENTE_PANTALLA, developerToken: DEV_PANTALLA, origen: { cliente: 'pantalla', developer_token: 'pantalla' } });
  });

  it('cambiar solo una pieza deja las demás como estaban', async () => {
    const r = await request.put('/api/google-ads/app').set(como('super')).send({ developer_token: 'otro-developer-ABCD' });
    expect(r.status).toBe(200);
    const a = await appDeGoogle({ marcar: false });
    expect(a).toMatchObject({ clientId: CLIENTE_PANTALLA, clientSecret: SECRETO_PANTALLA, developerToken: 'otro-developer-ABCD' });
  });

  it('lo que no vale: un ID que no es de Google, o un ID sin su secreto', async () => {
    await limpiarApp();
    const malo = await request.put('/api/google-ads/app').set(como('super')).send({ client_id: 'no-es-un-cliente', client_secret: 'x' });
    expect(malo.status).toBe(400);
    expect(malo.body.error).toMatch(/apps\.googleusercontent\.com/);
    const sinSecreto = await request.put('/api/google-ads/app').set(como('super')).send({ client_id: CLIENTE_PANTALLA });
    expect(sinSecreto.status).toBe(400);
    expect(sinSecreto.body.error).toMatch(/van juntos/);
  });

  it('«Probar» un cliente malo lo explica en castellano, sin guardar nada', async () => {
    const r = await request.post('/api/google-ads/app/probar').set(como('super')).send({ client_id: CLIENTE_PANTALLA, client_secret: 'GOCSPX-malo' });
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({ ok: false });
    expect(r.body.data.mensaje).toMatch(/no reconoce el cliente/);
    expect(r.body.data.estado.guardada).toBe(false);
  });

  it('«Quitar» vuelve a mandar el .env', async () => {
    process.env.GOOGLE_OAUTH_CLIENT_ID = CLIENTE_ENV;
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = SECRETO_ENV;
    await request.put('/api/google-ads/app').set(como('super')).send({ client_id: CLIENTE_PANTALLA, client_secret: SECRETO_PANTALLA });
    const r = await request.delete('/api/google-ads/app').set(como('super'));
    expect(r.status).toBe(200);
    expect(r.body.data.cliente).toMatchObject({ origen: 'servidor', client_id: CLIENTE_ENV });
  });

  it('solo quien ve el CRM entero: soporte sin `google_ads.app` y un admin de campus con ella, 403', async () => {
    expect((await request.get('/api/google-ads/app').set(como('soporte'))).status).toBe(403);
    expect((await request.put('/api/google-ads/app').set(como('soporte')).send({ developer_token: 'x' })).status).toBe(403);
    const adm = await request.get('/api/google-ads/app').set(como('adminCampus'));
    expect(adm.status).toBe(403);
    expect(adm.body.error).toMatch(/todo el CRM/);
  });

  it('el Registro: quién cambió la app de Google, sin ningún valor', async () => {
    const filas = await q(`SELECT action, details FROM user_activity_log WHERE user_id = $1 AND details->>'servicio' = 'google_ads_app'`, [U.super.id]);
    expect(filas.map((f) => f.action)).toEqual(expect.arrayContaining(['credencial.crear', 'credencial.probar', 'credencial.borrar']));
    const texto = JSON.stringify(filas);
    for (const s of [SECRETO_PANTALLA, DEV_PANTALLA, CLIENTE_PANTALLA]) expect(texto).not.toContain(s);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('#1145 · la tarjeta de Google Ads del campus', () => {
  beforeEach(async () => {
    await limpiarApp();
    await request.put('/api/google-ads/app').set(como('super'))
      .send({ client_id: CLIENTE_PANTALLA, client_secret: SECRETO_PANTALLA, developer_token: DEV_PANTALLA });
    llamadas.length = 0;
  });

  it('el ID de cliente se valida, y sin autorizar no se guarda', async () => {
    const malo = await request.put('/api/google-ads/conexion').set(como('super')).send({ projectId: CAMPUS, customer_id: '12345' });
    expect(malo.status).toBe(400);
    expect(malo.body.error).toMatch(/10 cifras/);
    const sin = await request.put('/api/google-ads/conexion').set(como('super')).send({ projectId: CAMPUS, customer_id: CLIENTE_ADS });
    expect(sin.status).toBe(400);
    expect(sin.body.code).toBe('GOOGLE_ADS_SIN_AUTORIZAR');
  });

  it('«Conectar con Google»: a Google con el cliente de la pantalla y PKCE; a la vuelta, guardado y probado', async () => {
    const a = await request.post('/api/google-ads/conexion/autorizar').set(como('super'))
      .send({ projectId: CAMPUS, customer_id: CLIENTE_ADS, login_customer_id: '' });
    expect(a.status, JSON.stringify(a.body)).toBe(200);
    const url = new URL(a.body.data.url);
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('client_id')).toBe(CLIENTE_PANTALLA);
    expect(url.searchParams.get('redirect_uri')).toBe('https://crm.test/crm/api/google-ads/oauth/callback');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    const state = url.searchParams.get('state');
    expect(abrirEstado(state)).toMatchObject({ p: CAMPUS, c: '1234567890' });

    const vuelta = await request.get(`/api/google-ads/oauth/callback?code=codigo-1145&state=${encodeURIComponent(state)}`);
    expect(vuelta.status).toBe(302);
    expect(vuelta.headers.location).toBe('https://crm.test/crm/finanzas/integraciones?google_ads=conectado');
    const cambio = llamadas.find((l) => l.cuerpo.grant_type === 'authorization_code');
    expect(cambio.cuerpo).toMatchObject({ client_id: CLIENTE_PANTALLA, client_secret: SECRETO_PANTALLA, code: 'codigo-1145' });
    expect(cambio.cuerpo.code_verifier).toBeTruthy();
    // La prueba de después lleva el developer token de la pantalla.
    const ads = llamadas.find((l) => l.url.startsWith('https://googleads.googleapis.com/'));
    expect(ads.headers['developer-token']).toBe(DEV_PANTALLA);

    const e = await request.get(`/api/google-ads/conexion?projectId=${CAMPUS}`).set(como('super'));
    expect(e.body.data).toMatchObject({
      conectada: true, estado: 'conectado', customer_id: CLIENTE_ADS, autorizada: true,
      autorizada_con: 'gestor.ads@cedia.test', origen: 'integraciones', developer_token: true,
      oauth: { disponible: true },
    });
    expect(e.body.data.ultima_prueba.mensaje).toMatch(/CEDIA Ads/);
    nadaSecreto(e.body);
  });

  it('una vuelta con un `state` inventado no guarda nada', async () => {
    const r = await request.get('/api/google-ads/oauth/callback?code=x&state=inventado');
    expect(r.headers.location).toMatch(/google_ads=error&motivo=estado_no_valido/);
  });

  it('la renovación del token usa el cliente de la pantalla, no el del .env', async () => {
    process.env.GOOGLE_OAUTH_CLIENT_ID = CLIENTE_ENV;
    process.env.GOOGLE_OAUTH_CLIENT_SECRET = SECRETO_ENV;
    expect(await tokenDeAcceso({ refreshToken: REFRESH })).toBe('acc-renovado');
    expect(llamadas.at(-1).cuerpo.client_id).toBe(CLIENTE_PANTALLA);
  });

  it('«Probar» explica en castellano la cuenta que ya está en otro campus', async () => {
    await q(`INSERT INTO google_ads_cuentas (project_id, customer_id) VALUES ($1, '1234567890') ON CONFLICT DO NOTHING`, [CAMPUS]).catch(() => {});
    // El otro campus pega la misma cuenta a mano: Google Ads no deja.
    const r = await request.put('/api/google-ads/conexion').set(como('super'))
      .send({ projectId: OTRO, customer_id: CLIENTE_ADS, refresh_token: REFRESH });
    expect(r.status).toBe(409);
    expect(r.body.error).toMatch(/ya está en el campus/);
  });

  it('la gestora no entra; un admin de su campus prueba el suyo y no el de otro', async () => {
    expect((await request.get(`/api/google-ads/conexion?projectId=${CAMPUS}`).set(como('gestora'))).status).toBe(403);
    const adm = await request.post('/api/google-ads/conexion/probar').set(como('adminCampus')).send({ projectId: CAMPUS });
    expect(adm.status).toBe(200);
    expect(adm.body.data.ok).toBe(true);
    expect((await request.post('/api/google-ads/conexion/probar').set(como('adminCampus')).send({ projectId: OTRO })).status).toBe(403);
  });

  it('«Quitar»: deja de usarse en el campus y lo dice', async () => {
    const r = await request.delete(`/api/google-ads/conexion?projectId=${CAMPUS}`).set(como('super'));
    expect(r.status).toBe(200);
    expect(r.body.data).toMatchObject({ conectada: false, estado: 'sin_conectar' });
    expect((await request.delete(`/api/google-ads/conexion?projectId=${CAMPUS}`).set(como('super'))).status).toBe(404);
  });
});
