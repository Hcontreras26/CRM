import crypto from 'node:crypto';
import { query } from '../../shared/config/db.js';
import { AppError } from '../../shared/utils/AppError.js';
import { logger } from '../../shared/utils/logger.js';
import { encrypt, decrypt } from '../../shared/utils/crypto.js';
import * as credenciales from '../credentials/credentials.model.js';
import { leerCredencialGoogleAds, refreshGoogleAdsAccessToken } from '../../shared/services/googleAds.service.js';
import { estadoDe } from '../integrations/google.service.js';
import { buscar, consultas } from './google-ads.client.js';
import { SERVICIO, interruptorDe, campusConLaCuenta, mensajeCuentaRepetida } from './google-ads.service.js';
import { appDeGoogle } from './google-ads.app.js';

/**
 * GOOGLE ADS EN «INTEGRACIONES DEL CAMPUS» (Diego, 27/11, en la PR #1145).
 *
 * Antes solo se podía pegar un JSON a mano en Claves. Ahora la tarjeta del
 * campus pide el ID de cliente (y el de la MCC si se entra por una) y
 * «Conectar con Google» trae el `refresh_token` solo (OAuth con el cliente de
 * la app: el de «App de Google del CRM» o, si no, GOOGLE_OAUTH_CLIENT_ID /
 * _SECRET del `.env`; ver google-ads.app.js, CRM#1273). Se guarda EN EL MISMO SITIO Y CON
 * EL MISMO FORMATO que ya lee la sincronización:
 *
 *   api_credentials · service `google_ads` · project_id del campus · «produccion»
 *   · valor cifrado (AES-256-GCM) = {"refresh_token","customer_id","login_customer_id"}
 *
 * Lo que NUNCA sale de aquí: el `refresh_token` (ni entero ni un trozo). La
 * pantalla recibe los ids, con qué cuenta de Google se autorizó y el estado.
 * Para no descifrar al enseñarlo, los ids van también en `metadata`.
 *
 * Quitar NO revoca el permiso en Google: el mismo usuario de Google puede haber
 * autorizado otros campus con el mismo cliente OAuth, y revocar el token los
 * dejaría a todos sin datos. Se desactiva la credencial y ya.
 */

const AUTORIZAR = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN = 'https://oauth2.googleapis.com/token';
const ALCANCE = 'https://www.googleapis.com/auth/adwords openid email';
const VIDA_DEL_CONECTAR_MS = 10 * 60 * 1000;

/** La pantalla de Integraciones en el frontal (la misma que usa Monitask). */
export const RUTA_INTEGRACIONES = '/finanzas/integraciones';

// ─── Los ids de cliente ─────────────────────────────────────────────────────

/** «123-456-7890», «123 456 7890», «1234567890» → «1234567890». null si no son 10 cifras. */
export function normalizarIdCliente(valor) {
  const s = String(valor ?? '').trim();
  if (!/^[\d\s-]+$/.test(s)) return null;
  const n = s.replace(/[^0-9]/g, '');
  return /^\d{10}$/.test(n) ? n : null;
}

/** «1234567890» → «123-456-7890», como lo enseña Google Ads. */
export function formatearIdCliente(n) {
  const s = String(n ?? '').replace(/[^0-9]/g, '');
  return s.length === 10 ? `${s.slice(0, 3)}-${s.slice(3, 6)}-${s.slice(6)}` : (s || null);
}

/** Los dos ids, ya validados. Lanza 400 en castellano. */
export function leerIds({ customer_id, login_customer_id }) {
  const cliente = normalizarIdCliente(customer_id);
  if (!cliente) {
    throw new AppError('El ID de cliente son 10 cifras, como lo enseña Google Ads arriba a la derecha: 123-456-7890.', 400, 'GOOGLE_ADS_ID_INVALIDO');
  }
  let mcc = null;
  if (login_customer_id != null && String(login_customer_id).trim() !== '') {
    mcc = normalizarIdCliente(login_customer_id);
    if (!mcc) throw new AppError('El ID de la MCC también son 10 cifras (123-456-7890). Déjalo vacío si no entras por una cuenta de administrador.', 400, 'GOOGLE_ADS_MCC_INVALIDA');
    if (mcc === cliente) mcc = null; // la propia cuenta no es su MCC
  }
  return { customerId: cliente, loginCustomerId: mcc };
}

