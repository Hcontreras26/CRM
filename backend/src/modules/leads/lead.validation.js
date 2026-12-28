import { z } from 'zod';
import { leerFiltroPais } from './pais.js';

export const webhookLeadSchema = z.object({
  nombre: z.string().min(1, 'Nombre requerido').max(200),
  // Email opcional: Make ya filtra spam y a veces el lead llega sólo por WhatsApp/telefono
  email: z.string().email('Email no válido').transform((v) => v.toLowerCase().trim()).optional().or(z.literal('')),
  telefono: z.string().max(50).optional(),
  // Quien se contacta por usuario y no da numero. Convive con el telefono.
  whatsapp_usuario: z.string().max(120).optional().or(z.literal('')),
  producto_interes: z.string().max(255).optional(),
  producto_interes_id: z.coerce.number().int().positive().optional(),
  // SKU del producto (clave universal cuando hay multi-sitio con nombres distintos
  // por idioma). Si viene, gana sobre producto_interes (nombre) y empata con _id.
  producto_interes_sku: z.string().max(100).optional(),
  notas: z.string().max(2000).optional(),
  landing_url: z.string().url().optional().or(z.literal('')),
  // La página del formulario con el nombre que usan Elementor y Make («Page
  // URL» → `page_url`). Si no viene `landing_url`, se usa esta: de ella salen
  // el canal, el producto y el país de entrada (#221).
  page_url: z.string().url().optional().or(z.literal('')),
  utm_source: z.string().max(100).optional(),
  utm_medium: z.string().max(100).optional(),
  utm_campaign: z.string().max(255).optional(),
  utm_content: z.string().max(255).optional(),
  utm_term: z.string().max(255).optional(),
  // De dónde venía la persona (document.referrer). Va junto a las UTM porque
  // ChatGPT a veces no manda utm_source y a veces no manda referrer (#48).
  referrer: z.string().max(2000).optional(),
  // Los identificadores de clic como campo suelto (un campo oculto, Make): dicen
  // que es de pago aunque la dirección llegue sin ellos (#48).
  gclid: z.string().max(500).optional(),
  fbclid: z.string().max(500).optional(),
  ttclid: z.string().max(500).optional(),
  // El clic de un anuncio de Meta que abre WhatsApp (CRM#1571).
  ctwa_clid: z.string().max(500).optional(),
  // Para la API de conversiones de Meta (CRM#1571): la cookie _fbp, la IP y el
  // navegador. Si no vienen, la IP y el navegador salen de los campos de Elementor.
  fbp: z.string().max(255).optional(),
  client_ip: z.string().max(100).optional(),
  user_agent: z.string().max(2000).optional(),
  // La campaña, el conjunto y el anuncio de Meta (puerta 8, CRM#806): los manda
  // Make con los formularios instantáneos. Con nombre propio o como los llama Meta.
  meta_campaign_id: z.coerce.string().max(50).optional(),
  meta_adset_id: z.coerce.string().max(50).optional(),
  meta_ad_id: z.coerce.string().max(50).optional(),
  campaign_id: z.coerce.string().max(50).optional(),
  adset_id: z.coerce.string().max(50).optional(),
  ad_id: z.coerce.string().max(50).optional(),
  // Make puede decidir el canal directamente (override de la deteccion automatica)
  canal: z.enum(['meta_ads', 'google_ads', 'tiktok_ads', 'organico', 'chatgpt_ia', 'directo', 'referido', 'whatsapp', 'meta_whatsapp']).optional(),
  // Asignacion explicita desde Make (saltea round-robin si vienen).
  // Se acepta email o id; si vienen los dos, prioriza id.
  responsable_email: z.string().email().optional().or(z.literal('')),
  responsable_id: z.coerce.number().int().positive().optional(),
  // Idempotency: si Make reintenta, no duplicamos.
  idempotency_key: z.string().min(1).max(200).optional(),
  // Campos custom libres (objeto JSON). Se guardan en leads.custom_fields.
  // Tolerante al null: si la ficha no tiene campos propios, alguna pantalla
  // manda custom_fields = null y eso tumbaba el guardado ENTERO — telefono
  // incluido — con un "Expected object, received null" que no decia nada.
  custom_fields: z.record(z.string(), z.any()).nullable().optional(),
}).refine(
// Un prospecto necesita ALGUNA forma de contacto, pero no una en concreto.
//
// El aviso NO va sobre el correo. Iba en `path: ['email']`, asi que faltando los
// tres se pintaba en rojo debajo del correo y parecia que el obligatorio era
// ese. Se avisaba del problema correcto en el sitio equivocado.
  (d) => Boolean((d.email && d.email.length > 0)
    || (d.telefono && d.telefono.length > 0)
    || (d.whatsapp_usuario && d.whatsapp_usuario.length > 0)),
  { message: 'Hace falta al menos una forma de contacto: correo, teléfono o usuario de WhatsApp' }
);

