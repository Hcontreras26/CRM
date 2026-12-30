import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';

/**
 * La migración 416 (CRM#1711): quien ya usa Claude conserva lo suyo.
 *
 * Se pasa de verdad, sobre personas inventadas de todas las formas de tener un
 * permiso, dentro de una transacción que se deshace. Y se compara a cada una:
 * qué herramientas tenía antes y cuáles tiene después.
 */

const { default: pool } = await import('../src/shared/config/db.js');
const { explicarPermisos } = await import('../src/modules/permissions/permissions.service.js');
const { HERRAMIENTAS, INFORMES } = await import('../src/modules/mcp/mcp.tools.js');
const { CATALOGO, idDeInforme } = await import('../src/modules/mcp/mcp.catalogo.js');
const { estadoDe } = await import('../src/modules/mcp/mcp.permisos.js');
const { sacarListas, enTexto } = await import('../scripts/mcp-listas-1711.mjs');

/**
 * La migración tal cual, salvo que crea la tabla como temporal: así se prueba
 * «todavía no existe» sin borrar la de verdad, que otras pruebas usan a la vez
 * (borrarla bloqueaba `users` entera). La temporal tapa a la otra en esta conexión.
 */
const cambio = (sql, de, a) => {
  if (!sql.match(de)) throw new Error(`La migración 416 ya no tiene ${de}`);
  return sql.replace(de, a);
};
const SQL = [
  [/^(BEGIN|COMMIT);$/gm, ''],
  [/to_regclass\('public\.mcp_herramientas_persona'\)/, "to_regclass('pg_temp.mcp_herramientas_persona')"],
  [/CREATE TABLE mcp_herramientas_persona/, 'CREATE TEMP TABLE mcp_herramientas_persona'],
  [/REFERENCES users\(id\) ON DELETE (CASCADE|SET NULL)/g, ''],
].reduce((sql, [de, a]) => cambio(sql, de, a),
  fs.readFileSync(new URL('../migrations/416_mcp_herramientas_por_persona.sql', import.meta.url), 'utf8'));
const MARCA = `M1711${Date.now().toString(36)}`;
const PROSPECTOS = ['cambiar_formacion_prospecto', 'mover_paso_prospecto', 'reasignar_prospecto', 'unir_prospectos_duplicados'];
const COBROS = ['asociar_pago_stripe', 'desasociar_pago_stripe'];
const IA = ['guardar_evaluacion_seguimiento', 'guardar_prioridades'];

let db;
let listas;
let campus;
const U = {};
const filas = {};

/** Una persona: su rol, sus excepciones, su URL (`viva`, `revocada`, `caducada`, `conector_apagado` o ninguna). */
async function persona(clave, { role = 'gestor', extra = [], medida = null, exc = {}, url = 'viva', activa = true }) {
  let customId = null;
  if (medida) {
    ({ rows: [{ id: customId }] } = await db.query(
      'INSERT INTO custom_roles (label, base_role, permissions, active) VALUES ($1, $2, $3, $4) RETURNING id',
      [`${MARCA} ${clave}`, medida.base || 'gestor', JSON.stringify(medida.permisos), medida.activo !== false]));
  }
  const { rows: [u] } = await db.query(
    `INSERT INTO users (nombre, email, password_hash, role, roles_extra, custom_role_id, active)
     VALUES ($1, $2, 'x', $3, $4, $5, $6) RETURNING id`,
    [`${MARCA} ${clave}`, `${clave}@${MARCA}.test`.toLowerCase(), role, extra, customId, activa]);
  U[clave] = u.id;
  for (const [k, v] of Object.entries(exc)) {
    await db.query('INSERT INTO user_permission_overrides (user_id, resource, action, allowed) VALUES ($1, $2, $3, $4)', [u.id, ...k.split('.'), v]);
  }
  if (!url) return;
  let conector = null;
  if (url === 'conector_apagado') {
    ({ rows: [{ id: conector }] } = await db.query(
      `INSERT INTO project_connectors (project_id, type, label, alcance, active) VALUES ($1, 'mcp', $2, 'sistema', false) RETURNING id`,
      [campus, `${MARCA} ${clave}`]));
  }
  await db.query(
    `INSERT INTO mcp_tokens (user_id, nombre, token_hash, prefijo, revoked_at, expires_at, connector_id)
     VALUES ($1, 'prueba', md5($2) || md5($2 || 'x'), 'crm_mcp_', $3, $4, $5)`,
    [u.id, `${MARCA}${clave}`, url === 'revocada' ? new Date() : null, url === 'caducada' ? new Date(Date.now() - 1000) : null, conector]);
}