// ─── Direcciones ────────────────────────────────────────────────────────────

/**
 * La «URI de redireccionamiento autorizada» que hay que añadir al cliente OAuth
 * en Google Cloud: la API de ESTE CRM + /api/google-ads/oauth/callback.
 * GOOGLE_ADS_REDIRECT_URI la fija a mano; si no, sale de CRM_BASE_URL.
 */
export function redirectUri(env = process.env) {
  const fija = String(env.GOOGLE_ADS_REDIRECT_URI || '').trim();
  if (fija) return fija;
  const base = String(env.CRM_BASE_URL || '').trim().replace(/\/+$/, '');
  return base ? `${base}/api/google-ads/oauth/callback` : null;
}

export function urlDeVuelta(resultado, motivo = null, env = process.env) {
  const base = String(env.CRM_BASE_URL || '').trim().replace(/\/+$/, '');
  const qs = new URLSearchParams({ google_ads: resultado, ...(motivo ? { motivo } : {}) });
  return `${base}${RUTA_INTEGRACIONES}?${qs}`;
}

/**
 * Lo que falta para «Conectar con Google», o null si nada. `app` es la de
 * `appDeGoogle()` (la pantalla o el `.env`, CRM#1273).
 */
export function faltaParaOAuth(app, env = process.env) {
  if (!app?.clientId || !app?.clientSecret) return 'el cliente OAuth de Google (ponlo en «App de Google del CRM», más abajo)';
  if (!redirectUri(env)) return 'CRM_BASE_URL (o GOOGLE_ADS_REDIRECT_URI) en el servidor';
  return null;
}

// ─── El `state` del OAuth ───────────────────────────────────────────────────

const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64url = (s) => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

/**
 * El `state` va CIFRADO y firmado (AES-256-GCM con ENCRYPTION_KEY): lleva el
 * campus, quien pulsó, los ids pedidos, el `code_verifier` de PKCE y la
 * caducidad. Sin tabla: nadie puede fabricar uno ni leer el verifier.
 */
export function sellarEstado(datos) {
  const { encrypted, iv, authTag } = encrypt(JSON.stringify(datos));
  return b64url(Buffer.concat([Buffer.from(iv, 'hex'), Buffer.from(authTag, 'hex'), Buffer.from(encrypted, 'hex')]));
}

export function abrirEstado(state) {
  try {
    const b = deB64url(state);
    if (b.length < 33) return null;
    const texto = decrypt(b.subarray(32).toString('hex'), b.subarray(0, 16).toString('hex'), b.subarray(16, 32).toString('hex'));
    const o = JSON.parse(texto);
    return o && typeof o === 'object' ? o : null;
  } catch {
    return null;
  }
}

// ─── La credencial guardada ─────────────────────────────────────────────────

/** La fila de producción del campus, o null. Sin el valor cifrado. */
async function filaDe(projectId) {
  const { rows } = await query(
    `SELECT ac.id, ac.metadata, ac.updated_at, ac.last_tested_at, ac.last_test_result,
            quien.nombre AS puesta_por
       FROM api_credentials ac
       LEFT JOIN users quien ON quien.id = (ac.metadata->>'updated_by')::int
      WHERE ac.service = $1 AND ac.project_id = $2 AND ac.active = true
        AND COALESCE(ac.metadata->>'entorno', 'produccion') = 'produccion'
      ORDER BY ac.updated_at DESC NULLS LAST
      LIMIT 1`,
    [SERVICIO, projectId]
  );
  return rows[0] || null;
}

/** El valor guardado ya leído. Uso interno: lleva el refresh token. */
async function guardada(projectId) {
  const valor = await credenciales.getDecryptedValue(SERVICIO, projectId, { marcar: false, soloProduccion: true });
  return valor ? leerCredencialGoogleAds(valor) : null;
}

async function sincronizacionDe(projectId) {
  try {
    const { rows } = await query(
      `SELECT g.nombre, g.moneda, g.last_synced_at, g.last_status, g.last_error, g.updated_at,
              g.sync_activo, g.sync_cambiado_at, u.nombre AS sync_cambiado_por
         FROM google_ads_cuentas g
         LEFT JOIN users u ON u.id = g.sync_cambiado_por
        WHERE g.project_id = $1`,
      [projectId]
    );
    return rows[0] || null;
  } catch {
    return null; // sin la 335 no hay sincronización que enseñar
  }
}

