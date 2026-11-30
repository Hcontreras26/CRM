import { query } from '../../shared/config/db.js';
import { AppError } from '../../shared/utils/AppError.js';
import { logger } from '../../shared/utils/logger.js';
import { upsert, getDecryptedValue } from '../credentials/credentials.model.js';

/**
 * LA APP DE GOOGLE DEL CRM, DESDE LA PANTALLA (CRM#1273).
 *
 * El cliente OAuth de Google (ID y secreto) con el que el CRM renueva el token
 * de Google Ads de cada campus, y el developer token de la MCC, solo se podían
 * poner en el `.env` (GOOGLE_OAUTH_CLIENT_ID / _SECRET y
 * GOOGLE_ADS_DEVELOPER_TOKEN). Sin ellos Google Ads deja de sincronizar y nadie
 * lo arregla sin entrar al servidor.
 *
 * Ahora se ponen en la tarjeta de Google Ads (Finanzas › Integraciones), en su
 * apartado «App de Google del CRM», como la app de Meta (#1209):
 *
 *   api_credentials · service `google_ads_app` · project_id NULL · «produccion»
 *   · valor cifrado (AES-256-GCM) = {"client_id","client_secret","developer_token"}
 *
 * Es de TODO el CRM (no de un campus): la toca solo quien ve el CRM entero.
 *
 * La pantalla manda y el `.env` queda de respaldo, cada pieza por su lado: el
 * cliente (ID + secreto van juntos) y el developer token. Cada una dice de
 * dónde sale. Ni el secreto ni el developer token vuelven nunca enteros: la
 * pantalla ve sus cuatro últimos caracteres.
 *
 * Este fichero no importa nada del resto del módulo: lo leen el cliente de
 * Google Ads, la conexión del campus y la tarea de tokens, y así no hay
 * círculos.
 */

export const SERVICIO_APP = 'google_ads_app';
const TOKEN = 'https://oauth2.googleapis.com/token';

const limpio = (v) => String(v ?? '').trim();
const cola = (v) => (v ? `••••${String(v).slice(-4)}` : null);

/** Lo del `.env`, de respaldo. */
export function delServidor(env = process.env) {
  return {
    clientId: limpio(env.GOOGLE_OAUTH_CLIENT_ID),
    clientSecret: limpio(env.GOOGLE_OAUTH_CLIENT_SECRET),
    developerToken: limpio(env.GOOGLE_ADS_DEVELOPER_TOKEN),
  };
}

/** El valor guardado → { clientId, clientSecret, developerToken }. */
export function leerValor(texto) {
  try {
    const o = JSON.parse(texto || '{}');
    return {
      clientId: limpio(o.client_id),
      clientSecret: limpio(o.client_secret),
      developerToken: limpio(o.developer_token),
    };
  } catch {
    return { clientId: '', clientSecret: '', developerToken: '' };
  }
}

async function filaDeLaApp() {
  try {
    const { rows } = await query(
      `SELECT ac.id, ac.metadata, ac.updated_at, ac.last_tested_at, ac.last_test_result,
              u.nombre AS puesta_por
         FROM api_credentials ac
         LEFT JOIN users u ON u.id = (ac.metadata->>'updated_by')::int
        WHERE ac.service = $1 AND ac.project_id IS NULL AND ac.active = true
          AND COALESCE(ac.metadata->>'entorno', 'produccion') = 'produccion'
        LIMIT 1`,
      [SERVICIO_APP]
    );
    return { fila: rows[0] || null, faltaMigracion: false };
  } catch (err) {
    // 22P02: el enum aún no tiene `google_ads_app` (migración 352 sin aplicar).
    if (err?.code === '22P02') return { fila: null, faltaMigracion: true };
    throw err;
  }
}

async function guardada({ marcar = false } = {}) {
  try {
    const v = await getDecryptedValue(SERVICIO_APP, null, { marcar, soloProduccion: true });
    return v ? leerValor(v) : null;
  } catch (err) {
    // 22P02: sin la 352. Cualquier otro fallo al leerla tampoco puede dejar al CRM
    // sin Google Ads: se sigue con el `.env`, como antes de la #1273.
    if (err?.code !== '22P02') logger.warn({ err: err.message }, 'App de Google: no se pudo leer la de la pantalla; se usa el .env');
    return null;
  }
}

/**
 * La app que se usa ahora: lo de la pantalla y, pieza a pieza, si no hay, el
 * `.env`. → { clientId, clientSecret, developerToken, origen: { cliente, developer_token } }
 * con origen 'pantalla' | 'servidor' | null.
 */
