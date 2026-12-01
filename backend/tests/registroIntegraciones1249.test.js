import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * CRM#1249 · El Registro cuenta en castellano lo que se hace en las tarjetas
 * de integraciones: GA4 y Search Console por campus (#1223) y la app de Meta
 * (#1222), con un nombre legible para cada servicio de credencial.*.
 *
 * Cómo se comprueba (la issue): cada acción nueva sale en castellano y no sale
 * ningún valor de credencial.
 *
 *   npx vitest run tests/registroIntegraciones1249.test.js
 */

const filas = { user_activity_log: [] };
const consultas = [];
const insertados = [];

vi.mock('../src/shared/config/db.js', () => ({
  query: vi.fn(async (sql, params) => {
    consultas.push({ sql, params });
    if (sql.includes('information_schema.tables')) return { rows: [{ table_name: 'user_activity_log' }] };
    if (sql.includes('INSERT INTO user_activity_log')) { insertados.push(params); return { rows: [] }; }
    if (/FROM user_activity_log\b/.test(sql)) return { rows: filas.user_activity_log };
    return { rows: [] };
  }),
}));
vi.mock('../src/shared/utils/logger.js', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));

const { enCristiano, listar, olvidarTablas } = await import('../src/modules/registro/registro.model.js');
const { NOMBRE_SERVICIO } = await import('../src/modules/registro/registro.integraciones.js');
const { anotar, ACCIONES } = await import('../src/modules/credentials/credentials.registro.js');

const ISSLOGG = { campus: 'ISSLOGG' };

beforeEach(() => {
  filas.user_activity_log = []; consultas.length = 0; insertados.length = 0;
  olvidarTablas();
});

describe('GA4 y Search Console por campus (#1223)', () => {
  it('encender la sincronización: el servicio, el campus y cómo estaba', () => {
    expect(enCristiano('integracion.google.sincronizacion', {
      servicio: 'gsc', project_id: 7,
      antes: { activo: true, origen: 'servidor' }, despues: { activo: true, origen: 'pantalla' },
    }, ISSLOGG)).toBe('Encendió la sincronización de Search Console de ISSLOGG (antes: encendida por el servidor)');
  });

  it('apagarla y devolverla al servidor', () => {
    expect(enCristiano('integracion.google.sincronizacion', {
      servicio: 'google_analytics', project_id: 7,
      antes: { activo: false, origen: 'serie' }, despues: { activo: false, origen: 'pantalla' },
    }, ISSLOGG)).toBe('Apagó la sincronización de Google Analytics 4 de ISSLOGG (antes: apagada de serie)');
    expect(enCristiano('integracion.google.sincronizacion', {
      servicio: 'google_analytics', project_id: 7,
      antes: { activo: true, origen: 'pantalla' }, despues: { activo: false, origen: 'serie' },
    }, ISSLOGG)).toBe('Dejó que el servidor decida la sincronización de Google Analytics 4 de ISSLOGG: queda apagada de serie (antes: encendida aquí)');
  });

  it('«Sincronizar ahora», bien y mal', () => {
    expect(enCristiano('integracion.google.sincronizar_ahora', { servicio: 'gsc', project_id: 7, ok: true, dias: 180 }, ISSLOGG))
      .toBe('«Sincronizar ahora» de Search Console de ISSLOGG: bien, 180 días traídos');
    expect(enCristiano('integracion.google.sincronizar_ahora', { servicio: 'google_analytics', project_id: 7, ok: false, dias: 3 }, ISSLOGG))
      .toBe('«Sincronizar ahora» de Google Analytics 4 de ISSLOGG: falló');
  });

  it('los umbrales del aviso: solo lo que cambió, con el antes y el después', () => {
    const antes = { clics: 30, impresiones: 30, minClics: 20, minImpresiones: 200 };
    expect(enCristiano('integracion.google.umbrales_aviso', {
      servicio: 'gsc', project_id: 7, antes, despues: { ...antes, clics: 20, minImpresiones: 1000 }, de_serie: false,
    }, ISSLOGG)).toBe('Cambió los umbrales del aviso de caída de Search Console de ISSLOGG: caída de clics 30 % → 20 %, mínimo de impresiones 200 → 1000');
    expect(enCristiano('integracion.google.umbrales_aviso', {
      servicio: 'gsc', project_id: 7, antes: { ...antes, clics: 20 }, despues: antes, de_serie: true,
    }, ISSLOGG)).toBe('Volvió a los umbrales del servidor o de serie del aviso de caída de Search Console de ISSLOGG: caída de clics 20 % → 30 %');
  });

  it('sin campus conocido, la frase sigue en pie', () => {
    expect(enCristiano('integracion.google.sincronizar_ahora', { servicio: 'gsc', project_id: 99, ok: true, dias: 90 }))
      .toBe('«Sincronizar ahora» de Search Console: bien, 90 días traídos');
  });
});

describe('la app de Meta (#1222)', () => {
  it('sus credenciales dicen «la app de Meta» y «los ajustes de la renovación de tokens de Meta»', () => {
    const d = { servicio: 'meta_app', entorno: 'produccion' };
    expect(enCristiano('credencial.crear', d)).toBe('Conectó la app de Meta');
    expect(enCristiano('credencial.cambiar', d)).toBe('Cambió la app de Meta');
    expect(enCristiano('credencial.probar', d)).toBe('Probó la app de Meta');
    expect(enCristiano('credencial.borrar', d)).toBe('Quitó la app de Meta');
    expect(enCristiano('credencial.cambiar', { servicio: 'meta_app.ajustes', entorno: 'produccion' }))
      .toBe('Cambió los ajustes de la renovación de tokens de Meta');
  });

  it('«Renovar ahora» con cuántos se revisaron y renovaron (y las filas de antes, sin números)', () => {
    expect(enCristiano('meta_app.renovar', { servicio: 'meta_app', revisadas: 6, renovadas: 2, fallidas: 0 }))
      .toBe('Renovó a mano los tokens de Meta: 6 revisados, 2 renovados');
    expect(enCristiano('meta_app.renovar', { servicio: 'meta_app', revisadas: 6, renovadas: 2, fallidas: 1 }))
      .toBe('Renovó a mano los tokens de Meta: 6 revisados, 2 renovados, 1 sin poder renovar');
    expect(enCristiano('meta_app.renovar', { servicio: 'meta_app' })).toBe('Renovó a mano los tokens de Meta');
  });

  it('el registro de «Renovar ahora» solo guarda números junto al servicio', async () => {
    await anotar({ user: { userId: 1 }, ip: '1.2.3.4', headers: {} }, 'meta_app.renovar', {
      servicio: 'meta_app', entorno: 'produccion',
      cuentas: { revisadas: 6, renovadas: 2, fallidas: 0, token: 'EAAG-secreto', app_secret: 'shh' },
    });
    const details = JSON.parse(insertados[0][2]);
    expect(details).toEqual({ revisadas: 6, renovadas: 2, fallidas: 0, id: null, servicio: 'meta_app', project_id: null, entorno: 'produccion' });
    expect(insertados[0][2]).not.toMatch(/secreto|shh/);
  });
});

describe('un nombre legible para cada servicio de credencial.*', () => {
  it('Google Analytics 4, Search Console, Moodle… con su campus', () => {
    expect(enCristiano('credencial.cambiar', { servicio: 'google_analytics', project_id: 7 }, ISSLOGG))
      .toBe('Cambió la credencial de Google Analytics 4 de ISSLOGG');
    expect(enCristiano('credencial.ver', { servicio: 'gsc', project_id: 7 }, ISSLOGG)).toBe('Vio la credencial de Search Console de ISSLOGG');
    expect(enCristiano(ACCIONES.CREAR, { servicio: 'moodle', project_id: 7 }, ISSLOGG)).toBe('Creó la credencial de Moodle de ISSLOGG');
    expect(enCristiano(ACCIONES.BORRAR, { servicio: 'stripe' })).toBe('Borró la credencial de Stripe');
  });

  it('todos los servicios de la lista de credenciales tienen nombre', async () => {
    const fuente = await import('node:fs').then((fs) => fs.readFileSync(
      new URL('../src/modules/credentials/credentials.validation.js', import.meta.url), 'utf8'));
    const lista = /const SERVICES = \[([\s\S]*?)\];/.exec(fuente)[1].replace(/\/\/.*$/gm, '');
    const servicios = [...lista.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]);
    expect(servicios.length).toBeGreaterThan(10);
    for (const s of servicios) expect(NOMBRE_SERVICIO[s], s).toBeTruthy();
  });

  it('un servicio que nadie ha nombrado aún sale con su clave, no se esconde', () => {
    expect(enCristiano('credencial.cambiar', { servicio: 'nuevo_servicio' })).toBe('Cambió la credencial de nuevo_servicio');
  });
});

