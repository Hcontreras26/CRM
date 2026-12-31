/**
 * Qué puede hacer el Claude de cada persona (CRM#1711).
 *
 * Una herramienta funciona si la persona tiene el permiso del CRM Y está
 * encendida en el panel. El panel solo RECORTA: encender algo no da el permiso
 * que falta. Se lee de la base en cada petición, al listar y al ejecutar.
 *
 * Lo que vale sin nada guardado (Diego, 30/12/2026):
 *   · de cambiar: apagada, siempre.
 *   · de ver: encendida, salvo que a esa persona ya se le haya apagado alguna de
 *     ver. Entonces la que aparece después nace apagada y marcada «Nueva».
 */
import { query, getClient } from '../../shared/config/db.js';
import { AppError } from '../../shared/utils/AppError.js';
import { logger } from '../../shared/utils/logger.js';
import { CATALOGO, POR_ID, TODAS, FICHAS, idDeInforme } from './mcp.catalogo.js';
import { INFORMES, herramientaInforme } from './mcp.tools.js';

/** Con esto delante se guarda cada cambio en `permisos_registro`. */
export const PREFIJO_REGISTRO = 'mcp.herramienta:';

/** Los permisos que le faltan. De una lista «basta con uno», se dice el primero. */
export function permisosQueFaltan(permisos, mapa) {
  return permisos
    .filter((p) => (Array.isArray(p) ? !p.some((x) => mapa[x] === true) : mapa[p] !== true))
    .map((p) => (Array.isArray(p) ? p[0] : p));
}

/**
 * Cómo está cada herramienta para una persona. Sin base: se prueba solo.
 * @param {{ mapa: Object<string, boolean>, filas: {herramienta, tipo, encendida}[] }} p
 * @returns {Map<string, {encendida, nueva, faltan: string[], disponible}>}
 */
export function resolverHerramientas({ mapa, filas }) {
  const guardado = new Map(filas.map((x) => [x.herramienta, x]));
  const recortada = filas.some((x) => x.tipo === 'ver' && !x.encendida);
  return new Map(CATALOGO.map((h) => {
    const g = guardado.get(h.id);
    // Si pasó de ver a cambiar, lo guardado para «ver» no la enciende.
    const vale = g && g.tipo === h.tipo;
    const encendida = vale ? g.encendida === true : h.tipo === 'ver' && !recortada;
    const faltan = permisosQueFaltan(h.permisos, mapa);
    return [h.id, { encendida, nueva: !vale && h.tipo === 'ver' && recortada, faltan, disponible: encendida && !faltan.length }];
  }));
}

/** Lo guardado de una persona. Sin la migración 416 todavía: nada (las de cambiar, apagadas). */
async function filasDe(userId, db = { query }) {
  try {
    const { rows } = await db.query(
      'SELECT herramienta, tipo, encendida FROM mcp_herramientas_persona WHERE user_id = $1', [userId]);
    return rows;
  } catch (err) {
    if (err.code !== '42P01') throw err;
    logger.warn('MCP: falta la migración 416 (mcp_herramientas_persona); las herramientas que cambian datos están apagadas');
    return [];
  }
}

export async function estadoDe(userId, db) {
  const { explicarPermisos } = await import('../permissions/permissions.service.js');
  const e = await explicarPermisos(userId, db);
  return resolverHerramientas({ mapa: e?.mapa || {}, filas: await filasDe(userId, db) });
}

/** Los informes que puede pedir, de los de «informe». */
const informesDe = (estado) => Object.keys(INFORMES).filter((t) => estado.get(idDeInforme(t))?.disponible);

/** Las herramientas que se registran para esta persona: solo las que puede usar. */
export function herramientasPara(estado) {
  const informes = informesDe(estado);
  return TODAS.flatMap((h) => {
    if (h.nombre === 'informe') return informes.length ? [herramientaInforme(informes)] : [];
    return FICHAS[h.nombre] && estado.get(h.nombre)?.disponible ? [h] : [];
  });
}

/**
 * Si una llamada es a algo que esta persona no puede usar, por qué no; si no,
 * null. Lo que no existe tampoco es cosa de aquí: lo contesta el protocolo.
 */
export function motivoDeRechazo(estado, nombre, args) {
  let id = nombre;
  if (nombre === 'informe') {
    if (!informesDe(estado).length) return 'No tienes ningún informe disponible desde Claude. Lo activa un administrador en el CRM → Conexión → MCP.';
    id = idDeInforme(args?.tipo);
  }
  const h = POR_ID.get(id);
  const e = estado.get(id);
  if (!h || e.disponible) return null;
  if (e.faltan.length) {
    return `«${h.titulo}» necesita un permiso del CRM que no tienes (${e.faltan.join(', ')}). Pídeselo a un administrador.`;
  }
  return `«${h.titulo}» está apagada para ti. La enciende un administrador en el CRM → Conexión → MCP.`;
}

// ─── El panel ─────────────────────────────────────────────────────────────

/** ¿Puede quien pregunta ver lo de esta persona? Un admin, la de sus campus. */
async function exigirQueLaVea(quien, userId) {
  const { rows: [persona] } = await query('SELECT id, nombre, role::text AS role, active FROM users WHERE id = $1', [userId]);
  const { compartenCampus } = await import('../permissions/permissions.model.js');
  if (!persona || (quien.role !== 'superadmin' && !(await compartenCampus(quien.userId, userId)))) {
    throw new AppError('Usuario no encontrado', 404, 'NOT_FOUND');
  }
  return persona;
}

