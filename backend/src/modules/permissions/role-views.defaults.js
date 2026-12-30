// Vistas por defecto de los roles fijos del sistema.
// Los roles custom guardan su `default_view` JSONB en la tabla custom_roles.
// El frontend recibe la vista resuelta vía /auth/me (`vistaParaLaPantalla`).

/*
  «MI VISTA» DE VERDAD (CRM#1420, Diego 08/12).

  Hasta ahora esto era un catálogo de mentira: se guardaba lo que cada uno
  escondía, pero ni el menú ni el Dashboard lo leían, y las casillas hablaban de
  pantallas que no existen («Contabilidad», «Documentos», «Usuarios») y de
  bloques del Dashboard que nunca se pintaron («Estadísticas globales»,
  «Prospectos de hoy»...). Ahora:

    · cada casilla del menú dice qué ENTRADAS del menú cubre (`rutas`, las `to`
      de Sidebar.jsx). Una prueba del frontal comprueba que todas existen;
    · cada bloque del Dashboard es uno de los que la página pinta de verdad;
    · lo que esconde el ROL no le quita a nadie nada de lo que ve hoy: las
      rutas que esconde a la gestora o a soporte son de pantallas que ya solo
      ven admin y superadmin.

  Esconder una entrada del menú no quita el acceso: la pantalla se sigue
  abriendo por su dirección o con el buscador (Ctrl K). Es orden, no permiso.
*/

// Los bloques del Dashboard que se pueden quitar, en el orden de la página.
// El aviso de huecos en las facturas no está: es una alerta y no se esconde.
export const DASHBOARD_WIDGETS_CATALOG = [
  { id: 'como_voy',             label: 'Cómo voy (mi puesto en el ranking)' },
  { id: 'cifras_hoy',           label: 'Las cifras de hoy' },
  { id: 'para_hoy',             label: 'Para hoy y mañana' },
  { id: 'productos_vendidos',   label: 'Productos vendidos' },
  { id: 'embudo',               label: 'Embudo y orígenes' },
  { id: 'ayer_hoy',             label: 'Ayer y hoy' },
  { id: 'prospectos_recientes', label: 'Prospectos recientes' },
];

const TODOS_LOS_BLOQUES = DASHBOARD_WIDGETS_CATALOG.map((w) => w.id);

// Lo que se puede quitar del menú. `rutas`: las entradas del menú que esconde.
export const SIDEBAR_ITEMS_CATALOG = [
  { id: 'dashboard',         label: 'Dashboard',            rutas: ['/'] },
  { id: 'leads',             label: 'Prospectos',           rutas: ['/prospectos', '/prospectos/cola', '/prospectos/seguimiento', '/prospectos/proceso', '/prospectos/convocatorias'] },
  { id: 'whatsapp',          label: 'WhatsApp',             rutas: ['/whatsapp/chat', '/whatsapp/plantillas', '/whatsapp/banco', '/whatsapp/actividad', '/whatsapp/conexion', '/whatsapp/app-escritorio', '/whatsapp/ayuda'] },
  { id: 'clients',           label: 'Clientes',             rutas: ['/clientes'] },
  { id: 'matriculas',        label: 'Solicitud de admisión', rutas: ['/clientes/matriculas'] },
  { id: 'email_sequences',   label: 'Email (correos automáticos)', rutas: ['/secuencias-email'] },
  { id: 'forms',             label: 'Formularios',          rutas: ['/captacion'] },
  { id: 'campaigns',         label: 'Publicidad (Meta Ads, Google Ads, Analytics y Tráfico orgánico)', rutas: ['/meta-ads', '/google-ads', '/google-analytics', '/trafico-organico'] },
  { id: 'products',          label: 'Catálogo de productos', rutas: ['/productos', '/productos/pendientes', '/productos/woocommerce', '/productos/arbol', '/productos/categorias', '/productos/cursos-moodle'] },
  { id: 'accounting',        label: 'Caja (resumen, ingresos, conversiones, egresos y por pagar)', rutas: ['/finanzas', '/finanzas/ingresos', '/finanzas/conversiones', '/finanzas/egresos', '/finanzas/por-pagar'] },
  { id: 'commissions',       label: 'Comisiones',           rutas: ['/finanzas/comisiones'] },
  { id: 'payroll',           label: 'Nóminas',              rutas: ['/finanzas/nominas'] },
  { id: 'reports',           label: 'Reportes y Feedback',  rutas: ['/informes', '/informes/feedback'] },
  // Sin «IA»: Análisis IA, Pregunta a tus datos y Chat IA están apagadas
  // (`PANTALLAS_IA`, Diego 10/11/2026). Si vuelven, vuelve su casilla.
  { id: 'webhooks',          label: 'Webhooks',             rutas: ['/conexion/webhooks'] },
  { id: 'settings_advanced', label: 'Claves y tareas programadas', rutas: ['/configuracion/claves', '/configuracion/tareas-programadas'] },
];

