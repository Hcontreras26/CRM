/**
 * LA LISTA ÚNICA DE LO QUE CLAUDE PUEDE HACER (CRM#1711).
 *
 * De aquí salen el servidor (qué se registra para cada persona) y el panel de
 * permisos (qué se enciende y se apaga). Una herramienta nueva se escribe en su
 * archivo, como siempre, y su ficha aquí: a qué grupo va y qué permiso del CRM
 * pide. Sin ficha NO se registra, y `mcpPanelPermisos1711.test.js` falla.
 *
 * Los informes de «informe» se encienden uno a uno: apagar «Listar ventas» y
 * dejar «ventas_por_asesora» sería dejarlas a la vista por otro lado. Su id es
 * `informe:<tipo>`.
 *
 * `permisos`: hacen falta TODOS. Si uno es una lista, basta con uno de ella.
 * `soloAdmin`: además, la propia herramienta la cierra a quien solo ve lo suyo.
 */
import { HERRAMIENTAS, INFORMES } from './mcp.tools.js';
import { HERRAMIENTAS_IA, INSTRUCCIONES_IA, PERMISO_IA } from './mcp.seguimiento.js';
import { HERRAMIENTAS_ESCRITURA, INSTRUCCIONES_ESCRITURA, PERMISO_ESCRITURA } from './mcp.escritura.js';
import { HERRAMIENTAS_COBROS, INSTRUCCIONES_COBROS, PERMISO_COBROS } from './mcp.cobros.js';

const f = (grupo, permisos, extra = {}) => Object.freeze({ grupo, permisos, ...extra });
const ADMIN = { soloAdmin: true };

const PROSPECTOS = 'Campus y prospectos';
const VENTAS = 'Ventas, facturas y cobros';
const TUTORES = 'Tutores';
const CATALOGO_WEB = 'Catálogo de formaciones';
const MOODLE = 'Moodle de los campus';
const PUBLICIDAD = 'Publicidad';
const EQUIPO = 'Equipo y actividad';
const SEGUIMIENTO = 'Seguimiento con IA';
export const GRUPO_INFORMES = 'Informes';

/** El orden de los grupos en pantalla es el de la primera herramienta de cada uno. */
export const FICHAS = Object.freeze({
  // Sin ella Claude no sabe qué campus hay: solo pide poder usar el MCP.
  mis_proyectos: f(PROSPECTOS, ['mcp.usar']),
  buscar_prospectos: f(PROSPECTOS, ['leads.view']),
  ver_prospecto: f(PROSPECTOS, ['leads.view']),
  resumen_prospectos: f(PROSPECTOS, ['leads.view']),
  clientes: f(PROSPECTOS, ['clients.view']),
  cambiar_formacion_prospecto: f(PROSPECTOS, [PERMISO_ESCRITURA, 'leads.edit']),
  mover_paso_prospecto: f(PROSPECTOS, [PERMISO_ESCRITURA, 'proceso.trabajar']),
  reasignar_prospecto: f(PROSPECTOS, [PERMISO_ESCRITURA, 'leads.assign']),
  unir_prospectos_duplicados: f(PROSPECTOS, [PERMISO_ESCRITURA, 'leads.edit']),
  listar_ventas: f(VENTAS, ['conversions.view']),
  // La del resumen es otra pantalla, con su propio permiso.
  resumen_ventas: f(VENTAS, ['conversions.view', 'ventas.view']),
  listar_pagos_stripe: f(VENTAS, ['stripe.view'], ADMIN),
  listar_facturas: f(VENTAS, ['facturas.view']),
  resumen_facturas: f(VENTAS, ['facturas.view']),
  cobros_pendientes: f(VENTAS, ['accounting.por_cobrar']),
  asociar_pago_stripe: f(VENTAS, [PERMISO_COBROS, 'stripe.edit']),
  desasociar_pago_stripe: f(VENTAS, [PERMISO_COBROS, 'stripe.edit']),
  listar_tutores: f(TUTORES, ['tutores.gestionar'], ADMIN),
  comisiones_tutores: f(TUTORES, ['tutores.gestionar'], ADMIN),
  formaciones_sin_tutor: f(TUTORES, ['tutores.gestionar'], ADMIN),
  listar_formaciones: f(CATALOGO_WEB, ['products.view']),
  resumen_catalogo: f(CATALOGO_WEB, ['products.view']),
  ver_formacion: f(CATALOGO_WEB, ['products.view']),
  moodle_cursos: f(MOODLE, ['moodle.view']),
  moodle_alumnos: f(MOODLE, ['moodle.view']),
  moodle_recursos_externos: f(MOODLE, ['moodle.view']),
  moodle_estructura: f(MOODLE, ['moodle.view']),
  cuentas_publicitarias: f(PUBLICIDAD, ['meta_ads.view'], ADMIN),
  resumen_publicidad: f(PUBLICIDAD, ['meta_ads.view'], ADMIN),
  campanas_publicitarias: f(PUBLICIDAD, ['meta_ads.view'], ADMIN),
  meta_ads: f(PUBLICIDAD, ['meta_ads.view'], ADMIN),
  meta_conjuntos: f(PUBLICIDAD, ['meta_ads.view'], ADMIN),
  meta_anuncios: f(PUBLICIDAD, ['meta_ads.view'], ADMIN),
  google_ads_campanas: f(PUBLICIDAD, ['google_ads.view']),
  actividad_por_comercial: f(EQUIPO, ['reports.mis_informes']),
  equipo: f(EQUIPO, ['users.view'], ADMIN),
  informe_seo: f('Tráfico orgánico', ['search_console.view']),
  informe_ga4: f('Google Analytics', ['google_analytics.view']),
  seguimiento_por_evaluar: f(SEGUIMIENTO, [PERMISO_IA]),
  guardar_evaluacion_seguimiento: f(SEGUIMIENTO, [PERMISO_IA]),
  cola_por_priorizar: f(SEGUIMIENTO, [PERMISO_IA]),
  guardar_prioridades: f(SEGUIMIENTO, [PERMISO_IA]),
});

