import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';

/**
 * Google Ads: la sincronización automática se enciende POR CAMPUS desde su
 * tarjeta (revisión de Diego en la #1145, 01/12; norma del 27/11: nada de
 * `.env`), como GA4 y Search Console en la CRM#1210. Contra la base:
 *
 *   · nadie la ha tocado: manda GOOGLE_ADS_SYNC_ACTIVO como reserva y, sin él,
 *     apagada (de serie);
 *   · lo puesto en la tarjeta manda sobre el servidor, en los dos sentidos;
 *     «como diga el servidor» (null) vuelve a la reserva;
 *   · la tarea arranca siempre y en cada vuelta solo trae los campus
 *     encendidos (Google, simulado: `ponerAlDia` solo apunta a quién llamaría);
 *   · la tarjeta dice de dónde sale y quién la cambió.
 *
 *   npm run db:preparar && npx vitest run tests/googleAdsSincronizacion1145.test.js
 */

const llamados = vi.hoisted(() => []);
vi.mock('../src/modules/google-ads/google-ads.service.js', async (importOriginal) => ({
  ...(await importOriginal()),
  ponerAlDia: async (projectId) => { llamados.push(projectId); return { ok: true, dias: 7 }; },
}));

const { default: pool } = await import('../src/shared/config/db.js');
const ads = await import('../src/modules/google-ads/google-ads.service.js');
const conexion = await import('../src/modules/google-ads/google-ads.conexion.js');
const { vuelta } = await import('../src/jobs/googleAdsSyncScheduler.js');
const credenciales = await import('../src/modules/credentials/credentials.model.js');

const MARCA = `GAS${Date.now().toString(36)}`;
const q = (sql, p) => pool.query(sql, p).then((r) => r.rows);
let A; let B; let U;
const base = String(Date.now()).slice(-9);
const envAntes = process.env.GOOGLE_ADS_SYNC_ACTIVO;

beforeAll(async () => {
  [{ id: A }] = await q(`INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
    [`${MARCA} A`, `${MARCA.toLowerCase()}-a`, `${MARCA}-a`]);
  [{ id: B }] = await q(`INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
    [`${MARCA} B`, `${MARCA.toLowerCase()}-b`, `${MARCA}-b`]);
  [{ id: U }] = await q(`INSERT INTO users (nombre, email, password_hash, role) VALUES ($1, $2, 'x', 'admin') RETURNING id`,
    [`${MARCA} Marta`, `${MARCA.toLowerCase()}@ads.test`]);
  for (const [p, cuenta] of [[A, `1${base}`], [B, `2${base}`]]) {
    await credenciales.upsert({
      project_id: p, service: ads.SERVICIO, entorno: 'produccion',
      value: JSON.stringify({ refresh_token: '1//x', customer_id: cuenta }),
    });
  }
}, 60000);

afterEach(() => {
  llamados.length = 0;
  if (envAntes === undefined) delete process.env.GOOGLE_ADS_SYNC_ACTIVO; else process.env.GOOGLE_ADS_SYNC_ACTIVO = envAntes;
});

afterAll(async () => {
  await q(`DELETE FROM google_ads_cuentas WHERE project_id = ANY($1)`, [[A, B]]);
  await q(`DELETE FROM api_credentials WHERE project_id = ANY($1)`, [[A, B]]);
  await q(`DELETE FROM projects WHERE id = ANY($1)`, [[A, B]]);
  await q(`DELETE FROM users WHERE id = $1`, [U]);
});

/** Solo los dos campus de esta prueba (la base puede tener otros con Google Ads). */
const deEstos = () => llamados.filter((p) => p === A || p === B).sort();

describe('Google Ads: «Sincronizar este campus», sin .env (#1145)', () => {
  it('sin tocar nada y sin la variable, apagada: la vuelta no llama a Google', async () => {
    delete process.env.GOOGLE_ADS_SYNC_ACTIVO;
    const r = await vuelta();
    expect(deEstos()).toEqual([]);
    expect(r.apagados).toBeGreaterThanOrEqual(2);
    const e = await conexion.estado(A);
    expect(e.automatica).toMatchObject({ activa: false, origen: 'serie', variable: 'GOOGLE_ADS_SYNC_ACTIVO' });
    expect(e.sincronizacion_activa).toBe(false);
  });

  it('con GOOGLE_ADS_SYNC_ACTIVO=1 y sin tocar nada, la reserva enciende los dos', async () => {
    process.env.GOOGLE_ADS_SYNC_ACTIVO = '1';
    await vuelta();
    expect(deEstos()).toEqual([A, B].sort());
    expect((await conexion.estado(B)).automatica).toMatchObject({ activa: true, origen: 'servidor' });
  });

  it('lo de la tarjeta manda: apagado aquí aunque el servidor diga 1, y encendido aquí sin la variable', async () => {
    process.env.GOOGLE_ADS_SYNC_ACTIVO = '1';
    const r = await ads.ponerSincronizacion(A, false, U);
    expect(r).toEqual({ antes: { activo: true, origen: 'servidor' }, despues: { activo: false, origen: 'pantalla' } });
    await vuelta();
    expect(deEstos()).toEqual([B]);
    const e = await conexion.estado(A);
    expect(e.automatica).toMatchObject({ activa: false, origen: 'pantalla', cambiada_por: `${MARCA} Marta` });
    expect(e.automatica.cambiada_at).toBeTruthy();

    llamados.length = 0;
    delete process.env.GOOGLE_ADS_SYNC_ACTIVO;
    await ads.ponerSincronizacion(B, true, U);
    await vuelta();
    expect(deEstos()).toEqual([B]);
  });

  it('«como diga el servidor» (null) vuelve a la reserva', async () => {
    delete process.env.GOOGLE_ADS_SYNC_ACTIVO;
    const r = await ads.ponerSincronizacion(B, null, U);
    expect(r.despues).toEqual({ activo: false, origen: 'serie' });
    await vuelta();
    expect(deEstos()).toEqual([]);
  });

  it('el interruptor no lo pisa la vuelta de verdad: ponerAlDia no toca `sync_activo`', async () => {
    await ads.ponerSincronizacion(A, true, U);
    // Lo que escribe una vuelta (el INSERT … ON CONFLICT de la cuenta) con el
    // servicio real, sin Google: queda el error anotado y el interruptor igual.
    const real = await vi.importActual('../src/modules/google-ads/google-ads.service.js');
    await real.ponerAlDia(A, { buscarImpl: async () => { throw new Error('simulado'); } }).catch(() => {});
    const [fila] = await q(`SELECT sync_activo FROM google_ads_cuentas WHERE project_id = $1`, [A]);
    expect(fila.sync_activo).toBe(true);
  });
});