// AAAA-MM-DD que es un día del calendario (ni 2026-02-30 ni 2026-13-45).
function esDiaQueExiste(v) {
  const [a, m, d] = v.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

export const listLeadsSchema = z.object({
  projectId: z.coerce.number().int().positive().optional(),
  // Vista multi-proyecto: lista CSV de IDs ("1,2,3")
  projectIds: z.string().regex(/^\d+(,\d+)*$/).optional()
    .transform((v) => v ? v.split(',').map(Number) : undefined),
  status: z.enum(['nuevo', 'por_contactar', 'contactado', 'en_seguimiento', 'convertido', 'no_interesado', 'proxima_convocatoria']).optional(),
  // Por que seguimiento va: 1, 2, 3, 4 o «5 o más». El tope evita que
  // alguien pida el seguimiento 900 y se lleve una consulta por delante.
  seguimiento: z.coerce.number().int().min(1).max(20).optional(),
  // En que PASO del proceso comercial va. Diego, 23/09: «en filtros que diga
  // proceso de ventas y puedas elegir cuál». La clave y no el id: los pasos son
  // por proyecto --cada campus tiene los suyos-- y la clave es la misma en
  // todos, asi que vale igual con un campus que con una empresa entera.
  pasoProceso: z.string().max(40).optional(),
  responsableId: z.coerce.number().int().positive().optional(),
  unassigned: z.coerce.boolean().optional(),
  canal: z.enum(['meta_ads', 'google_ads', 'tiktok_ads', 'organico', 'chatgpt_ia', 'directo', 'referido', 'whatsapp', 'meta_whatsapp']).optional(),
  // País de entrada (#221): código ISO de dos letras o `sin_pais`.
  paisEntrada: z.string()
    .refine((v) => leerFiltroPais(v) !== null, 'País no válido: un código de dos letras (CL, MX…) o sin_pais')
    .transform((v) => leerFiltroPais(v))
    .optional(),
  productId: z.coerce.number().int().positive().optional(),
  search: z.string().max(100).optional(),
  // Buscar también por NIF (asociar una factura sin cliente a su venta, 21/12/2026).
  porNif: z.enum(['true', 'false']).optional().transform((v) => v === 'true'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(500).default(20),
  includeConverted: z.coerce.boolean().optional(),
  // Filtro por rango de fechas (sobre fecha_solicitud o created_at)
  // Además de la forma, que el día exista: `2026-13-45` llegaba a PostgreSQL y
  // respondía 500 (QA de la #1406; la lista de Clientes lo manda desde la URL).
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato dateFrom: YYYY-MM-DD')
    .refine(esDiaQueExiste, 'dateFrom no es un día que exista').optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato dateTo: YYYY-MM-DD')
    .refine(esDiaQueExiste, 'dateTo no es un día que exista').optional(),
  // Filtro rapido, el mismo que las pestañas del listado (#132). Se valida
  // como enum porque su valor elige un fragmento de SQL: cerrado por
  // construccion, no por confianza.
  qf: z.enum(['overdue', 'today', 'tomorrow', 'week', 'no-reminder', 'no-contact', 'urgent', 'sin-revisar', 'sin-gestora', 'sin-actividad']).optional(),
  // Orden: recent = cronológico puro (DEFAULT). dir invierte asc/desc.
  sort: z.enum(['value', 'recent', 'urgency', 'recent_value']).optional(),
  dir: z.enum(['asc', 'desc']).optional(),
  // Filtro de duplicados (lead_duplicado_de IS NOT NULL) — solo admin/superadmin.
  duplicated: z.coerce.boolean().optional(),
  // Filtro de reincidentes — solo admin/superadmin.
  reincidente: z.coerce.boolean().optional(),
  // "Clientes" = leads con al menos una venta (conversión).
  conConversion: z.coerce.boolean().optional(),
  // Estado de las cuotas de un cliente (#1388, como CRM-ISEIE): con alguna sin
  // cobrar, todas cobradas o sin plan de cuotas. Solo cuenta con conConversion.
  installmentStatus: z.enum(['pending', 'completed', 'no_plan']).optional(),
  // Estado de pago de un cliente (#1388): lo cobrado frente a lo facturado, sumando
  // sus ventas. Antes lo filtraba el navegador, solo en la página cargada.
  estadoPago: z.enum(['pagado', 'parcial', 'sin_pagar', 'sin_ventas']).optional(),
  // Solo los que siguen suspendidos en Moodle (CRM#531). «true» o «1»; cualquier otra cosa, 400.
  suspendidoMoodle: z.enum(['true', '1']).transform(() => true).optional(),
}).refine(
  (d) => d.projectId || (d.projectIds && d.projectIds.length > 0),
  { message: 'projectId o projectIds requerido', path: ['projectId'] }
);

export const checkDuplicateSchema = z.object({
  project_id: z.number().int().positive(),
  email: z.string().email().optional().or(z.literal('')).or(z.null()),
  telefono: z.string().max(50).optional().or(z.literal('')).or(z.null()),
  whatsapp_usuario: z.string().max(120).optional().or(z.literal('')).or(z.null()),
}).refine(
// Un prospecto necesita ALGUNA forma de contacto, pero no una en concreto.
//
// El aviso NO va sobre el correo. Iba en `path: ['email']`, asi que faltando los
// tres se pintaba en rojo debajo del correo y parecia que el obligatorio era
// ese. Se avisaba del problema correcto en el sitio equivocado.
  (d) => Boolean((d.email && d.email.length > 0)
    || (d.telefono && d.telefono.length > 0)
    || (d.whatsapp_usuario && d.whatsapp_usuario.length > 0)),
  { message: 'Hace falta al menos una forma de contacto: correo, teléfono o usuario de WhatsApp' }
);

// Motivo opcional para cambios "neutrales" (avanzar pipeline). Solo es
// obligatorio cuando el destino es 'no_interesado' (que llega por LeadLossDialog
// con motivo siempre rellenado).
export const updateStatusSchema = z.object({
  status: z.enum(['nuevo', 'por_contactar', 'contactado', 'en_seguimiento', 'convertido', 'no_interesado', 'proxima_convocatoria']),
  motivo: z.string().max(500).optional().nullable(),
  // Solo cuenta al pasar a «no interesado»: que salga el correo de «¿por que
  // has desistido?» (#169), que se prepare para verlo antes, o que no salga.
  feedback: z.enum(['enviar', 'revisar', 'no']).optional(),
}).refine(
  (data) => data.status !== 'no_interesado' || (data.motivo && data.motivo.trim().length >= 1),
  { message: 'Motivo requerido al marcar como no interesado', path: ['motivo'] }
);

export const createInteractionSchema = z.object({
  tipo: z.enum(['llamada', 'email', 'whatsapp', 'nota']),
  // 10.000, no 2.000: una nota con el resumen de una llamada larga no cabía y
  // se rechazaba entera (M.ª Eugenia, seis veces en una tarde). La columna es TEXT.
  nota: z.string().max(10000, 'La nota es demasiado larga (máx. 10.000 caracteres)').optional(),
  fecha: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?/)).optional(),
  // El paso de la cola del día que se está atendiendo (#259): se marca hecho.
  paso_id: z.number().int().positive().optional(),
});