export async function appDeGoogle({ marcar = true, env = process.env } = {}) {
  const p = await guardada({ marcar });
  const s = delServidor(env);
  const clienteEnPantalla = !!(p?.clientId && p?.clientSecret);
  const cliente = clienteEnPantalla ? p : s;
  const developerToken = p?.developerToken || s.developerToken;
  return {
    clientId: cliente.clientId,
    clientSecret: cliente.clientSecret,
    developerToken,
    origen: {
      cliente: clienteEnPantalla ? 'pantalla' : (s.clientId && s.clientSecret ? 'servidor' : null),
      developer_token: p?.developerToken ? 'pantalla' : (s.developerToken ? 'servidor' : null),
    },
  };
}

/** Lo que pinta el apartado de la tarjeta. Nunca el secreto ni el developer token. */
export async function estadoApp({ redirectUri = null, env = process.env } = {}) {
  const [{ fila, faltaMigracion }, app] = await Promise.all([filaDeLaApp(), appDeGoogle({ marcar: false, env })]);
  const s = delServidor(env);
  const meta = fila?.metadata || {};
  const prueba = fila?.last_tested_at
    ? { at: fila.last_tested_at, ok: fila.last_test_result === 'ok', mensaje: meta.ultima_prueba_mensaje || null }
    : null;
  return {
    falta_migracion: faltaMigracion,
    guardada: !!fila,
    cliente: {
      configurado: !!(app.clientId && app.clientSecret),
      origen: app.origen.cliente,
      // El ID de cliente no es secreto (sale en la dirección de Google al conectar).
      client_id: app.clientId || null,
      secreto: app.origen.cliente === 'pantalla' ? (meta.cola_secreto || '••••') : cola(s.clientSecret),
      servidor_tiene: !!(s.clientId && s.clientSecret),
    },
    developer_token: {
      configurado: !!app.developerToken,
      origen: app.origen.developer_token,
      valor: app.origen.developer_token === 'pantalla' ? (meta.cola_developer || '••••') : cola(s.developerToken),
      servidor_tiene: !!s.developerToken,
    },
    redirect_uri: redirectUri,
    puesta_por: fila?.puesta_por || null,
    actualizada_at: fila?.updated_at || null,
    ultima_prueba: prueba,
  };
}

/** Lo mismo que comprueba la pantalla: el ID de un cliente OAuth web de Google. */
export function idDeClienteValido(v) {
  return /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(limpio(v));
}

/**
 * Guarda el ID y el secreto del cliente y el developer token. Lo que llega
 * vacío se queda como estaba (para cambiar solo una pieza). → { nueva }
 */
export async function guardarApp({ client_id, client_secret, developer_token }, userId) {
  const { fila, faltaMigracion } = await filaDeLaApp();
  if (faltaMigracion) {
    throw new AppError('Falta aplicar la migración 352 en este servidor: hasta entonces la app de Google no se puede guardar.', 409, 'FALTA_MIGRACION');
  }
  const antes = (fila ? await guardada() : null) || { clientId: '', clientSecret: '', developerToken: '' };
  const clientId = limpio(client_id) || antes.clientId;
  const clientSecret = limpio(client_secret) || antes.clientSecret;
  const developerToken = limpio(developer_token) || antes.developerToken;
  if (clientId && !idDeClienteValido(clientId)) {
    throw new AppError('El ID de cliente es el de Google Cloud › Credenciales › «ID de cliente de OAuth»: acaba en .apps.googleusercontent.com.', 400, 'VALIDATION_ERROR');
  }
  if (!!clientId !== !!clientSecret) {
    throw new AppError('El ID de cliente y su secreto van juntos: pon los dos.', 400, 'VALIDATION_ERROR');
  }
  if (!clientId && !developerToken) {
    throw new AppError('No hay nada que guardar: pon el cliente OAuth (ID y secreto), el developer token o los dos.', 400, 'VALIDATION_ERROR');
  }
  await upsert({
    project_id: null,
    service: SERVICIO_APP,
    value: JSON.stringify({
      ...(clientId ? { client_id: clientId, client_secret: clientSecret } : {}),
      ...(developerToken ? { developer_token: developerToken } : {}),
    }),
    metadata: {
      client_id: clientId || null,
      cola_secreto: cola(clientSecret),
      cola_developer: cola(developerToken),
      ultima_prueba_mensaje: null,
    },
    userId,
    entorno: 'produccion',
  });
  // Otra app: la prueba de antes ya no dice nada de esta.
  await query(
    `UPDATE api_credentials SET last_tested_at = NULL, last_test_result = NULL
      WHERE service = $1 AND project_id IS NULL AND active = true`,
    [SERVICIO_APP]
  );
  return {
    nueva: !fila,
    // Qué piezas cambiaron, para el Registro (sin valores).
    cambiado: {
      cliente: clientId !== antes.clientId || clientSecret !== antes.clientSecret,
      developer_token: developerToken !== antes.developerToken,
    },
  };
}

