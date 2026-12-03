import { Router } from 'express';
import { verifyToken } from '../../shared/middleware/auth.js';
import { puede } from '../../shared/middleware/permissions.js';
import { veTodoElCrm, campusDeLaPersona } from '../../shared/utils/ambito.js';
import { AppError } from '../../shared/utils/AppError.js';
import { projectAccess } from '../../shared/middleware/projectAccess.js';
import * as ctrl from './google-ads.controller.js';

// El `verifyToken` va en cada ruta y no en `router.use`: la vuelta del OAuth
// (`publicRouter`, montado en /api/google-ads/oauth) pasa antes por este router
// y no lleva sesión del CRM.
const router = Router();

/**
 * Google Ads (CRM#54): ver (`google_ads.view`) y sincronizar o asociar campañas
 * (`google_ads.edit`). La credencial se guarda en «Claves» (servicio `google_ads`).
 *
 * Y solo de SUS campus, como Meta Ads: el campus pedido tiene que ser suyo.
 *
 * Cada ruta comprueba el MISMO valor que luego usa (revisión de Diego en la
 * #1145): las GET, `?projectId`; la PATCH y la POST, `project_id` del cuerpo, y
 * en la PATCH también el `destino`. Antes se miraba `query || body`: con un
 * campus suyo en la URL y otro ajeno en el cuerpo pasaba la comprobación y la
 * acción se hacía sobre el ajeno.
 */
function deSusCampus(fuente) {
  async function comprobar(req, _res, next) {
    try {
      if (veTodoElCrm(req.user)) return next();
      const pedidos = fuente === 'query'
        ? [req.query?.projectId]
        : [req.body?.project_id, req.body?.destino];
      const ids = pedidos.filter((v) => v != null && v !== '').map(Number);
      if (!ids.length || ids.some((n) => !Number.isInteger(n) || n <= 0)) return next(); // la validación responde 400
      const mios = await campusDeLaPersona(req.user.userId);
      if (ids.some((n) => !mios.includes(n))) return next(new AppError('No tienes acceso a ese campus', 403, 'FORBIDDEN'));
      next();
    } catch (err) { next(err); }
  }
  // Para el inventario de permisos (#423): acota por campus, no decide quién entra.
  comprobar.regla = { tipo: 'alcance', nombre: 'deSusCampus' };
  return comprobar;
}

const ver = [verifyToken, puede('google_ads.view'), deSusCampus('query')];
const editar = [verifyToken, puede('google_ads.edit'), deSusCampus('body')];

router.get('/estado', verifyToken, puede('google_ads.view'), ctrl.estado);
router.get('/campanas', ver, ctrl.campanas);
router.get('/diario', ver, ctrl.diario);
router.get('/campanas/:campaignId/grupos', ver, ctrl.grupos);
router.patch('/campanas/:campaignId/campus', editar, ctrl.asignarCampus);
router.post('/sincronizar', editar, ctrl.sincronizar);

// La tarjeta de Integraciones del campus (#1145). Verla, quien ve Integraciones;
// guardar, probar, conectar y quitar, `google_ads.edit`. El campus, `projectAccess`.
const verConexion = [verifyToken, puede('integrations.view'), projectAccess];
const tocarConexion = [verifyToken, puede('google_ads.edit'), projectAccess];
router.get('/conexion', verConexion, ctrl.verConexion);
router.put('/conexion', tocarConexion, ctrl.guardarConexion);
router.put('/conexion/sincronizacion', tocarConexion, ctrl.ponerSincronizacion);
router.post('/conexion/probar', tocarConexion, ctrl.probarConexion);
router.post('/conexion/autorizar', tocarConexion, ctrl.autorizar);
router.delete('/conexion', tocarConexion, ctrl.quitarConexion);

// La app de Google del CRM (#1273): el cliente OAuth y el developer token, de
// todo el CRM. Pide las dos claves (como la app de Meta): quien no conecta
// Google Ads no toca su app. `google_ads.app` va primero, que es la que sale en
// docs/PERMISOS.md. Dentro, además, solo quien ve el CRM entero.
const appDeGoogle = [verifyToken, puede('google_ads.app'), puede('google_ads.edit')];
router.get('/app', appDeGoogle, ctrl.verApp);
router.put('/app', appDeGoogle, ctrl.guardarApp);
router.post('/app/probar', appDeGoogle, ctrl.probarApp);
router.delete('/app', appDeGoogle, ctrl.quitarApp);

// La vuelta de Google: pública, la llave es el `state` cifrado.
const publicRouter = Router();
publicRouter.get('/callback', ctrl.vueltaOAuth);

export default router;
export { publicRouter };
