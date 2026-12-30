/**
 * El freno de mano de los correos a tutores.
 *
 * Diego, 15/09/2026, con Vanessa dando de alta a una tutora y el correo de
 * Brevo llegando con un enlace roto: «quita esa opcion, que nadie reciba nada
 * aun / NO SE PUEDE ENVIAR LOS CORREOS A TUTORES NI NADA DE ESO».
 *
 * Vive aqui y no en cada modulo porque hay TRES caminos distintos al buzon de
 * un tutor, y el dia que se levante hay que levantarlo una vez:
 *
 *   1. darle de alta                 users/user.service.js
 *   2. cambiarle el correo           users/user.service.js
 *   3. «Avisar tutor», el mensual    tutores/avisarTutor.js
 *
 * Los dos primeros se cortaron el 15/09. El tercero llego ese mismo dia en la
 * rama de Angel, ya escrito: sin este fichero habria entrado en testeo mandando
 * correos, que es justo lo que se acababa de prohibir.
 *
 * Para levantarlo (CRM#1252, norma del 27/11: todo ajuste desde la pantalla):
 * Configuración › Módulos y tareas programadas › «Correos a los tutores», con
 * el permiso `correos_tutores.edit` (de serie, solo el super admin). Queda en
 * el Registro quién y cuándo, y vale en el siguiente envío, sin reiniciar.
 *
 * El orden, como los demás módulos (`modulosPantalla.js`):
 *   1. lo puesto en la pantalla (tabla `modulos_ajustes`, clave CORREOS_A_TUTORES);
 *   2. si la pantalla no dice nada, `CORREOS_A_TUTORES=1` en el `.env` (lo de
 *      antes, Diego 06/11 en la #688; sigue valiendo, así no cambia nada en
 *      ningún servidor que ya lo tenga);
 *   3. si tampoco, el freno SIGUE PUESTO: olvidarlo nunca suelta correos.
 *
 * Se pregunta en cada envío (`noEscribirATutores()`), nunca al cargar el
 * fichero: una constante leída al arrancar no se enteraría del cambio.
 */
//
// El código para cambiar el propio correo (#211) TAMBIÉN pasa por el freno
// (Diego, 06/11): mientras siga puesto, a un tutor no se le manda; su correo lo
// cambia el superadmin. Se encenderá cuando esté el chat de Moodle (#679), para
// contestarles por allí. Ver `pedirCodigo` (users/cambio-de-correo.js).
import { conPantalla } from './modulosPantalla.js';

/** La clave del módulo en la pantalla y la variable del `.env`: la misma. */
export const CLAVE_CORREOS_A_TUTORES = 'CORREOS_A_TUTORES';

/** Lo que dice el servidor: levantado SOLO con `CORREOS_A_TUTORES=1`. */
export function correosATutoresEnElServidor(env = process.env) {
  return env[CLAVE_CORREOS_A_TUTORES] === '1';
}

/** true = el freno está puesto: a un tutor no le sale ningún correo. */
export function noEscribirATutores() {
  return !conPantalla(CLAVE_CORREOS_A_TUTORES, () => correosATutoresEnElServidor());
}
