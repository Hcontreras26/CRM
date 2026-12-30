/**
 * EL REGISTRO DE LAS TARJETAS DE INTEGRACIONES, EN CASTELLANO (CRM#1249).
 *
 * `enCristiano` (registro.model.js) devolvía la clave cruda de lo que no
 * conocía: «integracion.google.sincronizacion», o «Cambió la credencial de
 * meta_app». Aquí, lo de las tarjetas de GA4 y Search Console (CRM#1210) y de
 * la app de Meta (CRM#1209), y un nombre legible para cada servicio.
 *
 * Solo se cuenta lo que ya hay en `details`: el servicio, el campus, el antes
 * y el después de un interruptor o de unos umbrales, cuántos tokens se
 * revisaron. Ningún valor de credencial llega a `details` (ver
 * credentials.registro.js), y aquí tampoco se lee nada fuera de él.
 */

/** El nombre de cada servicio de `api_credentials` (y de la app de Meta). */
export const NOMBRE_SERVICIO = {
  meta: 'Meta Ads',
  google_ads: 'Google Ads',
  gsc: 'Search Console',
  google_analytics: 'Google Analytics 4',
  stripe: 'Stripe',
  claude: 'Claude (IA)',
  brevo: 'Brevo',
  woocommerce: 'WooCommerce',
  evolution: 'WhatsApp (Evolution)',
  r2: 'Cloudflare R2',
  make: 'Make',
  moodle: 'Moodle',
  github: 'GitHub',
  meta_app: 'la app de Meta',
};

/** «Google Analytics 4», o la clave tal cual si es un servicio que nadie ha nombrado aún. */
export function nombreDelServicio(servicio) {
  if (!servicio) return '—';
  return NOMBRE_SERVICIO[servicio] || servicio;
}

const deCampus = (campus) => (campus ? ` de ${campus}` : '');

/** Cómo estaba un interruptor de campus ({ activo, origen }, interruptorCampus.js). */
function comoEstaba(i) {
  if (!i || typeof i !== 'object') return null;
  if (i.origen === 'pantalla') return i.activo ? 'encendida aquí' : 'apagada aquí';
  if (i.origen === 'servidor') return 'encendida por el servidor';
  if (i.origen === 'serie') return 'apagada de serie';
  return i.activo ? 'encendida' : 'apagada';
}

const UMBRALES = [
  ['clics', 'caída de clics', ' %'],
  ['impresiones', 'caída de impresiones', ' %'],
  ['minClics', 'mínimo de clics', ''],
  ['minImpresiones', 'mínimo de impresiones', ''],
];

const numero = (v) => (typeof v === 'number' ? v.toLocaleString('es-ES') : String(v ?? '—'));

/** «caída de clics 30 % → 20 %, mínimo de impresiones 200 → 100», solo lo que cambió. */
function cambiosDeUmbrales(antes, despues) {
  if (!despues || typeof despues !== 'object') return null;
  const a = antes && typeof antes === 'object' ? antes : {};
  const partes = UMBRALES
    .filter(([k]) => k in despues && a[k] !== despues[k])
    .map(([k, nombre, unidad]) => `${nombre} ${k in a ? `${numero(a[k])}${unidad} → ` : ''}${numero(despues[k])}${unidad}`);
  return partes.length ? partes.join(', ') : 'sin cambios';
}

/**
 * Los roles añadidos como de tutora ({ roles, origen }, CRM#1393): «Profesor y Profesor sin
 * edición, más manager», y de dónde salen. null si no hay nada que contar.
 */
function rolesDeTutora(r) {
  if (!r || typeof r !== 'object') return null;
  const lista = Array.isArray(r.roles) && r.roles.length ? r.roles.join(', ') : null;
  const base = lista ? `Profesor y Profesor sin edición, más ${lista}` : 'solo Profesor y Profesor sin edición';
  if (r.origen === 'servidor') return `${base} (del servidor)`;
  return base;
}

/** «la app de Meta» y sus ajustes hablan distinto que una credencial de campus. */
const APP_META = {
  'credencial.ver': 'Vio la app de Meta',
  'credencial.crear': 'Conectó la app de Meta',
  'credencial.cambiar': 'Cambió la app de Meta',
  'credencial.borrar': 'Quitó la app de Meta',
  'credencial.probar': 'Probó la app de Meta',
};
const VERBO_CREDENCIAL = {
  'credencial.ver': 'Vio',
  'credencial.crear': 'Creó',
  'credencial.cambiar': 'Cambió',
  'credencial.borrar': 'Borró',
  'credencial.probar': 'Probó',
};

