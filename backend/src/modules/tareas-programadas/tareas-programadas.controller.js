import { query } from '../../shared/config/db.js';
import { logger } from '../../shared/utils/logger.js';
import { AppError } from '../../shared/utils/AppError.js';
import { ajustesDeTareas, tareaRegistrada, tareasProgramadas, MAX_MINUTOS_CON_HORA } from '../../jobs/latido.js';
import * as ajustes from '../../jobs/tareas.ajustes.js';
import { nombreSchema, cambiosSchema } from './tareas-programadas.validation.js';

/**
 * Configuración › Módulos y tareas programadas, primera parte: las tareas
 * (CRM#1276). Cada tarea con si está encendida, cada cuánto va, sus horas, de
 * dónde sale cada cosa (la pantalla, el servidor o la de siempre), cuándo dio
 * su última vuelta y cómo le fue. Lo que se cambia vale sin reiniciar.
 *
 * Los módulos (`*_EN_PRODUCCION` y los `*_ACTIVO`) van en la segunda parte.
 */

function validar(schema, datos) {
  const r = schema.safeParse(datos);
  if (!r.success) throw new AppError(r.error.errors[0].message, 400, 'VALIDATION_ERROR');
  return r.data;
}

/** La última vuelta de cada tarea, de `registro_tareas` (sobrevive a los reinicios). */
async function ultimasVueltas() {
  try {
    const { rows } = await query(
      `SELECT DISTINCT ON (nombre) nombre, termino, ok, mensaje, duracion_ms
         FROM registro_tareas
        ORDER BY nombre, termino DESC`
    );
    return new Map(rows.map((r) => [r.nombre, r]));
  } catch {
    return new Map();
  }
}

/** GET /api/tareas-programadas */
export async function listar(req, res, next) {
  try {
    await ajustes.refrescar();
    const [vueltas, quien] = await Promise.all([ultimasVueltas(), ajustes.quienCambio()]);
    const estados = new Map(tareasProgramadas().map((t) => [t.nombre, t]));
    const tareas = ajustesDeTareas().map((t) => {
      const v = vueltas.get(t.nombre);
      const e = estados.get(t.nombre);
      return {
        ...t,
        estado: e?.estado || null,
        corriendo: !!e?.corriendo,
        ultima: v ? { cuando: v.termino, ok: v.ok, mensaje: v.ok ? null : v.mensaje, duracionMs: v.duracion_ms } : null,
        cambiadoPor: quien.get(t.nombre)?.cambiadoPor || null,
        cambiadoAt: quien.get(t.nombre)?.cambiadoAt || null,
      };
    });
    res.json({ success: true, data: { tareas } });
  } catch (err) { next(err); }
}

/** PATCH /api/tareas-programadas/:nombre — { apagada?, cada_minutos?, horas? }; null = al servidor. */
export async function cambiar(req, res, next) {
  try {
    const { nombre } = validar(nombreSchema, req.params);
    const cambios = validar(cambiosSchema, req.body);
    const tarea = tareaRegistrada(nombre);
    if (!tarea) throw new AppError('Esa tarea no está programada en este servidor.', 404, 'NOT_FOUND');
    // Las que miran «¿es la hora?» (CRM#1288, revisión de Diego): con un ritmo de
    // 90 o 120 minutos la vuelta puede no caer nunca en su hora y el correo deja
    // de salir sin ningún error. Como mucho, una hora.
    if (tarea.conHora && cambios.cada_minutos != null && cambios.cada_minutos > MAX_MINUTOS_CON_HORA) {
      throw new AppError(
        `«${tarea.titulo}» sale a una hora fija: cada ${MAX_MINUTOS_CON_HORA} minutos como mucho, o se saltaría su hora.`,
        400, 'VALIDATION_ERROR');
    }

    if (cambios.horas) {
      const desconocida = Object.keys(cambios.horas).find((v) => !tarea.horas.includes(v));
      if (desconocida) throw new AppError(`«${tarea.titulo}» no tiene la hora ${desconocida}.`, 400, 'VALIDATION_ERROR');
      // Se mezcla con lo que ya hubiera; null quita esa hora de la pantalla.
      const antes = ajustes.ajusteDe(nombre)?.horas || {};
      const horas = { ...antes, ...cambios.horas };
      for (const k of Object.keys(horas)) if (horas[k] === null) delete horas[k];
      cambios.horas = Object.keys(horas).length ? horas : null;
    }

    const cambiados = await ajustes.guardar(nombre, cambios, req.user.userId);
    if (cambiados.length) {
      await anotar(req, nombre, tarea.titulo, Object.fromEntries(cambiados.map((c) => [c, cambios[c] ?? null])));
      logger.info({ userId: req.user.userId, tarea: nombre, cambiados }, 'Tareas: cambiada desde la pantalla');
    }
    const t = ajustesDeTareas().find((x) => x.nombre === nombre);
    res.json({ success: true, data: { tarea: t, cambiados } });
  } catch (err) { next(err); }
}

/** El Registro (user_activity_log): qué tarea, qué se cambió y quién. Nunca lanza. */
async function anotar(req, nombre, titulo, cambios) {
  try {
    await query(
      `INSERT INTO user_activity_log (user_id, action, details, ip_address) VALUES ($1, 'tareas.ajuste', $2, $3)`,
      [req.user?.userId || null, JSON.stringify({ tarea: nombre, titulo, cambios }), req.ip || req.headers['x-forwarded-for'] || null]
    );
  } catch (err) {
    logger.error({ err: err.message, tarea: nombre }, 'Tareas: no se pudo anotar el cambio en el Registro');
  }
}
