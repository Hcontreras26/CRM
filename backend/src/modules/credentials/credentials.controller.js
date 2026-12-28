import * as model from './credentials.model.js';
import { upsertCredentialSchema, listCredentialsSchema } from './credentials.validation.js';
import { AppError } from '../../shared/utils/AppError.js';
import { query } from '../../shared/config/db.js';
import { decrypt } from '../../shared/utils/crypto.js';
import { probarCredencial as probarCredencialGoogleAds } from '../google-ads/google-ads.client.js';
import { campusConLaCuenta, mensajeCuentaRepetida } from '../google-ads/google-ads.service.js';
import { leerCredencialGoogleAds } from '../../shared/services/googleAds.service.js';
import { anotar, historial, ACCIONES } from './credentials.registro.js';
import { veTodoElCrm, campusDeLaPersona } from '../../shared/utils/ambito.js';
import { claveDeIA, ORIGENES, DONDE_SE_CONFIGURA, probarClaveDeIA } from './clave-ia.js';
import { probarCredencial as probarCredencialGA4 } from '../google-analytics/google-analytics.client.js';
import { probarCredencial as probarCredencialGSC } from '../search-console/search-console.client.js';

/**
 * Lo que ve de las claves quien no ve todo el CRM (CRM#632).
 *
 * Diego, 03/11: «el admin debe ver todo de todo», pero cada uno con los datos
 * de sus campus. Superadmin y soporte, todo. El admin, las claves de SUS campus
 * y que existen las generales (la de Claude, por ejemplo: Informes pregunta si
 * está puesta), sin los cuatro últimos caracteres de esas, que no son suyas.
 * Guardar, probar, borrar y revelar siguen siendo de soporte: otro permiso.
 */
async function recortar(req, filas, { generales = true } = {}) {
  if (veTodoElCrm(req.user)) return filas;
  const mios = await campusDeLaPersona(req.user?.userId);
  return filas
    .filter((c) => (c.project_id == null ? generales : mios.includes(Number(c.project_id))))
    .map((c) => (c.project_id == null && 'masked_value' in c
      ? { ...c, cola: null, masked_value: '••••••••' }
      : c));
}

/**
 * GET /api/credentials/ia[?projectId=N] — qué clave de IA se usa DE VERDAD
 * (CRM#893): la del campus, la global de la web o la del servidor. Nunca la
 * clave: solo de dónde sale. Con un campus que no es suyo, la global.
 */
export async function iaEnUso(req, res, next) {
  try {
    let projectId = req.query.projectId ? Number(req.query.projectId) : null;
    if (!Number.isInteger(projectId) || projectId <= 0) projectId = null;
    if (projectId && !veTodoElCrm(req.user)) {
      const mios = await campusDeLaPersona(req.user?.userId);
      if (!mios.includes(projectId)) projectId = null;
    }
    const { origen } = await claveDeIA(projectId, { soloMirar: true });
    res.json({
      success: true,
      data: {
        origen,
        texto: origen ? `La IA usa ${ORIGENES[origen]}.` : `No hay ninguna clave de Claude: la IA no funciona. Se pone en ${DONDE_SE_CONFIGURA}.`,
      },
    });
  } catch (err) { next(err); }
}

export async function list(req, res, next) {
  try {
    const parsed = listCredentialsSchema.safeParse(req.query);
    if (!parsed.success) throw new AppError(parsed.error.errors[0].message, 400, 'VALIDATION_ERROR');
    const creds = await recortar(req, await model.list(parsed.data));
    res.json({ success: true, data: creds });
  } catch (err) { next(err); }
}

export async function upsert(req, res, next) {
  try {
    const parsed = upsertCredentialSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(parsed.error.errors[0].message, 400, 'VALIDATION_ERROR');
    // Se mira si ya existia ANTES de escribir, para poder decir en el registro
    // si esto fue crear o cambiar. Despues ya no se distingue.
    const previas = await model.list({
      projectId: parsed.data.project_id ?? null, service: parsed.data.service,
    });
    const cred = await model.upsert({ ...parsed.data, userId: req.user.userId });
    await anotar(req, previas.length ? ACCIONES.CAMBIAR : ACCIONES.CREAR, {
      id: cred.id, servicio: cred.service,
      projectId: cred.project_id, entorno: cred.metadata?.entorno,
    });
    res.status(201).json({ success: true, data: cred });
  } catch (err) { next(err); }
}

/**
 * GET /api/credentials/:id/revelar — el valor entero, UNA credencial.
 *
 * Llamada aparte del listado y **registrada**, que es lo que pide la #80: «ver
 * el valor entero es una llamada aparte, y queda registrada: quien lo miro y
 * cuando».
 *
 * Se anota ANTES de contestar. Si se anotara despues y algo fallara por medio,
 * el valor habria salido sin dejar rastro — que es justo el caso que no puede
 * darse.
 */
/** Las que no se revelan nunca, ni a soporte. */
const NO_SE_REVELAN = new Set(['google_ads']);

export async function revelar(req, res, next) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) throw new AppError('ID no válido', 400, 'INVALID_ID');
    const cred = await model.revelar(id);
    if (!cred) throw new AppError('Credencial no encontrada', 404, 'NOT_FOUND');
    // Google Ads (#1145, Diego): el refresh token no vuelve nunca a la pantalla
    // ni a la API. Se cambia volviendo a «Conectar con Google» en Integraciones.
    if (NO_SE_REVELAN.has(cred.service)) {
      throw new AppError('Esta credencial no se enseña: lleva el permiso de Google del campus. Para cambiarla, vuelve a conectar en Integraciones del campus.', 403, 'CREDENCIAL_NO_REVELABLE');
    }

    await anotar(req, ACCIONES.VER, {
      id: cred.id, servicio: cred.service,
      projectId: cred.project_id, entorno: cred.entorno,
    });

    res.json({ success: true, data: cred });
  } catch (err) { next(err); }
}