const TODO_MCP = { 'mcp.usar': true, 'mcp.escribir_prospectos': true, 'mcp.asociar_cobros': true, 'whatsapp.evaluar_ia': true };

beforeAll(async () => {
  db = await pool.connect();
  await db.query('BEGIN');
  await db.query(`INSERT INTO role_permission_overrides (role, resource, action, allowed)
    VALUES ('soporte', 'mcp', 'usar', true), ('soporte', 'mcp', 'asociar_cobros', true), ('lider_equipo', 'whatsapp', 'evaluar_ia', true)
    ON CONFLICT (role, resource, action) DO UPDATE SET allowed = EXCLUDED.allowed`);

  ({ rows: [{ id: campus }] } = await db.query(
    'INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $2) RETURNING id', [MARCA, MARCA.toLowerCase()]));
  await persona('super', { role: 'superadmin' });
  await persona('super_sin_wa', { role: 'superadmin', exc: { 'whatsapp.evaluar_ia': false } });
  await persona('admin', { role: 'admin' });
  await persona('admin_cobros', { role: 'admin', exc: { 'mcp.asociar_cobros': true } });
  await persona('admin_en_pausa', { role: 'admin', exc: { 'mcp.usar': false, 'mcp.asociar_cobros': true } });
  await persona('gestora', { exc: { 'mcp.usar': true } });
  await persona('gestora_todo', { exc: TODO_MCP });
  await persona('gestora_sin_mcp', { exc: { 'mcp.escribir_prospectos': true } });
  await persona('gestora_sin_leads', { exc: { ...TODO_MCP, 'leads.edit': false, 'facturas.view': false } });
  await persona('sin_url', { exc: TODO_MCP, url: null });
  await persona('url_revocada', { exc: TODO_MCP, url: 'revocada' });
  await persona('url_caducada', { exc: TODO_MCP, url: 'caducada' });
  await persona('conector_apagado', { exc: TODO_MCP, url: 'conector_apagado' });
  await persona('de_baja', { exc: TODO_MCP, activa: false });
  await persona('soporte_por_rol', { role: 'soporte' });
  await persona('extra_lider', { extra: ['lider_equipo'], exc: { 'mcp.usar': true } });
  await persona('extra_soporte', { extra: ['soporte'] });
  await persona('tutor', { role: 'tutor', exc: TODO_MCP });
  await persona('tutor_y_gestora', { role: 'tutor', extra: ['gestor'], exc: TODO_MCP });
  await persona('gestora_y_tutora', { extra: ['tutor'], exc: TODO_MCP });
  await persona('medida', { medida: { base: 'admin', permisos: { 'mcp.escribir_prospectos': true } } });
  await persona('medida_apagada', { role: 'admin', medida: { base: 'gestor', permisos: { 'mcp.escribir_prospectos': true }, activo: false } });
  await persona('medida_y_excepcion', { medida: { base: 'admin', permisos: { 'mcp.escribir_prospectos': true } }, exc: { 'mcp.escribir_prospectos': false } });

  listas = await sacarListas(db, { todos: true });
  await db.query(SQL);
  for (const [clave, id] of Object.entries(U)) {
    const { rows } = await db.query('SELECT herramienta, tipo, encendida, cambiado_por FROM mcp_herramientas_persona WHERE user_id = $1 ORDER BY 1', [id]);
    filas[clave] = rows;
  }
}, 60000);

afterAll(async () => {
  await db.query('ROLLBACK');
  db.release();
  await pool.end();
}, 60000);

const encendidas = (clave) => filas[clave].map((f) => f.herramienta);

