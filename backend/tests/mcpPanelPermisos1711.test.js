import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import express from 'express';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';

/**
 * Qué puede hacer el Claude de cada persona (CRM#1711), con la base de verdad:
 * la lista única, el recorte al listar y al ejecutar, quién puede cambiarlo y su
 * apunte en el Registro.
 */

const { default: pool } = await import('../src/shared/config/db.js');
const { default: mcp } = await import('../src/modules/mcp/index.js');
const { errorHandler } = await import('../src/shared/middleware/errorHandler.js');
const cat = await import('../src/modules/mcp/mcp.catalogo.js');
const { resolverHerramientas, herramientasPara, motivoDeRechazo } = await import('../src/modules/mcp/mcp.permisos.js');
const { INFORMES } = await import('../src/modules/mcp/mcp.tools.js');
const { CLAVES } = await import('../src/modules/permissions/catalogo.js');
const { generarToken } = await import('../src/modules/mcp/mcp.acceso.js');
const { default: conectores } = await import('../src/modules/connectors/index.js');
const registro = await import('../src/modules/registro/registro.model.js');

const app = express();
app.use(express.json());
app.use(mcp.prefix, mcp.router);
app.use(conectores.prefix, conectores.router);
app.use(errorHandler);
const request = supertest(app);

const MARCA = `P1711${Date.now().toString(36)}`;
const q = (sql, p) => pool.query(sql, p).then((r) => r.rows);
const U = {};
const P = {};
const TOKEN = {};

async function persona(clave, role, campus = []) {
  const [u] = await q(`INSERT INTO users (nombre, email, password_hash, role) VALUES ($1, $2, 'x', $3) RETURNING id, role`,
    [`${MARCA} ${clave}`, `${clave.toLowerCase()}@${MARCA.toLowerCase()}.test`, role]);
  U[clave] = u;
  for (const c of campus) await q('INSERT INTO user_projects (user_id, project_id) VALUES ($1, $2)', [u.id, P[c]]);
  const t = generarToken();
  await q(`INSERT INTO mcp_tokens (user_id, nombre, token_hash, prefijo) VALUES ($1, 'prueba', $2, $3)`, [u.id, t.hash, t.prefijo]);
  TOKEN[clave] = t.token;
}
const dar = (clave, permiso, v = true) => q(
  `INSERT INTO user_permission_overrides (user_id, resource, action, allowed) VALUES ($1, $2, $3, $4)
   ON CONFLICT (user_id, resource, action) DO UPDATE SET allowed = EXCLUDED.allowed`, [U[clave].id, ...permiso.split('.'), v]);

const sesion = (clave) => `Bearer ${jwt.sign({ userId: U[clave].id, role: U[clave].role }, process.env.JWT_SECRET, { expiresIn: '10m' })}`;
const verDe = (quien, de) => request.get(`/api/mcp/panel/personas/${U[de].id}/herramientas`).set('Authorization', sesion(quien));
const cambiar = (quien, de, cambios) => request.patch(`/api/mcp/panel/personas/${U[de].id}/herramientas`)
  .set('Authorization', sesion(quien)).send({ cambios });

let n = 0;
const rpc = (clave, method, params = {}) => request.post('/api/mcp').set('Accept', 'application/json, text/event-stream')
  .set('Authorization', `Bearer ${TOKEN[clave]}`).send({ jsonrpc: '2.0', id: ++n, method, params });
const lista = async (clave) => (await rpc(clave, 'tools/list')).body.result.tools;
const nombres = async (clave) => (await lista(clave)).map((t) => t.name);
const llamar = async (clave, name, args = {}) => {
  const r = (await rpc(clave, 'tools/call', { name, arguments: args })).body.result;
  return { ok: !r.isError, texto: r.content[0].text };
};