const i = (titulo, permisos) => Object.freeze({ titulo, permisos });
const MIS_INFORMES = ['reports.mis_informes'];

export const FICHAS_INFORMES = Object.freeze({
  resumen_general: i('Resumen general', ['reports.view']),
  resumen_mensual: i('Resumen mensual', MIS_INFORMES),
  ventas_por_asesora: i('Ventas por asesora', MIS_INFORMES),
  tasa_de_cierre: i('Tasa de cierre', MIS_INFORMES),
  seguimiento: i('Tiempos de seguimiento', MIS_INFORMES),
  cobros_mensuales: i('Cobros mensuales', MIS_INFORMES),
  paises: i('Países que más compran', MIS_INFORMES),
  formaciones: i('Formaciones más vendidas', MIS_INFORMES),
  canales: i('Canales de captación', MIS_INFORMES),
  dashboard_hoy: i('Ayer y hoy', MIS_INFORMES),
  cola_del_dia: i('Cola del día', ['proceso.view']),
  proceso_comercial: i('Proceso comercial', ['proceso.view']),
  seguimiento_fin_de_mes: i('Seguimiento de fin de mes', ['proceso.view']),
  feedback: i('Encuestas de feedback', ['feedback.view']),
  pendientes_de_facturar: i('Pendientes de facturar', ['facturas.view']),
  metas_gestoras: i('Metas de las gestoras', ['ventas.view_equipo']),
  egresos: i('Egresos', ['expenses.view']),
  cuentas_por_pagar: i('Cuentas por pagar', ['accounts_payable.view']),
  pagos_stripe: i('Cobros de Stripe en cifras', ['stripe.view']),
  comisiones_gestoras: i('Comisiones de las gestoras', ['commissions.view']),
  duplicados: i('Prospectos duplicados', ['leads.duplicados']),
  matriculas: i('Solicitudes de admisión', ['matriculas.view']),
  catalogo_completo: i('Catálogo por dentro', ['products.view']),
  correos: i('Correos en cifras', ['correos.view']),
  whatsapp: i('WhatsApp en cifras', [['whatsapp.usar', 'whatsapp.supervisar', 'whatsapp.banco']]),
  solicitudes_y_avisos: i('Solicitudes de cambio y avisos', ['change_requests.view']),
  nominas: i('Nóminas', ['payroll.view']),
  ranking_gestoras: i('Ranking de gestoras', ['reports.puesto_ajeno']),
});

/** Todo lo que el servidor puede registrar. `crearServidor` no registra nada que no salga de aquí. */
export const TODAS = Object.freeze([...HERRAMIENTAS, ...HERRAMIENTAS_IA, ...HERRAMIENTAS_ESCRITURA, ...HERRAMIENTAS_COBROS]);

/** Las que cambian algo se declaran con `soloLectura: false`; el resto solo lee. */
export const tipoDe = (h) => (h.soloLectura === false ? 'cambiar' : 'ver');

/** Las explicaciones que se le dan a Claude si tiene alguna de ese bloque. */
export const BLOQUES = Object.freeze([
  { herramientas: HERRAMIENTAS_IA, instrucciones: INSTRUCCIONES_IA },
  { herramientas: HERRAMIENTAS_ESCRITURA, instrucciones: INSTRUCCIONES_ESCRITURA, cambios: 'los de prospectos' },
  { herramientas: HERRAMIENTAS_COBROS, instrucciones: INSTRUCCIONES_COBROS, cambios: 'asociar cobros de Stripe' },
]);

export const idDeInforme = (tipo) => `informe:${tipo}`;

/** Lo que no tiene ficha: no se registra ni sale en el panel. La prueba exige que esté vacía. */
export const SIN_FICHA = Object.freeze([
  ...TODAS.filter((h) => h.nombre !== 'informe' && !FICHAS[h.nombre]).map((h) => h.nombre),
  ...Object.keys(INFORMES).filter((t) => !FICHAS_INFORMES[t]).map(idDeInforme),
]);

const orden = Object.keys(FICHAS);

/** Cada interruptor del panel: las herramientas y, uno a uno, los informes. */
export const CATALOGO = Object.freeze([
  ...TODAS.filter((h) => FICHAS[h.nombre])
    .sort((a, b) => orden.indexOf(a.nombre) - orden.indexOf(b.nombre))
    .map((h) => Object.freeze({
      id: h.nombre, titulo: h.titulo, descripcion: h.descripcion, tipo: tipoDe(h),
      destructiva: h.destructiva === true, soloAdmin: false, ...FICHAS[h.nombre],
    })),
  ...Object.entries(INFORMES).filter(([t]) => FICHAS_INFORMES[t]).map(([t, inf]) => Object.freeze({
    id: idDeInforme(t), descripcion: inf.descripcion, tipo: 'ver', destructiva: false,
    soloAdmin: inf.soloAdmin === true, grupo: GRUPO_INFORMES, ...FICHAS_INFORMES[t],
  })),
]);

export const POR_ID = new Map(CATALOGO.map((h) => [h.id, h]));