/**
 * La frase de una acción de credenciales o de integraciones, o null si no es
 * de estas (entonces sigue `enCristiano` con lo suyo).
 *
 * @param {string} action
 * @param {object|null} details   lo de `user_activity_log.details`
 * @param {{ campus?: string|null }} extra   el nombre del campus de `details.project_id`
 */
export function contarIntegracion(action, details, { campus = null } = {}) {
  const d = details || {};

  if (action in VERBO_CREDENCIAL) {
    if (d.servicio === 'meta_app') return APP_META[action];
    if (d.servicio === 'meta_app.ajustes') {
      return action === 'credencial.cambiar'
        ? 'Cambió los ajustes de la renovación de tokens de Meta'
        : `${VERBO_CREDENCIAL[action]} los ajustes de la renovación de tokens de Meta`;
    }
    return `${VERBO_CREDENCIAL[action]} la credencial de ${nombreDelServicio(d.servicio)}${deCampus(campus)}`;
  }

  if (action === 'meta_app.renovar') {
    if (typeof d.revisadas !== 'number') return 'Renovó a mano los tokens de Meta';
    const fallidas = d.fallidas ? `, ${numero(d.fallidas)} sin poder renovar` : '';
    return `Renovó a mano los tokens de Meta: ${numero(d.revisadas)} revisados, ${numero(d.renovadas ?? 0)} renovados${fallidas}`;
  }

  const servicio = nombreDelServicio(d.servicio);
  if (action === 'integracion.google.sincronizacion') {
    const antes = comoEstaba(d.antes);
    const despues = d.despues || {};
    const coletilla = antes ? ` (antes: ${antes})` : '';
    if (despues.origen === 'pantalla') {
      return `${despues.activo ? 'Encendió' : 'Apagó'} la sincronización de ${servicio}${deCampus(campus)}${coletilla}`;
    }
    const queda = comoEstaba(despues);
    return `Dejó que el servidor decida la sincronización de ${servicio}${deCampus(campus)}`
      + `${queda ? `: queda ${queda}` : ''}${coletilla}`;
  }

  // El ritmo de las llamadas a los Moodle (CRM#1244): de todo el CRM, no de un campus.
  // «llamadas por segundo 4 por segundo → 2 por segundo, espera de una tarea 300 s → 300 s (de serie)».
  if (action === 'integracion.moodle.ritmo') {
    const cambios = Array.isArray(d.cambios) ? d.cambios : [];
    const partes = cambios.map((c) => {
      const antes = c?.antes?.texto ?? '—';
      const despues = c?.despues?.texto ?? '—';
      const deSerie = c?.despues?.origen && c.despues.origen !== 'pantalla' ? ' (de serie)' : '';
      return `${c?.nombre || c?.clave || '—'} ${antes} → ${despues}${deSerie}`;
    });
    return partes.length
      ? `Cambió el ritmo de llamadas a los Moodle: ${partes.join(', ')}`
      : 'Cambió el ritmo de llamadas a los Moodle';
  }

  if (action === 'integracion.google.sincronizar_ahora') {
    const base = `«Sincronizar ahora» de ${servicio}${deCampus(campus)}`;
    if (d.ok === true) return `${base}: bien${typeof d.dias === 'number' ? `, ${numero(d.dias)} días traídos` : ''}`;
    if (d.ok === false) return `${base}: falló`;
    return base;
  }

  if (action === 'integracion.moodle.roles_tutora') {
    const despues = rolesDeTutora(d.despues) || '—';
    const antes = rolesDeTutora(d.antes);
    const que = d.despues?.origen === 'pantalla'
      ? `Cambió los roles que cuentan como tutora en Moodle${deCampus(campus)}: ${despues}`
      : `Dejó en su valor de serie los roles que cuentan como tutora en Moodle${deCampus(campus)}: ${despues}`;
    return antes ? `${que} (antes: ${antes})` : que;
  }

  if (action === 'integracion.google.umbrales_aviso') {
    const cambios = cambiosDeUmbrales(d.antes, d.despues);
    const que = d.de_serie
      ? `Volvió a los umbrales del servidor o de serie del aviso de caída de ${servicio}${deCampus(campus)}`
      : `Cambió los umbrales del aviso de caída de ${servicio}${deCampus(campus)}`;
    return cambios ? `${que}: ${cambios}` : que;
  }

  return null;
}
