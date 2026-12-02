import { AppError } from '../../shared/utils/AppError.js';
import { query } from '../../shared/config/db.js';
import { logger } from '../../shared/utils/logger.js';
import { veTodoElCrm, campusDeLaPersona } from '../../shared/utils/ambito.js';
import * as service from './google-ads.service.js';
import * as conexion from './google-ads.conexion.js';
import * as appGoogle from './google-ads.app.js';
import { anotar, ACCIONES } from '../credentials/credentials.registro.js';
import {
  periodoSchema, campanaSchema, sincronizarSchema, asignarSchema,
  conexionSchema, autorizarSchema, probarSchema, sincronizacionSchema, callbackSchema, appSchema, probarAppSchema,
} from './google-ads.validation.js';

const leer = (schema, datos) => {
  const r = schema.safeParse(datos);
  if (!r.success) throw new AppError(r.error.issues[0]?.message || 'Datos no válidos', 400, 'VALIDATION_ERROR');
  return r.data;
};

/** GET /estado — los campus con Google Ads conectado y cómo fue su última sincronización. */
export async function estado(req, res, next) {
  try {
    let filas = await service.proyectosConGoogleAds();
    if (!veTodoElCrm(req.user)) {
      const mios = await campusDeLaPersona(req.user.userId);
      filas = filas.filter((f) => mios.includes(f.project_id));
    }
    // La automática es de cada campus (revisión de Diego del 01/12): cada uno
    // dice si la suya está encendida; `activo`, si alguno lo está.
    filas = filas.map(({ sync_activo: _guardado, ...f }) => ({ ...f, sync_activa: service.interruptorDe({ sync_activo: _guardado }).activo }));
    res.json({
      success: true,
      data: {
        activo: filas.some((f) => f.sync_activa),
        developer_token: Boolean((await appGoogle.appDeGoogle({ marcar: false })).developerToken),
        campus: filas,
      },
    });
  } catch (err) { next(err); }
}

/** POST /sincronizar — una vuelta ya, para un campus. */
export async function sincronizar(req, res, next) {
  try {
    const { project_id } = leer(sincronizarSchema, req.body || {});
    const r = await service.ponerAlDia(project_id);
    if (!r.ok) throw new AppError(r.error, 502, 'GOOGLE_ADS_SYNC');
    res.json({ success: true, data: r });
  } catch (err) { next(err); }
}

/** GET /campanas?projectId&desde&hasta — gasto y coste por venta de cada campaña. */
export async function campanas(req, res, next) {
  try {
    const p = leer(periodoSchema, req.query);
    res.json({ success: true, data: await service.campanas(p.projectId, p.desde, p.hasta) });
  } catch (err) { next(err); }
}

/** GET /diario?projectId&desde&hasta — gasto y clics por día. */
export async function diario(req, res, next) {
  try {
    const p = leer(periodoSchema, req.query);
    res.json({ success: true, data: await service.diario(p.projectId, p.desde, p.hasta) });
  } catch (err) { next(err); }
}

/** GET /campanas/:campaignId/grupos?projectId&desde&hasta — grupos y sus anuncios. */
export async function grupos(req, res, next) {
  try {
    const p = leer(periodoSchema, req.query);
    const { campaignId } = leer(campanaSchema, req.params);
    res.json({ success: true, data: await service.grupos(p.projectId, campaignId, p.desde, p.hasta) });
  } catch (err) { next(err); }
}

/** PATCH /campanas/:campaignId/campus — apuntar la campaña a otro campus. */
export async function asignarCampus(req, res, next) {
  try {
    const { campaignId } = leer(campanaSchema, req.params);
    const { project_id, destino } = leer(asignarSchema, req.body || {});
    if (destino != null && !veTodoElCrm(req.user)) {
      const mios = await campusDeLaPersona(req.user.userId);
      if (!mios.includes(destino)) throw new AppError('No tienes acceso a ese campus', 403, 'FORBIDDEN');
    }
    res.json({ success: true, data: await service.asignarCampus(project_id, campaignId, destino, req.user.userId) });
  } catch (err) { next(err); }
}

// ─── Integraciones del campus (#1145) ──────────────────────────────────────
// El campus es `req.projectId`, el que comprobó `projectAccess`. Nada de aquí
// devuelve el refresh token.

/** GET /conexion?projectId= */
export async function verConexion(req, res, next) {
  try {
    res.json({ success: true, data: await conexion.estado(req.projectId) });
  } catch (err) { next(err); }
}

/** PUT /conexion — los ids (y, a mano, el refresh token). */
export async function guardarConexion(req, res, next) {
  try {
    const d = leer(conexionSchema, req.body || {});
    const { nueva } = await conexion.guardar(req.projectId, d, req.user.userId);
    await anotar(req, nueva ? ACCIONES.CREAR : ACCIONES.CAMBIAR, { servicio: service.SERVICIO, projectId: req.projectId, entorno: 'produccion' });
    res.json({ success: true, data: await conexion.estado(req.projectId) });
  } catch (err) { next(err); }
}

/**
 * PUT /conexion/sincronizacion — enciende o apaga la sincronización automática
 * del campus (revisión de Diego del 01/12: nada de GOOGLE_ADS_SYNC_ACTIVO en el
 * `.env`). `activo` null la deja «como diga el servidor». Queda en el registro
 * igual que la de GA4 y Search Console.
 */