describe('la migración 416', () => {
  it('enciende las de cambiar justo a quien dice el resolver de verdad y tiene una URL viva', async () => {
    const conUrl = (c) => !['sin_url', 'url_revocada', 'url_caducada', 'conector_apagado', 'de_baja'].includes(c);
    for (const [clave, id] of Object.entries(U)) {
      const { mapa } = await explicarPermisos(id, db);
      const esperadas = conUrl(clave) && mapa['mcp.usar'] ? [
        ...(mapa['mcp.escribir_prospectos'] ? PROSPECTOS : []),
        ...(mapa['mcp.asociar_cobros'] ? COBROS : []),
        ...(mapa['whatsapp.evaluar_ia'] ? IA : [])] : [];
      expect(encendidas(clave).sort(), clave).toEqual(esperadas.sort());
    }
  });

  it('los casos que más importan, a la vista', () => {
    expect(encendidas('super')).toHaveLength(8);
    expect(encendidas('super_sin_wa')).toHaveLength(6);
    expect(encendidas('admin')).toEqual([]);
    expect(encendidas('admin_cobros')).toEqual(COBROS);
    expect(encendidas('admin_en_pausa')).toEqual([]);
    expect(encendidas('soporte_por_rol')).toEqual(COBROS);
    expect(encendidas('extra_lider')).toEqual(IA);
    expect(encendidas('tutor_y_gestora')).toEqual([]);
    expect(encendidas('gestora_y_tutora')).toHaveLength(8);
    expect(encendidas('medida')).toEqual(PROSPECTOS);
    expect(encendidas('medida_y_excepcion')).toEqual([]);
  });

  it('todas de cambiar, encendidas y sin nadie detrás, con su apunte en el Registro', async () => {
    for (const f of Object.values(filas).flat()) expect(f).toMatchObject({ tipo: 'cambiar', encendida: true, cambiado_por: null });
    const { rows } = await db.query(`SELECT clave FROM permisos_registro WHERE origen = 'migracion_416' AND usuario_id = $1 ORDER BY 1`, [U.admin_cobros]);
    expect(rows.map((r) => r.clave)).toEqual(COBROS.map((h) => `mcp.herramienta:${h}`));
  });

  it('pasarla otra vez no enciende nada a quien haya ganado el permiso después', async () => {
    await db.query(`INSERT INTO user_permission_overrides (user_id, resource, action, allowed) VALUES ($1, 'mcp', 'asociar_cobros', true)`, [U.gestora]);
    await db.query(SQL);
    const { rows } = await db.query('SELECT 1 FROM mcp_herramientas_persona WHERE user_id = $1', [U.gestora]);
    expect(rows).toEqual([]);
    await db.query(`DELETE FROM user_permission_overrides WHERE user_id = $1 AND action = 'asociar_cobros'`, [U.gestora]);
  });
});

describe('antes y después, persona a persona', () => {
  /** Lo que registraba el servidor hasta la #1711. */
  const antes = (mapa) => new Set([
    ...HERRAMIENTAS.map((h) => h.nombre).filter((x) => x !== 'informe'), ...Object.keys(INFORMES).map(idDeInforme),
    ...(mapa['whatsapp.evaluar_ia'] ? ['seguimiento_por_evaluar', 'cola_por_priorizar', ...IA] : []),
    ...(mapa['mcp.escribir_prospectos'] ? PROSPECTOS : []),
    ...(mapa['mcp.asociar_cobros'] ? COBROS : [])]);

  it('nadie gana nada, y lo que se pierde es solo por un permiso del CRM que no tiene', async () => {
    for (const [clave, id] of Object.entries(U)) {
      const { mapa } = await explicarPermisos(id, db);
      if (!mapa['mcp.usar'] || ['sin_url', 'url_revocada', 'url_caducada', 'conector_apagado'].includes(clave)) continue;
      const eran = antes(mapa);
      const estado = await estadoDe(id, db);
      for (const h of CATALOGO) {
        const e = estado.get(h.id);
        if (e.disponible) expect(eran.has(h.id), `${clave} gana ${h.id}`).toBe(true);
        else if (eran.has(h.id)) expect(e.faltan.length, `${clave} pierde ${h.id} sin motivo`).toBeGreaterThan(0);
      }
    }
  });

  it('las listas para Diego dicen lo mismo que la migración', () => {
    for (const [clave, id] of Object.entries(U)) {
      const suya = listas.conservan.find((p) => p.id === id);
      expect((suya?.herramientas || []).map((h) => h.id).sort(), clave).toEqual(encendidas(clave).sort());
    }
  });

  it('y quién deja de ver qué: lo que de verdad veía y ya no', () => {
    const de = (clave) => (listas.pierden.find((p) => p.id === U[clave])?.herramientas || []).map((h) => h.id);
    expect(de('super')).toEqual([]);
    expect(de('admin')).toEqual([]);
    // Una gestora no tiene «Ver el Moodle de los campus» ni la Bandeja; lo de administración ya se le negaba.
    expect(de('gestora')).toEqual(['moodle_cursos', 'moodle_alumnos', 'moodle_recursos_externos', 'moodle_estructura']);
    expect(de('gestora_sin_leads')).toEqual(expect.arrayContaining(['listar_facturas', 'resumen_facturas']));
    expect(de('sin_url').length).toBeGreaterThan(0);
    const texto = enTexto(listas);
    expect(texto).toMatch(/nunca a GitHub/);
    expect(texto).toContain(`${MARCA} admin_cobros (admin) · 1 URL viva`);
    expect(texto).toMatch(/hoy no le funciona: le falta «Editar prospectos»/);
  });
});