export const SYSTEM_ROLE_VIEWS = {
  superadmin: {
    default_route: '/dashboard',
    hidden_sidebar_items: [],
    dashboard_widgets: TODOS_LOS_BLOQUES,
    compact_sidebar: false,
  },
  admin: {
    default_route: '/dashboard',
    hidden_sidebar_items: [],
    dashboard_widgets: TODOS_LOS_BLOQUES,
    compact_sidebar: false,
  },
  gestor: {
    default_route: '/leads',
    hidden_sidebar_items: ['accounting', 'payroll', 'reports', 'settings_advanced', 'webhooks', 'campaigns'],
    dashboard_widgets: TODOS_LOS_BLOQUES,
    compact_sidebar: false,
  },
  // La líder de equipo (CRM#1105) arranca como una gestora, en sus prospectos,
  // pero con Reportes a la vista: es donde ve a su equipo.
  lider_equipo: {
    default_route: '/leads',
    hidden_sidebar_items: ['accounting', 'payroll', 'settings_advanced', 'webhooks', 'campaigns'],
    dashboard_widgets: TODOS_LOS_BLOQUES,
    compact_sidebar: false,
  },
  // Soporte ve hoy Publicidad y Finanzas (por permiso): su rol no le esconde
  // nada, para que esta vista no le quite lo que ya tiene.
  soporte: {
    default_route: '/status/soporte',
    hidden_sidebar_items: [],
    dashboard_widgets: TODOS_LOS_BLOQUES,
    compact_sidebar: true,
  },
};

// Los roles sin vista propia (tutora, colaborador, project manager...) no
// esconden nada. Antes caían en la de la gestora, y eso le habría quitado
// Meta Ads al colaborador que tiene el permiso.
export const VISTA_NEUTRA = {
  default_route: '/',
  hidden_sidebar_items: [],
  dashboard_widgets: TODOS_LOS_BLOQUES,
  compact_sidebar: false,
};

const IDS_DEL_MENU = new Set(SIDEBAR_ITEMS_CATALOG.map((it) => it.id));
const IDS_DE_BLOQUES = new Set(TODOS_LOS_BLOQUES);

/** Las casillas del menú que existen, sin repetir (lo guardado antes puede traer ids viejos). */
export function menuValido(ids) {
  return [...new Set((Array.isArray(ids) ? ids : []).filter((id) => IDS_DEL_MENU.has(id)))];
}

/** Los bloques que existen. Si no queda ninguno, ninguna preferencia: `null`. */
export function bloquesValidos(ids) {
  const validos = [...new Set((Array.isArray(ids) ? ids : []).filter((id) => IDS_DE_BLOQUES.has(id)))];
  return validos.length ? validos : null;
}

/** Las entradas del menú (sus `to`) que esconden estas casillas. */
export function rutasDe(ids) {
  const quitar = new Set(menuValido(ids));
  return SIDEBAR_ITEMS_CATALOG.filter((it) => quitar.has(it.id)).flatMap((it) => it.rutas);
}