/** Lo que enseña la tarjeta. Nunca el refresh token. */
export async function estado(projectId, env = process.env) {
  const fila = await filaDe(projectId);
  const meta = fila?.metadata || {};
  let customerId = meta.customer_id || null;
  let loginCustomerId = meta.login_customer_id || null;
  let autorizada = meta.autorizada != null ? meta.autorizada === true : null;
  // Credencial puesta antes desde Claves: sin los ids en metadata.
  if (fila && (!customerId || autorizada == null)) {
    const c = await guardada(projectId);
    customerId = customerId || c?.customerId || null;
    loginCustomerId = loginCustomerId || c?.loginCustomerId || null;
    autorizada = !!c?.refreshToken;
  }
  const prueba = fila?.last_tested_at
    ? { at: fila.last_tested_at, ok: fila.last_test_result === 'ok', mensaje: meta.ultima_prueba_mensaje || null }
    : null;
  const sync = fila ? await sincronizacionDe(projectId) : null;
  // La automática del campus (revisión de Diego del 01/12): lo de la tarjeta
  // manda; si nadie la ha tocado, GOOGLE_ADS_SYNC_ACTIVO; y si no, apagada.
  const interruptor = interruptorDe(sync);
  const app = await appDeGoogle({ marcar: false, env });
  const falta = faltaParaOAuth(app, env);
  return {
    conectada: !!fila,
    estado: estadoDe({ conectada: !!fila, prueba, sync }),
    customer_id: fila ? formatearIdCliente(customerId) : null,
    login_customer_id: fila ? formatearIdCliente(loginCustomerId) : null,
    autorizada: !!fila && !!autorizada,
    autorizada_con: fila ? (meta.google_email || null) : null,
    origen: fila ? (meta.origen || 'claves') : null,
    cuenta: sync?.nombre ? { nombre: sync.nombre, moneda: sync.moneda || null } : null,
    puesta_por: fila?.puesta_por || null,
    actualizada_at: fila?.updated_at || null,
    ultima_prueba: prueba,
    ultima_sincronizacion: sync
      ? { at: sync.last_synced_at, estado: sync.last_status, error: sync.last_error || null }
      : null,
    sincronizacion_activa: interruptor.activo,
    automatica: {
      activa: interruptor.activo,
      origen: interruptor.origen,
      variable: 'GOOGLE_ADS_SYNC_ACTIVO',
      cambiada_por: sync?.sync_cambiado_por || null,
      cambiada_at: sync?.sync_cambiado_at || null,
      cada_horas: 3,
    },
    developer_token: !!app.developerToken,
    oauth: { disponible: !falta, falta, redirect_uri: redirectUri(env) },
  };
}

async function escribir(projectId, { customerId, loginCustomerId, refreshToken, origen, googleEmail }, userId) {
  const antes = await guardada(projectId);
  await credenciales.upsert({
    project_id: projectId,
    service: SERVICIO,
    value: JSON.stringify({
      refresh_token: refreshToken,
      customer_id: customerId,
      ...(loginCustomerId ? { login_customer_id: loginCustomerId } : {}),
    }),
    entorno: 'produccion',
    userId,
    metadata: {
      customer_id: customerId,
      login_customer_id: loginCustomerId,
      autorizada: true,
      origen,
      ...(googleEmail !== undefined ? { google_email: googleEmail } : {}),
      ultima_prueba_mensaje: null,
    },
  });
  // La prueba anterior era de otra cuenta o de otro permiso: ya no vale.
  await query(
    `UPDATE api_credentials SET last_tested_at = NULL, last_test_result = NULL
      WHERE service = $1 AND project_id = $2 AND active = true
        AND COALESCE(metadata->>'entorno', 'produccion') = 'produccion'`,
    [SERVICIO, projectId]
  );
  // Otra cuenta: el histórico de la anterior no es de esta, se vuelve a traer entero.
  if (antes?.customerId && antes.customerId !== customerId) {
    await query(`UPDATE google_ads_cuentas SET backfill_done = false, updated_at = NOW() WHERE project_id = $1`, [projectId])
      .catch(() => { /* sin la 335 no hay histórico */ });
  }
  return { nueva: !antes };
}

