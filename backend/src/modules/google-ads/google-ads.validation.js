import { z } from 'zod';

const FECHA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha AAAA-MM-DD');
const ID_GOOGLE = z.string().regex(/^\d{1,30}$/, 'Id de Google no válido');

export const periodoSchema = z.object({
  projectId: z.coerce.number().int().positive(),
  desde: FECHA,
  hasta: FECHA,
}).refine((o) => o.desde <= o.hasta, { message: '`desde` no puede ser posterior a `hasta`' })
  .refine((o) => (Date.parse(o.hasta) - Date.parse(o.desde)) / 86400000 <= 400, { message: 'Como mucho 400 días' });

export const campanaSchema = z.object({ campaignId: ID_GOOGLE });

export const sincronizarSchema = z.object({
  project_id: z.coerce.number().int().positive(),
});

export const asignarSchema = z.object({
  project_id: z.coerce.number().int().positive(),
  // El campus al que se apunta; null la devuelve al de su cuenta.
  destino: z.coerce.number().int().positive().nullable(),
});

// Integraciones del campus (#1145). Los ids se validan y explican en el servicio
// (10 cifras, 123-456-7890); aquí solo la forma.
const ID_CLIENTE = z.string().trim().max(20);

export const conexionSchema = z.object({
  projectId: z.coerce.number().int().positive(),
  customer_id: ID_CLIENTE,
  login_customer_id: ID_CLIENTE.optional().nullable(),
  // Solo para quien no pueda usar «Conectar con Google». Nunca vuelve.
  refresh_token: z.string().trim().max(2000).optional().nullable(),
}).strict();

export const autorizarSchema = z.object({
  projectId: z.coerce.number().int().positive(),
  customer_id: ID_CLIENTE,
  login_customer_id: ID_CLIENTE.optional().nullable(),
}).strict();

// La automática del campus desde la tarjeta (revisión de Diego del 01/12).
export const sincronizacionSchema = z.object({
  projectId: z.coerce.number().int().positive(),
  // null = «como diga el servidor»: vuelve a la reserva del `.env`.
  activo: z.boolean().nullable(),
}).strict();

export const probarSchema = z.object({
  projectId: z.coerce.number().int().positive(),
}).strict();

export const callbackSchema = z.object({
  state: z.string().max(4000).optional(),
  code: z.string().max(4000).optional(),
  error: z.string().max(200).optional(),
}).passthrough();

// La app de Google del CRM (#1273). La forma del ID se comprueba en el servicio,
// con su explicación; aquí, tamaños. Vacío = se queda el guardado.
const PIEZA = z.string().trim().max(400).optional().nullable();
export const appSchema = z.object({
  client_id: PIEZA,
  client_secret: PIEZA,
  developer_token: PIEZA,
}).strict();

export const probarAppSchema = z.object({
  client_id: PIEZA,
  client_secret: PIEZA,
}).strict();