export async function ponerSincronizacion(req, res, next) {
  try {
    const { activo } = leer(sincronizacionSchema, req.body || {});
    const { antes, despues } = await service.ponerSincronizacion(req.projectId, activo, req.user.userId);
    try {
      await query(
        `INSERT INTO user_activity_log (user_id, action, details, ip_address) VALUES ($1, $2, $3, $4)`,
        [req.user?.userId || null, 'integracion.google.sincronizacion',
          JSON.stringify({ servicio: service.SERVICIO, project_id: req.projectId, antes, despues }),
          req.ip || req.headers['x-forwarded-for'] || null]
      );
    } catch (err) {
      logger.error({ err: err.message }, 'Google Ads: no se pudo anotar el cambio de la sincronización');
    }
    res.json({ success: true, data: await conexion.estado(req.projectId) });
  } catch (err) { next(err); }
}

/** POST /conexion/probar — una llamada real y mínima a Google Ads. */
export async function probarConexion(req, res, next) {
  try {
    leer(probarSchema, req.body || {});
    const r = await conexion.probar(req.projectId);
    await anotar(req, ACCIONES.PROBAR, { servicio: service.SERVICIO, projectId: req.projectId, entorno: 'produccion' });
    res.json({ success: true, data: { ...r, estado: await conexion.estado(req.projectId) } });
  } catch (err) { next(err); }
}

/** DELETE /conexion?projectId= — lo ya traído se queda. */
export async function quitarConexion(req, res, next) {
  try {
    const { id } = await conexion.quitar(req.projectId);
    await anotar(req, ACCIONES.BORRAR, { servicio: service.SERVICIO, projectId: req.projectId, entorno: 'produccion', id });
    res.json({ success: true, data: await conexion.estado(req.projectId) });
  } catch (err) { next(err); }
}

/** POST /conexion/autorizar — la dirección de Google para «Conectar con Google». */
export async function autorizar(req, res, next) {
  try {
    const d = leer(autorizarSchema, req.body || {});
    res.json({ success: true, data: await conexion.iniciarAutorizacion(req.projectId, req.user.userId, d) });
  } catch (err) { next(err); }
}

/**
 * GET /api/google-ads/oauth/callback — la vuelta de Google. Sin sesión del CRM
 * (es el navegador volviendo de Google): la llave es el `state` cifrado que se
 * dio al pulsar «Conectar». Siempre termina en Integraciones con el resultado.
 */
export async function vueltaOAuth(req, res) {
  let r;
  try {
    const q = callbackSchema.safeParse(req.query || {});
    r = q.success ? await conexion.completarAutorizacion(q.data) : { ok: false, motivo: 'estado_no_valido' };
  } catch {
    r = { ok: false, motivo: 'error' };
  }
  if (r.ok) {
    try {
      await anotar({ user: { userId: r.userId }, ip: req.ip, headers: req.headers }, ACCIONES.CREAR, { servicio: service.SERVICIO, projectId: r.projectId, entorno: 'produccion' });
    } catch { /* el registro no impide volver */ }
  }
  res.redirect(302, conexion.urlDeVuelta(r.ok ? 'conectado' : 'error', r.ok ? null : r.motivo));
}

// ─── La app de Google del CRM (#1273) ──────────────────────────────────────
// El cliente OAuth y el developer token son de TODO el CRM, no de un campus:
// los toca quien tiene `google_ads.app` Y ve el CRM entero. Nunca vuelve el
// secreto ni el developer token: solo sus cuatro últimos caracteres.

function soloTodoElCrm(req) {
  if (!veTodoElCrm(req.user)) {
    throw new AppError('La app de Google es de todo el CRM: solo la configura quien ve todos los campus.', 403, 'FORBIDDEN');
  }
}

const estadoDeLaApp = () => appGoogle.estadoApp({ redirectUri: conexion.redirectUri() });

/** GET /app */
export async function verApp(req, res, next) {
  try { soloTodoElCrm(req); res.json({ success: true, data: await estadoDeLaApp() }); } catch (err) { next(err); }
}

/** PUT /app — el ID y el secreto del cliente OAuth y el developer token; lo vacío se queda. */
export async function guardarApp(req, res, next) {
  try {
    soloTodoElCrm(req);
    const d = leer(appSchema, req.body || {});
    const { nueva } = await appGoogle.guardarApp(d, req.user.userId);
    await anotar(req, nueva ? ACCIONES.CREAR : ACCIONES.CAMBIAR, { servicio: appGoogle.SERVICIO_APP, entorno: 'produccion' });
    const prueba = await appGoogle.probarApp();
    await anotar(req, ACCIONES.PROBAR, { servicio: appGoogle.SERVICIO_APP, entorno: 'produccion' });
    res.json({ success: true, data: { prueba, estado: await estadoDeLaApp() } });
  } catch (err) { next(err); }
}

/** POST /app/probar — la guardada, o la del formulario sin guardarla. */
export async function probarApp(req, res, next) {
  try {
    soloTodoElCrm(req);
    const d = leer(probarAppSchema, req.body || {});
    const prueba = await appGoogle.probarApp(d);
    await anotar(req, ACCIONES.PROBAR, { servicio: appGoogle.SERVICIO_APP, entorno: 'produccion' });
    res.json({ success: true, data: { ...prueba, estado: await estadoDeLaApp() } });
  } catch (err) { next(err); }
}

/** DELETE /app — «Quitar»: vuelve a mandar el `.env` (si tiene). */
export async function quitarApp(req, res, next) {
  try {
    soloTodoElCrm(req);
    const { habia, id } = await appGoogle.quitarApp();
    if (habia) await anotar(req, ACCIONES.BORRAR, { servicio: appGoogle.SERVICIO_APP, entorno: 'produccion', id });
    res.json({ success: true, data: await estadoDeLaApp() });
  } catch (err) { next(err); }
}