async function noEsDeOtroCampus(customerId, projectId) {
  const otro = await campusConLaCuenta(customerId, projectId);
  if (otro) throw new AppError(mensajeCuentaRepetida(formatearIdCliente(customerId), otro), 409, 'GOOGLE_ADS_CUENTA_REPETIDA');
}

/**
 * Cambia los ids del campus. El refresh token se queda el guardado, salvo que
 * se pegue uno a mano (para quien no pueda usar «Conectar con Google»).
 */
export async function guardar(projectId, { customer_id, login_customer_id, refresh_token }, userId) {
  const { customerId, loginCustomerId } = leerIds({ customer_id, login_customer_id });
  await noEsDeOtroCampus(customerId, projectId);
  const antes = await guardada(projectId);
  const pegado = String(refresh_token ?? '').trim();
  const token = pegado || antes?.refreshToken;
  if (!token) {
    throw new AppError('Falta autorizar: pulsa «Conectar con Google» (o pega el refresh token si no puedes usar el botón).', 400, 'GOOGLE_ADS_SIN_AUTORIZAR');
  }
  const meta = (await filaDe(projectId))?.metadata || {};
  return escribir(projectId, {
    customerId, loginCustomerId, refreshToken: token,
    origen: pegado ? 'manual' : (meta.origen || 'integraciones'),
    // Con un token pegado ya no se sabe de qué cuenta de Google es.
    googleEmail: pegado ? null : undefined,
  }, userId);
}

export async function quitar(projectId) {
  const fila = await filaDe(projectId);
  if (!fila) throw new AppError('Este campus no tiene Google Ads conectado.', 404, 'NOT_FOUND');
  await credenciales.remove(fila.id);
  return { id: fila.id };
}

// ─── Probar ────────────────────────────────────────────────────────────────

/** El error de Google, en castellano y con qué hacer. */
export function explicarError(err, { customerId, loginCustomerId } = {}) {
  const codigo = String(err?.codigoGoogle || '');
  const msg = String(err?.message || err || '');
  const cuenta = customerId ? `la cuenta ${formatearIdCliente(customerId)}` : 'la cuenta';
  if (codigo === 'invalid_grant' || /invalid_grant/.test(msg)) {
    return 'Google ya no acepta la autorización: se retiró el acceso, se cambió la contraseña o caducó. Vuelve a pulsar «Conectar con Google».';
  }
  if (codigo === 'invalid_client' || codigo === 'unauthorized_client' || /invalid_client|unauthorized_client/.test(msg)) {
    return 'Google no reconoce el cliente OAuth del CRM: o se borró en Google Cloud, o el token se sacó con otro cliente. Revísalo en «App de Google del CRM» (más abajo) y vuelve a conectar.';
  }
  if (codigo === 'missing_oauth_config') {
    return 'Falta el cliente OAuth de Google: ponlo en «App de Google del CRM» (más abajo).';
  }
  if (codigo === 'DEVELOPER_TOKEN_NOT_APPROVED') {
    return 'El developer token del CRM solo tiene «Acceso de prueba»: con él solo se leen cuentas de prueba. Hay que pedir el «Acceso básico» en la MCC › Herramientas › Centro de API.';
  }
  if (/DEVELOPER_TOKEN/.test(codigo) || /developer token/i.test(msg)) {
    return `Google no acepta el developer token del CRM (${codigo || msg}). Revísalo en «App de Google del CRM»: es el de la MCC › Herramientas › Centro de API.`;
  }
  if (codigo === 'USER_PERMISSION_DENIED') {
    return loginCustomerId
      ? `La cuenta de Google que autorizó no puede entrar en ${cuenta} a través de la MCC ${formatearIdCliente(loginCustomerId)}. Revisa que ${cuenta} cuelgue de esa MCC y que ese usuario tenga acceso a la MCC.`
      : `La cuenta de Google que autorizó no tiene acceso a ${cuenta}. Si entras por una MCC, pon su ID en «ID de la MCC»; si no, autoriza con un usuario de esa cuenta de Google Ads.`;
  }
  if (codigo === 'CUSTOMER_NOT_ENABLED') {
    return `${cuenta[0].toUpperCase()}${cuenta.slice(1)} no está activa en Google Ads (cancelada, suspendida o sin terminar de configurar).`;
  }
  if (codigo === 'CUSTOMER_NOT_FOUND' || codigo === 'INVALID_CUSTOMER_ID') {
    return `Google Ads no encuentra ${cuenta}. Revisa el ID: es el de arriba a la derecha en Google Ads (123-456-7890).`;
  }
  if (codigo === 'NOT_ADS_USER') {
    return 'La cuenta de Google con la que se autorizó no tiene Google Ads. Vuelve a conectar con un usuario que entre en esta cuenta (o en su MCC).';
  }
  if (codigo === 'GOOGLE_ADS_SIN_DEVELOPER_TOKEN' || err?.code === 'GOOGLE_ADS_SIN_DEVELOPER_TOKEN') {
    return 'Falta el developer token (el de la MCC › Herramientas › Centro de API): ponlo en «App de Google del CRM». Sin él no se puede pedir nada a Google Ads.';
  }
  if (/fetch failed|ENOTFOUND|ECONNRESET|ETIMEDOUT|EAI_AGAIN|network/i.test(msg) || codigo === 'network_error') {
    return 'No se ha podido hablar con Google (red o tiempo de espera). Vuelve a probar en un momento.';
  }
  return `Google Ads ha contestado con un error: ${msg.replace(/^Google Ads: /, '')}`;
}