export const updateInteractionSchema = z.object({
  tipo: z.enum(['llamada', 'email', 'whatsapp', 'nota']).optional(),
  nota: z.string().max(10000, 'La nota es demasiado larga (máx. 10.000 caracteres)').optional(),
  fecha: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?/)).optional(),
}).refine((d) => Object.keys(d).length > 0, { message: 'Al menos un campo a actualizar' });

export const createReminderSchema = z.object({
  fecha_recordatorio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato fecha: YYYY-MM-DD'),
  nota: z.string().max(500).optional(),
});

export const reassignSchema = z.object({
  responsable_id: z.number().int().positive('ID de responsable requerido'),
});

export const createLeadManualSchema = z.object({
  project_id: z.number().int().positive('project_id requerido'),
  nombre: z.string().min(1, 'Nombre requerido').max(200),
  // Email opcional ahora (un lead puede venir solo por WhatsApp con teléfono)
  email: z.string().email('Email no válido').transform((v) => v.toLowerCase().trim()).optional().nullable().or(z.literal('')),
  telefono: z.string().max(50).optional().nullable().or(z.literal('')),
  whatsapp_usuario: z.string().max(120).optional().nullable().or(z.literal('')),
  producto_interes_id: z.number().int().positive().optional().nullable(),
  canal: z.enum(['directo', 'referido', 'meta_ads', 'google_ads', 'tiktok_ads', 'organico', 'chatgpt_ia', 'whatsapp', 'meta_whatsapp']).default('directo'),
  notas: z.string().max(2000).optional().or(z.literal('')),
  // Tolerante al null: si la ficha no tiene campos propios, alguna pantalla
  // manda custom_fields = null y eso tumbaba el guardado ENTERO — telefono
  // incluido — con un "Expected object, received null" que no decia nada.
  custom_fields: z.record(z.string(), z.any()).nullable().optional(),
}).refine(
  (d) => Boolean((d.email && d.email.length > 0)
    || (d.telefono && d.telefono.length > 0)
    || (d.whatsapp_usuario && d.whatsapp_usuario.length > 0)),
  { message: 'Hace falta al menos una forma de contacto: correo, teléfono o usuario de WhatsApp' }
);