/** Las herramientas de una persona, como las enseña el panel. */
export async function fichaDeHerramientas(userId, quien) {
  const persona = await exigirQueLaVea(quien, userId);
  const { exigirQuePuedaTocarA } = await import('../permissions/permissions.editar.js');
  const { POR_CLAVE } = await import('../permissions/catalogo.js');
  let motivo = null;
  try { await exigirQuePuedaTocarA(quien, userId); } catch (err) {
    if (!err.isOperational) throw err;
    motivo = err.message;
  }
  const estado = await estadoDe(userId);
  return {
    persona: { id: persona.id, nombre: persona.nombre, role: persona.role, activa: persona.active },
    puedeEditar: motivo === null,
    motivo,
    herramientas: CATALOGO.map((h) => {
      const e = estado.get(h.id);
      return {
        id: h.id, titulo: h.titulo, descripcion: h.descripcion, grupo: h.grupo, tipo: h.tipo,
        destructiva: h.destructiva, soloAdmin: h.soloAdmin,
        encendida: e.encendida, nueva: e.nueva, disponible: e.disponible,
        faltan: e.faltan.map((clave) => ({ clave, nombre: POR_CLAVE[clave]?.nombre || clave })),
      };
    }),
  };
}

/**
 * Enciende o apaga herramientas de una persona: `{ id: true | false }`.
 *
 * Con las mismas reglas que sus permisos (un admin, a gente de sus campus, no a
 * otros admins ni a sí mismo, y nadie enciende lo que él no puede hacer: apagar
 * no es dar). El cambio y su apunte van en la misma
 * transacción. Al guardar queda la foto de lo que ya conocía, para distinguir
 * después lo nuevo; lo «Nueva» que no se ha tocado sigue siéndolo.
 */
export async function guardarHerramientas(userId, cambios, quien) {
  const desconocidas = Object.keys(cambios).filter((id) => !POR_ID.has(id));
  if (desconocidas.length) throw new AppError(`Esas herramientas no existen: ${desconocidas.join(', ')}`, 400, 'MCP_HERRAMIENTA_DESCONOCIDA');
  await exigirQueLaVea(quien, userId);
  const { exigirQuePuedaTocarA } = await import('../permissions/permissions.editar.js');
  await exigirQuePuedaTocarA(quien, userId);
  const { registrarCambio } = await import('../permissions/permissions.model.js');
  // Antes del BEGIN: dentro, el error de «no existe la tabla» deja la transacción inservible.
  const { rows: [{ hay }] } = await query("SELECT to_regclass('mcp_herramientas_persona') IS NOT NULL AS hay");
  if (!hay) throw new AppError('Falta aplicar la migración 416 en este servidor: hasta entonces no se puede encender ni apagar nada.', 409, 'FALTA_MIGRACION');

  const client = await getClient();
  try {
    await client.query('BEGIN');
    // Dos guardados a la vez de la misma persona, uno detrás de otro.
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
    const antes = await estadoDe(userId, client);
    const cambiadas = Object.entries(cambios).filter(([id, v]) => antes.get(id).encendida !== v);
    const sinPermiso = cambiadas.filter(([id, v]) => v && antes.get(id).faltan.length).map(([id]) => POR_ID.get(id).titulo);
    if (sinPermiso.length) {
      throw new AppError(`No se puede encender lo que la persona no puede hacer en el CRM: ${sinPermiso.join(', ')}. Dale antes el permiso.`, 400, 'MCP_FALTA_PERMISO');
    }
    if (quien.role !== 'superadmin') {
      const { explicarPermisos } = await import('../permissions/permissions.service.js');
      const mios = (await explicarPermisos(quien.userId, client))?.mapa || {};
      const deMas = cambiadas.filter(([id, v]) => v && permisosQueFaltan(POR_ID.get(id).permisos, mios).length).map(([id]) => POR_ID.get(id).titulo);
      if (deMas.length) throw new AppError(`No puedes encender lo que tú no puedes hacer en el CRM: ${deMas.join(', ')}.`, 403, 'NO_LO_TIENES');
    }
    const foto = CATALOGO.filter((h) => h.id in cambios || !antes.get(h.id).nueva)
      .map((h) => ({ herramienta: h.id, tipo: h.tipo, encendida: cambios[h.id] ?? antes.get(h.id).encendida, cambiada: cambiadas.some(([id]) => id === h.id) }));
    await client.query(
      `INSERT INTO mcp_herramientas_persona AS m (user_id, herramienta, tipo, encendida, cambiado_por)
       SELECT $1, x.herramienta, x.tipo, x.encendida, CASE WHEN x.cambiada THEN $3::int END
         FROM jsonb_to_recordset($2::jsonb) AS x(herramienta text, tipo text, encendida boolean, cambiada boolean)
       ON CONFLICT (user_id, herramienta) DO UPDATE
         SET tipo = EXCLUDED.tipo, encendida = EXCLUDED.encendida, cambiado_por = $3::int, updated_at = NOW()
       WHERE (m.tipo, m.encendida) IS DISTINCT FROM (EXCLUDED.tipo, EXCLUDED.encendida)`,
      [userId, JSON.stringify(foto), quien.userId]);
    for (const [id, v] of cambiadas) {
      await registrarCambio(client, {
        quienId: quien.userId, destino: 'usuario', usuarioId: userId, clave: `${PREFIJO_REGISTRO}${id}`,
        antes: !v, despues: v, origen: 'panel_mcp',
      });
    }
    await client.query('COMMIT');
    return cambiadas.map(([id]) => id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