/**
 * «Probar»: UNA llamada real y mínima — renovar el token y leer el nombre y la
 * moneda de la cuenta. Anota el resultado en la credencial. No lanza por un
 * fallo de Google: devuelve { ok, mensaje }.
 */
export async function probar(projectId, { fetchImpl = fetch } = {}) {
  const fila = await filaDe(projectId);
  if (!fila) throw new AppError('Este campus no tiene Google Ads conectado.', 404, 'NOT_FOUND');
  const c = await guardada(projectId);
  const ctx = { customerId: c?.customerId, loginCustomerId: c?.loginCustomerId || (process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID || '').replace(/[^0-9]/g, '') || null };
  let r;
  try {
    const app = await appDeGoogle({ marcar: false });
    if (!c || c.error) throw new AppError(c?.error || 'La credencial guardada no se puede leer.', 400, 'GOOGLE_ADS_CREDENCIAL_INVALIDA');
    if (!c.customerId) {
      r = { ok: false, mensaje: 'Falta el ID de cliente (123-456-7890): escríbelo y guarda.' };
    } else if (!c.refreshToken) {
      r = { ok: false, mensaje: 'Falta autorizar: pulsa «Conectar con Google».' };
    } else {
      const otro = await campusConLaCuenta(c.customerId, projectId);
      if (otro) {
        r = { ok: false, mensaje: mensajeCuentaRepetida(formatearIdCliente(c.customerId), otro) };
      } else if (!app.developerToken) {
        r = { ok: false, mensaje: explicarError({ code: 'GOOGLE_ADS_SIN_DEVELOPER_TOKEN' }) };
      } else {
        const t = await refreshGoogleAdsAccessToken({
          clientId: app.clientId,
          clientSecret: app.clientSecret,
          refreshToken: c.refreshToken,
        });
        if (!t.ok) {
          const e = new Error(t.message); e.codigoGoogle = t.code;
          throw e;
        }
        const cred = { ...c, loginCustomerId: ctx.loginCustomerId };
        const [f] = await buscar(cred, consultas('2000-01-01', '2000-01-01').cuenta, { fetchImpl, token: t.accessToken });
        const nombre = f?.customer?.descriptiveName || formatearIdCliente(c.customerId);
        const moneda = f?.customer?.currencyCode || '—';
        r = { ok: true, mensaje: `Conectado: se lee la cuenta «${nombre}» (${formatearIdCliente(c.customerId)}, ${moneda})${ctx.loginCustomerId ? ` a través de la MCC ${formatearIdCliente(ctx.loginCustomerId)}` : ''}.` };
      }
    }
  } catch (err) {
    r = { ok: false, mensaje: err?.code === 'GOOGLE_ADS_CREDENCIAL_INVALIDA' ? err.message : explicarError(err, ctx) };
  }
  await query(
    `UPDATE api_credentials
        SET last_tested_at = NOW(), last_test_result = $2,
            metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('ultima_prueba_mensaje', $3::text)
      WHERE id = $1`,
    [fila.id, r.ok ? 'ok' : 'failed', r.mensaje.slice(0, 1000)]
  );
  return r;
}

// ─── «Conectar con Google» ─────────────────────────────────────────────────