/** «Quitar»: la de la pantalla deja de usarse (si el servidor tiene, se usa esa). */
export async function quitarApp() {
  const { fila, faltaMigracion } = await filaDeLaApp();
  if (faltaMigracion || !fila) return { habia: false };
  await query(`UPDATE api_credentials SET active = false, updated_at = NOW() WHERE id = $1`, [fila.id]);
  return { habia: true, id: fila.id };
}

/**
 * «Probar» el cliente OAuth con una llamada real a Google, sin token de nadie:
 * se pide renovar un refresh token inventado. Si Google contesta `invalid_grant`
 * es que ha reconocido el cliente (ID y secreto bien) y solo rechaza el token;
 * `invalid_client` / `unauthorized_client`, que el cliente no vale.
 *
 * Con `client_id` y `client_secret` prueba esos (antes de guardar); sin ellos,
 * los que se están usando, y apunta el resultado si son los de la pantalla.
 * El developer token no se puede probar sin una cuenta: lo prueba «Probar» de
 * cada campus. → { ok, mensaje }
 */
export async function probarApp({ client_id, client_secret } = {}, { fetchImpl = fetch, env = process.env } = {}) {
  const deFuera = !!(limpio(client_id) && limpio(client_secret));
  const app = deFuera
    ? { clientId: limpio(client_id), clientSecret: limpio(client_secret), origen: { cliente: 'formulario' } }
    : await appDeGoogle({ marcar: false, env });
  const r = await (async () => {
    if (!app.clientId || !app.clientSecret) {
      return { ok: false, mensaje: 'Falta el cliente OAuth: pon su ID y su secreto (Google Cloud › Credenciales › «ID de cliente de OAuth»).' };
    }
    if (!idDeClienteValido(app.clientId)) {
      return { ok: false, mensaje: 'Ese ID de cliente no tiene la forma de Google: acaba en .apps.googleusercontent.com.' };
    }
    let res; let body = {};
    try {
      res = await fetchImpl(TOKEN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: app.clientId, client_secret: app.clientSecret,
          refresh_token: 'crm-prueba-del-cliente-1273', grant_type: 'refresh_token',
        }),
      });
      body = await res.json().catch(() => ({}));
    } catch {
      return { ok: false, mensaje: 'No se ha podido hablar con Google (red o tiempo de espera). Vuelve a probar en un momento.' };
    }
    const error = String(body?.error || '');
    if (error === 'invalid_grant') {
      const dev = app.developerToken !== undefined && !deFuera
        ? (app.developerToken ? ' El developer token se comprueba con «Probar» de cada campus.' : ' Falta el developer token: sin él no se lee ninguna cuenta.')
        : '';
      return { ok: true, mensaje: `Google reconoce el cliente OAuth (ID y secreto correctos).${dev}` };
    }
    if (error === 'invalid_client' || error === 'unauthorized_client') {
      return { ok: false, mensaje: 'Google no reconoce el cliente: el ID o el secreto no son los de Google Cloud › Credenciales, o el cliente se ha borrado.' };
    }
    if (res?.ok) return { ok: true, mensaje: 'Google reconoce el cliente OAuth.' };
    return { ok: false, mensaje: `Google ha contestado con un error: ${error || `HTTP ${res?.status}`}${body?.error_description ? ` (${body.error_description})` : ''}.` };
  })();
  if (!deFuera && app.origen?.cliente === 'pantalla') {
    await query(
      `UPDATE api_credentials
          SET last_tested_at = NOW(), last_test_result = $2,
              metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('ultima_prueba_mensaje', $3::text)
        WHERE service = $1 AND project_id IS NULL AND active = true`,
      [SERVICIO_APP, r.ok ? 'ok' : 'failed', r.mensaje.slice(0, 1000)]
    );
  }
  return r;
}