export const updateLeadSchema = z.object({
  nombre: z.string().min(1, 'Nombre no puede estar vacío').max(200).optional(),
  email: z.string().email('Email no válido').transform((v) => v.toLowerCase().trim()).nullable().optional().or(z.literal('')),
  telefono: z.string().max(50).nullable().optional(),
  notas: z.string().max(2000).nullable().optional(),
  producto_interes_id: z.number().int().positive().nullable().optional(),
  canal: z.enum(['meta_ads', 'google_ads', 'tiktok_ads', 'organico', 'chatgpt_ia', 'directo', 'referido', 'whatsapp', 'meta_whatsapp']).optional(),
  // Tolerante al null: si la ficha no tiene campos propios, alguna pantalla
  // manda custom_fields = null y eso tumbaba el guardado ENTERO — telefono
  // incluido — con un "Expected object, received null" que no decia nada.
  custom_fields: z.record(z.string(), z.any()).nullable().optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: 'Al menos un campo debe ser proporcionado',
});

/** Contadores de los filtros rapidos (#132). */
export const quickCountsSchema = z.object({
  projectId: z.coerce.number().int().positive().optional(),
  projectIds: z.string().regex(/^\d+(,\d+)*$/).optional()
    .transform((v) => v ? v.split(',').map(Number) : undefined),
  responsableId: z.coerce.number().int().positive().optional(),
  includeConverted: z.coerce.boolean().optional(),
});

/**
 * El repaso de fin de mes: que dijo la gestora al mirar la ficha (#132).
 *
 * Los tres valores son los que pidio Diego: «quien sigue vivo, quien ya no,
 * quien cambio de idea». Cerrado por enum y no por texto libre, porque de esto
 * se cuenta despues: con texto libre acabarian conviviendo «no sigue», «No
 * Sigue» y «ya no» y no se podria sumar nada.
 */
export const revisarLeadSchema = z.object({
  resultado: z.enum(['sigue', 'no_sigue', 'cambio'], {
    message: 'resultado debe ser sigue, no_sigue o cambio',
  }),
  nota: z.string().max(1000).optional().nullable(),
});