/** La dirección de Google a la que se manda a quien pulsa «Conectar con Google». */
export async function iniciarAutorizacion(projectId, userId, ids, env = process.env) {
  const { customerId, loginCustomerId } = leerIds(ids);
  const app = await appDeGoogle({ marcar: false, env });
  const falta = faltaParaOAuth(app, env);
  if (falta) throw new AppError(`Para «Conectar con Google» falta ${falta}.`, 409, 'GOOGLE_ADS_SIN_OAUTH');
  await noEsDeOtroCampus(customerId, projectId);
  const verifier = b64url(crypto.randomBytes(48));
  const state = sellarEstado({
    p: projectId, u: userId, c: customerId, m: loginCustomerId, v: verifier,
    exp: Date.now() + VIDA_DEL_CONECTAR_MS,
  });
  const qs = new URLSearchParams({
    client_id: app.clientId,
    redirect_uri: redirectUri(env),
    response_type: 'code',
    scope: ALCANCE,
    access_type: 'offline',
    // Sin «consent» Google no vuelve a dar refresh token a quien ya autorizó otro campus.
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
    code_challenge: b64url(crypto.createHash('sha256').update(verifier).digest()),
    code_challenge_method: 'S256',
  });
  return { url: `${AUTORIZAR}?${qs}` };
}

/** El correo de quien autorizó, del `id_token` que da Google (viene directo de Google, por TLS). */
export function correoDelIdToken(idToken) {
  try {
    const cuerpo = JSON.parse(deB64url(String(idToken).split('.')[1]).toString('utf8'));
    return typeof cuerpo?.email === 'string' ? cuerpo.email : null;
  } catch {
    return null;
  }
}

/**
 * La vuelta de Google. Devuelve { ok } o { ok: false, motivo } y nunca lanza:
 * el navegador tiene que volver a Integraciones pase lo que pase.
 *
 *   estado_no_valido / caducado   el `state` no es de un «Conectar» vivo
 *   denegado      quien autorizaba dijo que no en Google
 *   sin_codigo    Google no mandó el código
 *   sin_refresh   Google no dio refresh token
 *   token         Google no cambió el código (cliente OAuth o redirect mal)
 *   repetida      la cuenta ya está en otro campus
 */
export async function completarAutorizacion({ code, state, error }, { fetchImpl = fetch, env = process.env } = {}) {
  const s = state ? abrirEstado(state) : null;
  if (!s?.p || !s?.c || !s?.v) return { ok: false, motivo: 'estado_no_valido' };
  if (!s.exp || s.exp < Date.now()) return { ok: false, motivo: 'caducado' };
  if (error) return { ok: false, motivo: 'denegado' };
  if (!code) return { ok: false, motivo: 'sin_codigo' };
  let t;
  const app = await appDeGoogle({ marcar: false, env });
  try {
    const res = await fetchImpl(TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: app.clientId || '',
        client_secret: app.clientSecret || '',
        redirect_uri: redirectUri(env) || '',
        grant_type: 'authorization_code',
        code_verifier: s.v,
      }),
    });
    t = await res.json().catch(() => ({}));
    if (!res.ok) {
      logger.warn({ error: t?.error, detalle: t?.error_description }, 'Google Ads: Google no cambió el código del OAuth');
      return { ok: false, motivo: 'token' };
    }
  } catch (err) {
    logger.warn({ err: err.message }, 'Google Ads: la vuelta del OAuth falló');
    return { ok: false, motivo: 'token' };
  }
  if (!t?.refresh_token) return { ok: false, motivo: 'sin_refresh' };
  try {
    const otro = await campusConLaCuenta(s.c, s.p);
    if (otro) return { ok: false, motivo: 'repetida' };
    await escribir(s.p, {
      customerId: s.c, loginCustomerId: s.m || null, refreshToken: t.refresh_token,
      origen: 'integraciones', googleEmail: correoDelIdToken(t.id_token),
    }, s.u || null);
  } catch (err) {
    logger.warn({ err: err.message }, 'Google Ads: no se pudo guardar la autorización');
    return { ok: false, motivo: 'error' };
  }
  // Se prueba ya: al volver, la tarjeta enseña si funciona.
  await probar(s.p, { fetchImpl }).catch(() => {});
  return { ok: true, projectId: s.p, userId: s.u || null };
}