describe('en la lista del Registro', () => {
  it('trae el nombre del campus de la base y lo usa en el resumen, sin valores de credencial', async () => {
    filas.user_activity_log = [{
      id: 1, cuando: new Date().toISOString(), action: 'integracion.google.sincronizacion',
      details: { servicio: 'gsc', project_id: 7, antes: { activo: true, origen: 'servidor' }, despues: { activo: true, origen: 'pantalla' } },
      usuario_id: 2, usuario: 'Ana', campus: 'ISSLOGG',
    }, {
      id: 2, cuando: new Date().toISOString(), action: 'credencial.cambiar',
      details: { id: 4, servicio: 'meta_app', project_id: null, entorno: 'produccion' },
      usuario_id: 2, usuario: 'Ana', campus: null,
    }];
    const r = await listar({ vista: 'general' });
    const resumenes = r.filas.filter((f) => f.fuente === 'usuario').map((f) => f.resumen);
    expect([...resumenes].sort()).toEqual([
      'Cambió la app de Meta',
      'Encendió la sincronización de Search Console de ISSLOGG (antes: encendida por el servidor)',
    ]);
    const sql = consultas.find((c) => /FROM user_activity_log\b/.test(c.sql)).sql;
    expect(sql).toMatch(/LEFT JOIN projects pr/);
    expect(sql).toMatch(/pr\.nombre AS campus/);
  });
});
