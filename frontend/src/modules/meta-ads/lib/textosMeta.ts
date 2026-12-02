/**
 * Los estados y los objetivos de Meta, en castellano (#1268).
 *
 * Meta los devuelve en inglés (`ACTIVE`, `PAUSED`, `OUTCOME_LEADS`…) y la
 * pantalla los enseñaba tal cual. Aquí está la lista de los que puede devolver
 * su API (`effective_status` de campañas, conjuntos y anuncios, y `objective`
 * con los de antes de 2022), y la prueba `textosMeta1268.test.ts` falla si uno
 * de esta lista se queda sin traducir.
 *
 * Si Meta estrena uno que no está, no se enseña la clave en inglés: sale
 * «Otro estado» u «Otro objetivo» (el objetivo deja la clave en el texto de ayuda).
 */

/** Todos los `effective_status` que documenta Meta para campañas, conjuntos y anuncios. */
export const ESTADOS_DE_META = [
  'ACTIVE', 'PAUSED', 'DELETED', 'ARCHIVED', 'COMPLETED',
  'IN_PROCESS', 'WITH_ISSUES', 'CAMPAIGN_PAUSED', 'ADSET_PAUSED',
  'PENDING_REVIEW', 'DISAPPROVED', 'PREAPPROVED', 'PENDING_BILLING_INFO',
] as const;

export const ESTADO_META: Record<string, string> = {
  ACTIVE: 'Activa',
  PAUSED: 'En pausa',
  DELETED: 'Borrada',
  ARCHIVED: 'Archivada',
  COMPLETED: 'Terminada',
  IN_PROCESS: 'Procesándose',
  WITH_ISSUES: 'Con problemas',
  CAMPAIGN_PAUSED: 'Campaña en pausa',
  ADSET_PAUSED: 'Conjunto en pausa',
  PENDING_REVIEW: 'En revisión',
  DISAPPROVED: 'Rechazado por Meta',
  PREAPPROVED: 'Aprobado antes de revisar',
  PENDING_BILLING_INFO: 'Falta el pago',
};

/** Los `objective` de Meta: los de ahora (`OUTCOME_*`) y los de antes de 2022. */
export const OBJETIVOS_DE_META = [
  'OUTCOME_LEADS', 'OUTCOME_SALES', 'OUTCOME_TRAFFIC', 'OUTCOME_ENGAGEMENT',
  'OUTCOME_AWARENESS', 'OUTCOME_APP_PROMOTION',
  'LEAD_GENERATION', 'CONVERSIONS', 'LINK_CLICKS', 'BRAND_AWARENESS', 'REACH',
  'MESSAGES', 'VIDEO_VIEWS', 'POST_ENGAGEMENT', 'PAGE_LIKES', 'APP_INSTALLS',
  'STORE_VISITS', 'PRODUCT_CATALOG_SALES', 'EVENT_RESPONSES', 'OFFER_CLAIMS',
] as const;

export const OBJETIVO_META: Record<string, string> = {
  OUTCOME_LEADS: 'Clientes potenciales',
  OUTCOME_SALES: 'Ventas',
  OUTCOME_TRAFFIC: 'Tráfico',
  OUTCOME_ENGAGEMENT: 'Interacción',
  OUTCOME_AWARENESS: 'Reconocimiento',
  OUTCOME_APP_PROMOTION: 'Promoción de la app',
  LEAD_GENERATION: 'Clientes potenciales',
  CONVERSIONS: 'Conversiones',
  LINK_CLICKS: 'Clics en el enlace',
  BRAND_AWARENESS: 'Reconocimiento de marca',
  REACH: 'Alcance',
  MESSAGES: 'Mensajes',
  VIDEO_VIEWS: 'Reproducciones de vídeo',
  POST_ENGAGEMENT: 'Interacción con publicaciones',
  PAGE_LIKES: 'Me gusta de la página',
  APP_INSTALLS: 'Instalaciones de la app',
  STORE_VISITS: 'Visitas al negocio',
  PRODUCT_CATALOG_SALES: 'Ventas del catálogo',
  EVENT_RESPONSES: 'Respuestas a eventos',
  OFFER_CLAIMS: 'Solicitudes de ofertas',
};

/** «Activa», «En pausa»…; sin estado, «—»; uno que no conocemos, «Otro estado». */
export function estadoMeta(clave?: string | null): string {
  if (!clave) return '—';
  return ESTADO_META[clave.toUpperCase()] || 'Otro estado';
}

/** «Clientes potenciales», «Ventas»…; sin objetivo, «—»; uno que no conocemos, «Otro objetivo». */
export function objetivoMeta(clave?: string | null): string {
  if (!clave) return '—';
  return OBJETIVO_META[clave.toUpperCase()] || 'Otro objetivo';
}

/** Para qué optimiza un conjunto (`optimization_goal`) y cómo se cobra (`billing_event`). */
export const OPTIMIZACIONES_DE_META = [
  'LEAD_GENERATION', 'QUALITY_LEAD', 'OFFSITE_CONVERSIONS', 'LINK_CLICKS', 'LANDING_PAGE_VIEWS',
  'IMPRESSIONS', 'REACH', 'THRUPLAY', 'POST_ENGAGEMENT', 'CONVERSATIONS', 'VALUE', 'PAGE_LIKES',
  'APP_INSTALLS', 'ENGAGED_USERS', 'VIDEO_VIEWS', 'AD_RECALL_LIFT', 'QUALITY_CALL', 'NONE',
] as const;

export const OPTIMIZACION_META: Record<string, string> = {
  LEAD_GENERATION: 'Clientes potenciales',
  QUALITY_LEAD: 'Clientes potenciales de calidad',
  OFFSITE_CONVERSIONS: 'Conversiones en la web',
  LINK_CLICKS: 'Clics en el enlace',
  LANDING_PAGE_VIEWS: 'Visitas a la página',
  IMPRESSIONS: 'Impresiones',
  REACH: 'Alcance',
  THRUPLAY: 'Reproducciones del vídeo',
  POST_ENGAGEMENT: 'Interacción con la publicación',
  CONVERSATIONS: 'Conversaciones',
  VALUE: 'Valor de las conversiones',
  PAGE_LIKES: 'Me gusta de la página',
  APP_INSTALLS: 'Instalaciones de la app',
  ENGAGED_USERS: 'Personas que interactúan',
  VIDEO_VIEWS: 'Reproducciones de vídeo',
  AD_RECALL_LIFT: 'Recuerdo del anuncio',
  QUALITY_CALL: 'Llamadas de calidad',
  NONE: 'Sin optimizar',
};

/** «Clientes potenciales», «Impresiones»…; sin dato, «—»; uno que no conocemos, «Otra optimización». */
export function optimizacionMeta(clave?: string | null): string {
  if (!clave) return '—';
  return OPTIMIZACION_META[clave.toUpperCase()] || 'Otra optimización';
}