/** GET /api/credentials/paridad — que le falta a un entorno que el otro si tiene. */
export async function paridad(req, res, next) {
  try {
    res.json({ success: true, data: await recortar(req, await model.paridad(), { generales: false }) });
  } catch (err) { next(err); }
}

/** GET /api/credentials/registro — quien ha tocado que. */
export async function registro(req, res, next) {
  try {
    const filas = await historial({ limite: req.query.limit, servicio: req.query.servicio });
    // Cada apunte lleva el campus en `details.project_id`: el admin, solo los suyos.
    const conCampus = filas.map((f) => ({ ...f, project_id: f.details?.project_id ?? null }));
    const quedan = await recortar(req, conCampus, { generales: false });
    res.json({ success: true, data: quedan.map(({ project_id: _p, ...f }) => f) });
  } catch (err) { next(err); }
}

export async function remove(req, res, next) {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) throw new AppError('ID no válido', 400, 'INVALID_ID');
    // Se lee antes de borrar: despues ya no se sabe que era.
    const cred = await model.revelar(id);
    await model.remove(id);
    if (cred) {
      await anotar(req, ACCIONES.BORRAR, {
        id, servicio: cred.service, projectId: cred.project_id, entorno: cred.entorno,
      });
    }
    res.json({ success: true, data: { message: 'Credencial eliminada' } });
  } catch (err) { next(err); }
}

export async function test(req, res, next) {
  const id = parseInt(req.params.id);
  try {
    if (isNaN(id)) throw new AppError('ID no válido', 400, 'INVALID_ID');

    // Carga la fila completa para conocer el `service`. Necesario para decidir
    // si hacemos validacion real (google_ads) o stub.
    const { rows } = await query(
      `SELECT ac.service, ac.project_id, ac.encrypted_value, ac.iv, ac.auth_tag, p.gsc_property
         FROM api_credentials ac LEFT JOIN projects p ON p.id = ac.project_id
        WHERE ac.id = $1`,
      [id]
    );
    const row = rows[0];
    if (!row) throw new AppError('Credencial no encontrada', 404, 'NOT_FOUND');

    if (row.service === 'google_ads') {
      // F2-014: validacion real contra el endpoint OAuth2 de Google. CRM#54: y si
      // la credencial lleva `customer_id`, lee la cuenta con la API de Google Ads.
      let valor;
      try {
        valor = decrypt(row.encrypted_value, row.iv, row.auth_tag);
      } catch (err) {
        await model.recordTestResult(id, 'failed');
        return res.json({ success: true, data: { result: 'failed', message: `Decrypt fallo: ${err.message}` } });
      }
      // Una cuenta va en un solo campus: si no, se pisan el gasto y las campañas.
      const { customerId } = leerCredencialGoogleAds(valor);
      const otro = await campusConLaCuenta(customerId, row.project_id);
      const r = otro
        ? { result: 'failed', code: 'GOOGLE_ADS_CUENTA_REPETIDA', message: mensajeCuentaRepetida(customerId, otro) }
        : await probarCredencialGoogleAds(valor);
      await model.recordTestResult(id, r.result);
      return res.json({ success: true, data: r });
    }

    if (row.service === 'claude') {
      // CRM#893: la clave de IA se prueba contra Anthropic, sin gastar tokens.
      let clave;
      try {
        clave = decrypt(row.encrypted_value, row.iv, row.auth_tag);
      } catch (err) {
        await model.recordTestResult(id, 'failed');
        return res.json({ success: true, data: { result: 'failed', message: `Decrypt fallo: ${err.message}` } });
      }
      const r = await probarClaveDeIA(clave);
      await model.recordTestResult(id, r.result);
      return res.json({ success: true, data: r });
    }

    if (row.service === 'google_analytics') {
      // CRM#55: la cuenta de servicio contra la propiedad de GA4 (un informe de ayer).
      let valor;
      try {
        valor = decrypt(row.encrypted_value, row.iv, row.auth_tag);
      } catch (err) {
        await model.recordTestResult(id, 'failed');
        return res.json({ success: true, data: { result: 'failed', message: `Decrypt fallo: ${err.message}` } });
      }
      const r = await probarCredencialGA4(valor);
      await model.recordTestResult(id, r.result);
      return res.json({ success: true, data: r });
    }

    if (row.service === 'gsc') {
      // CRM#36: la cuenta de servicio contra la propiedad de Search Console (los clics de una semana).
      let valor;
      try {
        valor = decrypt(row.encrypted_value, row.iv, row.auth_tag);
      } catch (err) {
        await model.recordTestResult(id, 'failed');
        return res.json({ success: true, data: { result: 'failed', message: `Decrypt fallo: ${err.message}` } });
      }
      const r = await probarCredencialGSC(valor, row.gsc_property);
      await model.recordTestResult(id, r.result);
      return res.json({ success: true, data: r });
    }

    // Resto de servicios: stub (no prueba la clave contra su servicio).
    await model.recordTestResult(id, 'ok');
    res.json({ success: true, data: { result: 'ok', message: 'Credencial decrypted correctamente. Test real disponible solo para google_ads (F2-014).' } });
  } catch (err) {
    if (err.message?.includes('ENCRYPTION_KEY')) throw err;
    try { await model.recordTestResult(id, 'failed'); } catch {}
    next(err);
  }
}