beforeAll(async () => {
  for (const c of ['A', 'B']) {
    [{ id: P[c] }] = await q(`INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
      [`${MARCA} Campus ${c}`, `${MARCA.toLowerCase()}-${c.toLowerCase()}`, `${MARCA}-${c}`]);
  }
  await persona('SUPER', 'superadmin');
  await persona('ANA', 'admin', ['A']);
  await persona('OTRA_ADMIN', 'admin', ['A']);
  await persona('GEMA', 'gestor', ['A']);
  await persona('BEA', 'gestor', ['B']);
  await dar('GEMA', 'mcp.usar');
  await dar('BEA', 'mcp.usar');
}, 60000);

beforeEach(async () => {
  await q('DELETE FROM mcp_herramientas_persona WHERE user_id = ANY($1::int[])', [Object.values(U).map((u) => u.id)]);
});

afterAll(async () => {
  const ids = Object.values(U).map((u) => u.id);
  await q('DELETE FROM permisos_registro WHERE usuario_id = ANY($1::int[])', [ids]);
  await q('DELETE FROM mcp_auditoria WHERE user_id = ANY($1::int[])', [ids]);
  await q('DELETE FROM users WHERE id = ANY($1::int[])', [ids]);
  await q('DELETE FROM projects WHERE id = ANY($1::int[])', [Object.values(P)]);
  await pool.end();
}, 60000);

describe('la lista única', () => {
  it('todo lo que el servidor puede registrar tiene ficha: si falta, no sale en el panel', () => {
    expect(cat.SIN_FICHA).toEqual([]);
  });

  it('cada herramienta y cada informe sale una vez, con grupo, tipo y permiso que existe', () => {
    const esperados = [...cat.TODAS.map((h) => h.nombre).filter((x) => x !== 'informe'), ...Object.keys(INFORMES).map(cat.idDeInforme)];
    expect(cat.CATALOGO.map((h) => h.id).sort()).toEqual(esperados.sort());
    for (const h of cat.CATALOGO) {
      expect(h.titulo, h.id).toBeTruthy();
      expect(h.grupo, h.id).toBeTruthy();
      expect(['ver', 'cambiar'], h.id).toContain(h.tipo);
      expect(h.permisos.length, h.id).toBeGreaterThan(0);
      for (const p of h.permisos.flat()) expect(CLAVES.has(p), `${h.id}: ${p}`).toBe(true);
    }
  });

  it('no habla de herramientas ni de informes que ya no existen', () => {
    const hay = new Set(cat.TODAS.map((h) => h.nombre));
    expect(Object.keys(cat.FICHAS).filter((x) => !hay.has(x))).toEqual([]);
    expect(Object.keys(cat.FICHAS_INFORMES).filter((x) => !INFORMES[x])).toEqual([]);
  });

  it('las que cambian datos, una a una: una nueva obliga a mirar esta lista', () => {
    expect(cat.CATALOGO.filter((h) => h.tipo === 'cambiar').map((h) => h.id).sort()).toEqual([
      'asociar_pago_stripe', 'cambiar_formacion_prospecto', 'desasociar_pago_stripe', 'guardar_evaluacion_seguimiento',
      'guardar_prioridades', 'mover_paso_prospecto', 'reasignar_prospecto', 'unir_prospectos_duplicados']);
  });

  it('«solo administración» dice la verdad: esas herramientas se la niegan a quien solo ve lo suyo', async () => {
    const gestora = { userId: 1, role: 'gestor', soloLoSuyo: true, alcance: [1], proyectos: [{ id: 1, sociedad_id: 1 }], projectIds: [1] };
    for (const f of cat.CATALOGO.filter((x) => x.soloAdmin && !x.id.startsWith('informe:'))) {
      const h = cat.TODAS.find((x) => x.nombre === f.id);
      await expect(h.ejecutar(gestora, {}), f.id).rejects.toMatchObject({ code: 'MCP_SOLO_ADMIN' });
    }
  });
});

describe('las reglas (sin base)', () => {
  const todo = Object.fromEntries([...CLAVES].map((k) => [k, true]));
  const fila = (herramienta, encendida, tipo = 'ver') => ({ herramienta, encendida, tipo });

  it('sin nada guardado: las de ver encendidas y las de cambiar apagadas, aunque tenga el permiso', () => {
    const e = resolverHerramientas({ mapa: todo, filas: [] });
    for (const h of cat.CATALOGO) expect(e.get(h.id).disponible, h.id).toBe(h.tipo === 'ver');
  });

  it('encenderla no da el permiso que falta', () => {
    const e = resolverHerramientas({ mapa: { ...todo, 'stripe.edit': false }, filas: [fila('asociar_pago_stripe', true, 'cambiar')] });
    expect(e.get('asociar_pago_stripe')).toMatchObject({ encendida: true, disponible: false, faltan: ['stripe.edit'] });
  });

  it('una nueva de ver nace apagada y «Nueva» para quien ya tiene algo de ver recortado, y encendida para el resto', () => {
    // `clientes` hace de herramienta nueva: no está en lo guardado.
    const conocidas = cat.CATALOGO.filter((h) => h.id !== 'clientes').map((h) => fila(h.id, h.tipo === 'ver', h.tipo));
    expect(resolverHerramientas({ mapa: todo, filas: conocidas }).get('clientes')).toMatchObject({ encendida: true, nueva: false });
    const recortada = conocidas.map((x) => (x.herramienta === 'nominas' || x.herramienta === 'listar_ventas' ? { ...x, encendida: false } : x));
    expect(resolverHerramientas({ mapa: todo, filas: recortada }).get('clientes')).toMatchObject({ encendida: false, nueva: true });
  });

  it('si una de ver pasa a cambiar datos, lo guardado para ver no la enciende', () => {
    const e = resolverHerramientas({ mapa: todo, filas: [fila('reasignar_prospecto', true, 'ver')] });
    expect(e.get('reasignar_prospecto').encendida).toBe(false);
  });

  it('«informe» solo ofrece los informes encendidos, y desaparece si no queda ninguno', () => {
    const sin = (ids) => resolverHerramientas({ mapa: todo, filas: ids.map((id) => fila(id, false)) });
    const ventas = sin(['informe:ventas_por_asesora']);
    // Con uno apagado, el resto —sin fila— serían «nuevos»: se les da su foto, como al guardar.
    for (const [id, x] of ventas) if (id !== 'informe:ventas_por_asesora' && id.startsWith('informe:')) x.disponible = true;
    const inf = herramientasPara(ventas).find((h) => h.nombre === 'informe');
    expect(inf.entrada.tipo.options).not.toContain('ventas_por_asesora');
    expect(inf.entrada.tipo.options).toHaveLength(Object.keys(INFORMES).length - 1);
    expect(inf.descripcion).not.toMatch(/ventas_por_asesora \(/);
    const ninguno = sin(Object.keys(INFORMES).map(cat.idDeInforme));
    expect(herramientasPara(ninguno).some((h) => h.nombre === 'informe')).toBe(false);
    expect(motivoDeRechazo(ninguno, 'informe', { tipo: 'paises' })).toMatch(/ningún informe/);
  });
});

describe('apagar una herramienta', () => {
  it('su Claude deja de verla y no puede llamarla; queda anotado', async () => {
    expect(await nombres('GEMA')).toContain('listar_ventas');
    expect((await cambiar('ANA', 'GEMA', { listar_ventas: false })).status).toBe(200);
    const ahora = await nombres('GEMA');
    expect(ahora).not.toContain('listar_ventas');
    expect(ahora).toContain('resumen_ventas');
    const r = await llamar('GEMA', 'listar_ventas');
    expect(r.ok).toBe(false);
    expect(r.texto).toMatch(/está apagada para ti/);
    const [a] = await q(`SELECT ok, error FROM mcp_auditoria WHERE user_id = $1 AND herramienta = 'listar_ventas' ORDER BY id DESC LIMIT 1`, [U.GEMA.id]);
    expect(a).toMatchObject({ ok: false, error: expect.stringMatching(/apagada/) });
    // A las demás personas no les cambia nada.
    expect(await nombres('BEA')).toContain('listar_ventas');
  });

  it('un informe, solo ese', async () => {
    await cambiar('ANA', 'GEMA', { 'informe:paises': false });
    const inf = (await lista('GEMA')).find((t) => t.name === 'informe');
    expect(inf.inputSchema.properties.tipo.enum).not.toContain('paises');
    expect(inf.inputSchema.properties.tipo.enum).toContain('formaciones');
    const r = await llamar('GEMA', 'informe', { tipo: 'paises' });
    expect(r).toMatchObject({ ok: false, texto: expect.stringMatching(/Países que más compran.*apagada/) });
    expect((await llamar('GEMA', 'informe', { tipo: 'formaciones' })).ok).toBe(true);
  });

  it('en un lote, la apagada no se ejecuta', async () => {
    await cambiar('ANA', 'GEMA', { listar_ventas: false });
    const r = await request.post('/api/mcp').set('Accept', 'application/json, text/event-stream').set('Authorization', `Bearer ${TOKEN.GEMA}`)
      .send([{ jsonrpc: '2.0', id: 901, method: 'tools/call', params: { name: 'listar_ventas', arguments: {} } },
        { jsonrpc: '2.0', id: 902, method: 'tools/call', params: { name: 'mis_proyectos', arguments: {} } }]);
    const texto = JSON.stringify(r.body);
    expect(texto).not.toMatch(/"ventas"|\\"ventas\\"/);
    const mala = [].concat(r.body).find((x) => x.id === 901);
    if (mala) expect(Boolean(mala.error || mala.result?.isError)).toBe(true);
  });

  it('volver a encenderla la devuelve', async () => {
    await cambiar('ANA', 'GEMA', { listar_ventas: false });
    await cambiar('ANA', 'GEMA', { listar_ventas: true });
    expect(await nombres('GEMA')).toContain('listar_ventas');
    expect((await llamar('GEMA', 'listar_ventas')).ok).toBe(true);
  });
});

describe('manda el permiso del CRM', () => {
  it('sin «Ver facturas», su Claude tampoco las enseña, y dice qué falta', async () => {
    await dar('GEMA', 'facturas.view', false);
    try {
      expect(await nombres('GEMA')).not.toContain('listar_facturas');
      expect((await llamar('GEMA', 'listar_facturas')).texto).toMatch(/necesita un permiso del CRM.*facturas\.view/);
      const h = (await verDe('ANA', 'GEMA')).body.data.herramientas.find((x) => x.id === 'listar_facturas');
      expect(h).toMatchObject({ encendida: true, disponible: false, faltan: [{ clave: 'facturas.view', nombre: 'Ver facturas' }] });
    } finally { await dar('GEMA', 'facturas.view', true); }
  });

  it('una que cambia datos no existe ni se ejecuta hasta que se enciende', async () => {
    await dar('GEMA', 'mcp.escribir_prospectos');
    expect(await nombres('GEMA')).not.toContain('mover_paso_prospecto');
    expect((await llamar('GEMA', 'mover_paso_prospecto', { prospecto_id: 1, accion: 'marcar_hecho', motivo: 'prueba' })).texto).toMatch(/apagada/);
    expect((await cambiar('SUPER', 'GEMA', { mover_paso_prospecto: true })).status).toBe(200);
    const t = (await lista('GEMA')).find((x) => x.name === 'mover_paso_prospecto');
    expect(t.annotations.readOnlyHint).toBe(false);
    // Encendida, sigue sin salirse de lo suyo.
    expect((await llamar('GEMA', 'mover_paso_prospecto', { prospecto_id: 999999999, accion: 'marcar_hecho', motivo: 'prueba' })).texto).toMatch(/no existe o no es de tus campus/);
    const ini = await rpc('GEMA', 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'p', version: '1' } });
    expect(ini.body.result.instructions).toMatch(/No tienes disponibles:.*«unir_prospectos_duplicados»/);
  });

  it('no deja encender lo que la persona no puede hacer en el CRM, y no guarda nada a medias', async () => {
    const r = await cambiar('ANA', 'GEMA', { listar_ventas: false, asociar_pago_stripe: true });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('MCP_FALTA_PERMISO');
    expect(await nombres('GEMA')).toContain('listar_ventas');
    expect(await q('SELECT 1 FROM mcp_herramientas_persona WHERE user_id = $1', [U.GEMA.id])).toEqual([]);
  });

  it('un admin no enciende lo que él no puede hacer, aunque la persona sí; apagarlo, sí puede', async () => {
    await dar('GEMA', 'mcp.escribir_prospectos');
    const r = await cambiar('ANA', 'GEMA', { listar_ventas: false, mover_paso_prospecto: true });
    expect(r.status).toBe(403);
    expect(r.body).toMatchObject({ code: 'NO_LO_TIENES', error: expect.stringMatching(/Mover el paso/) });
    expect(await nombres('GEMA')).toContain('listar_ventas');
    expect(await nombres('GEMA')).not.toContain('mover_paso_prospecto');
    // La encendió el superadmin: Ana la puede apagar, pero no volver a encender.
    await cambiar('SUPER', 'GEMA', { mover_paso_prospecto: true });
    expect((await cambiar('ANA', 'GEMA', { mover_paso_prospecto: false })).status).toBe(200);
    expect((await cambiar('ANA', 'GEMA', { mover_paso_prospecto: true })).status).toBe(403);
    // Con el permiso, sí.
    await dar('ANA', 'mcp.escribir_prospectos');
    try {
      expect((await cambiar('ANA', 'GEMA', { mover_paso_prospecto: true })).status).toBe(200);
    } finally { await dar('ANA', 'mcp.escribir_prospectos', false); }
  });

  it('«Resumen de ventas» pide lo mismo que su pantalla', async () => {
    await dar('GEMA', 'ventas.view', false);
    try {
      const hay = await nombres('GEMA');
      expect(hay).not.toContain('resumen_ventas');
      expect(hay).toContain('listar_ventas');
    } finally { await dar('GEMA', 'ventas.view', true); }
  });

  it('«Lectura de mensajes con IA» no dice que está lista si falta encender la de guardar', async () => {
    // Por HTTP, con la sesión de verdad: trae `userId` y no `id`, y así salía siempre «sin permiso».
    const leer = async () => (await request.get('/api/connectors/lectura-mensajes').set('Authorization', sesion('ANA'))).body.data;
    expect(await leer()).toMatchObject({ puede_evaluar: false, apagadas: [] });
    await dar('ANA', 'whatsapp.evaluar_ia');
    try {
      expect(await leer()).toMatchObject({ puede_evaluar: false, apagadas: ['Guardar la evaluación del seguimiento'] });
      await cambiar('SUPER', 'ANA', { guardar_evaluacion_seguimiento: true });
      expect(await leer()).toMatchObject({ puede_evaluar: true, apagadas: [] });
      // Y a un admin le salen las empresas de sus campus.
      const [{ id: empresa }] = await q('INSERT INTO invoice_issuers (razon_social, nif) VALUES ($1, $2) RETURNING id', [`${MARCA} SL`, MARCA]);
      await q('UPDATE projects SET sociedad_emisora_id = $1 WHERE id = $2', [empresa, P.A]);
      try {
        expect((await leer()).empresas.map((e) => e.nombre)).toEqual([`${MARCA} SL`]);
      } finally {
        await q('UPDATE projects SET sociedad_emisora_id = NULL WHERE id = $1', [P.A]);
        await q('DELETE FROM invoice_issuers WHERE id = $1', [empresa]);
      }
    } finally { await dar('ANA', 'whatsapp.evaluar_ia', false); }
  });

  it('un superadmin tampoco tiene las de cambiar sin encenderlas', async () => {
    expect(await nombres('SUPER')).not.toContain('asociar_pago_stripe');
    await cambiar('SUPER', 'SUPER', { asociar_pago_stripe: true });
    expect(await nombres('SUPER')).toContain('asociar_pago_stripe');
  });
});

describe('quién puede cambiarlo', () => {
  it('un admin: a gente de sus campus, no a otros admins ni a sí mismo', async () => {
    expect((await verDe('ANA', 'GEMA')).body.data.puedeEditar).toBe(true);
    const otra = await verDe('ANA', 'OTRA_ADMIN');
    expect(otra.body.data).toMatchObject({ puedeEditar: false, motivo: expect.stringMatching(/superadmin/) });
    expect((await cambiar('ANA', 'OTRA_ADMIN', { listar_ventas: false })).status).toBe(403);
    expect((await cambiar('ANA', 'ANA', { listar_ventas: false })).status).toBe(403);
  });

  it('de otro campus: como si no existiera', async () => {
    expect((await verDe('ANA', 'BEA')).status).toBe(404);
    expect((await cambiar('ANA', 'BEA', { listar_ventas: false })).status).toBe(404);
    expect(await nombres('BEA')).toContain('listar_ventas');
  });

  it('una gestora, ni verlo; el superadmin, a cualquiera', async () => {
    expect((await verDe('GEMA', 'GEMA')).status).toBe(403);
    expect((await cambiar('GEMA', 'GEMA', { listar_ventas: true })).status).toBe(403);
    expect((await cambiar('SUPER', 'OTRA_ADMIN', { listar_ventas: false })).status).toBe(200);
    expect(await nombres('OTRA_ADMIN')).not.toContain('listar_ventas');
  });

  it('una herramienta que no existe, o nada que guardar: 400', async () => {
    expect((await cambiar('ANA', 'GEMA', { borrar_todo: true })).body.code).toBe('MCP_HERRAMIENTA_DESCONOCIDA');
    expect((await cambiar('ANA', 'GEMA', { desbloquear: false })).status).toBe(400);
    expect((await cambiar('ANA', 'GEMA', {})).status).toBe(400);
  });
});

describe('el Registro', () => {
  it('un apunte por cada cambio de verdad, con quién y a quién, y sale en Sistema → Registro', async () => {
    await q('DELETE FROM permisos_registro WHERE usuario_id = $1', [U.GEMA.id]);
    await cambiar('ANA', 'GEMA', { listar_ventas: false, clientes: true });
    const filas = await q('SELECT quien_id, clave, antes, despues, origen FROM permisos_registro WHERE usuario_id = $1', [U.GEMA.id]);
    expect(filas).toEqual([{ quien_id: U.ANA.id, clave: 'mcp.herramienta:listar_ventas', antes: 'true', despues: 'false', origen: 'panel_mcp' }]);

    registro.olvidarTablas();
    const mio = async (campus) => (await registro.listar({ campus, sistema: false, fuentes: ['permiso'] })).filas
      .filter((f) => f.resumen.includes(`${MARCA} GEMA`));
    expect(await mio([P.A])).toEqual([expect.objectContaining({
      usuario: `${MARCA} ANA`, resumen: `Cambió «Claude · listar ventas» de ${MARCA} GEMA: sí → no` })]);
    // Quien mira desde otro campus no lo ve.
    expect(await mio([P.B])).toEqual([]);
  });

  it('dos guardados a la vez no se pisan', async () => {
    const rs = await Promise.all([cambiar('ANA', 'GEMA', { listar_ventas: false }), cambiar('SUPER', 'GEMA', { clientes: false })]);
    expect(rs.map((r) => r.status)).toEqual([200, 200]);
    const ahora = await nombres('GEMA');
    expect(ahora).not.toContain('listar_ventas');
    expect(ahora).not.toContain('clientes');
  });
});
