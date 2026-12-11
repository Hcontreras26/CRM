// Los tickets de soporte, contra el servidor (#38).
//
// Esto ERA storage local, con esta nota: «cuando exista /api/tickets, este
// modulo se reemplaza por el cliente API. La forma de los datos esta diseñada
// para migrar sin tocar la UI». Ya existe, y la forma se ha respetado: los
// tipos `Ticket`, `TicketStatus` y `CreateTicketInput` son los mismos, asi que
// los componentes no cambian de aspecto.
//
// LO UNICO QUE CAMBIA ES QUE AHORA SON ASINCRONAS. Una llamada al servidor no
// puede no serlo, y fingir lo contrario con una cache local devolveria datos
// viejos sin avisar.
//
// LOS QUE HUBIERA EN EL NAVEGADOR NO SE TRAEN. Estan en el `localStorage` de
// cada maquina y desde aqui no se alcanzan los de nadie mas. `ticketsViejos()`
// los devuelve para que la pantalla pueda decirlo en vez de hacerlos
// desaparecer en silencio.

import client from '@/shared/api/client';

export type TicketStatus = 'open' | 'in_review' | 'follow_up' | 'resolved' | 'closed';
export type TicketSeverity = 'low' | 'medium' | 'high' | 'critical';
// 'access' (CRM#820): una petición de acceso. Se crea solo con «Pedir acceso o
// permiso» (lib/accesos.ts), no con el formulario de siempre.
export type TicketKind = 'bug' | 'feature' | 'question' | 'access';

/**
 * Un adjunto. En el formulario lleva `dataUrl` (aún no está subido); del
 * servidor llega con su `id` y se descarga con sesión (`abrirAdjunto`).
 */
export interface TicketAttachment {
  id?: number;
  name: string;
  dataUrl?: string;
  mime?: string | null;
  size?: number;
}

export interface TicketComment {
  id: number;
  body: string;
  createdAt: string;
  autor?: string | null;
  autorId?: number | null;
  /** Nota interna: no la ve quien abrió el ticket (solo llega a quien administra). */
  interna?: boolean;
  /** La solución que se escribió al pasarlo a «Resuelto» (CRM#1307). */
  esSolucion?: boolean;
}

export interface Ticket {
  id: string;
  kind: TicketKind;
  severity: TicketSeverity;
  title: string;
  description: string;
  steps: string;
  expected: string;
  actual: string;
  whyItMatters: string;
  url: string;
  /** Solo en una petición de acceso: qué se pide, para quién y dónde. */
  acceso?: { tipo?: string; permiso?: string; persona?: { nombre?: string | null; correo?: string | null }; campus?: string } | null;
  /** Quien lo reporta: el ticket es suyo. */
  autor?: string | null;
  autorId?: number | null;
  /** Quien lo apuntó por él (CRM#1307); null si fue la misma persona. */
  apuntadoPor?: string | null;
  attachments: TicketAttachment[];
  status: TicketStatus;
  projectId: number | null;
  projectName: string | null;
  createdAt: string;
  updatedAt: string;
  /** Los dos instantes que miden el servicio: primera respuesta de otro y cierre. */
  primeraRespuestaAt?: string | null;
  cerradoAt?: string | null;
  comments: TicketComment[];
}

const STORAGE_KEY = 'crm.support-tickets';

export const TICKET_STATUS: Record<TicketStatus, { label: string; tone: string }> = {
  open:        { label: 'Abierto',        tone: 'amber' },
  in_review:   { label: 'En proceso',     tone: 'blue' },
  follow_up:   { label: 'En seguimiento', tone: 'violet' },
  resolved:    { label: 'Resuelto',       tone: 'emerald' },
  closed:      { label: 'Cerrado',        tone: 'zinc' },
};

export const TICKET_SEVERITY: Record<TicketSeverity, { label: string; tone: string }> = {
  low:      { label: 'Baja',     tone: 'zinc' },
  medium:   { label: 'Media',    tone: 'amber' },
  high:     { label: 'Alta',     tone: 'red' },
  critical: { label: 'Crítica',  tone: 'red' },
};

export const TICKET_KIND: Record<TicketKind, { label: string; icon: string }> = {
  bug:     { label: 'Bug',      icon: 'Bug' },
  feature: { label: 'Mejora',   icon: 'Lightning' },
  question:{ label: 'Pregunta', icon: 'Question' },
  access:  { label: 'Acceso',   icon: 'Key' },
};

/** Avisa a las pantallas abiertas de que la lista ha cambiado. Lo escuchaba
 *  ya el lanzador, asi que se mantiene y no hay que tocarlo. */
function avisar() {
  window.dispatchEvent(new Event('crm:tickets-changed'));
}

/**
 * Los tickets que quedaron en el navegador de esta maquina.
 *
 * No se migran: estan en `localStorage` y desde el servidor no se alcanzan.
 * Se devuelven para que la pantalla pueda decir que estan ahi en vez de que
 * desaparezcan sin explicacion.
 */
export function ticketsViejos(): Ticket[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

/** Los filtros de la lista de /soporte (CRM#1307). Vacío = sin ese filtro. */
export interface FiltrosTickets {
  estado?: TicketStatus | '';
  kind?: TicketKind | '';
  /** Un campus, o «general» para los que no tienen. */
  projectId?: number | 'general' | '';
  abiertoPor?: number | '';
  q?: string;
}

/**
 * Por qué no llegó algo, en palabras (#1424). Sin respuesta o un 5xx: el
 * servidor; si no, lo que diga él («No tienes permiso…»).
 */
export function porQueNoLlego(err: unknown): string {
  const e = err as { status?: number; message?: string } | null;
  if (!e?.status || e.status >= 500) return 'el servidor no respondió';
  return e.message || `error ${e.status}`;
}

/**
 * La lista, distinguiendo «no hay» de «no llegó» (#1424): con el servidor
 * caído, /soporte decía «Todavía no hay tickets.» y el panel «Sin tickets aún».
 */
export async function cargarTickets(filtros: FiltrosTickets = {}): Promise<{ tickets: Ticket[]; error: string | null }> {
  try {
    const r = await client.get<Ticket[]>('/soporte', { params: { limit: 200, ...filtros } });
    return { tickets: r.success && Array.isArray(r.data) ? r.data : [], error: null };
  } catch (err) {
    return { tickets: [], error: porQueNoLlego(err) };
  }
}

export async function listTickets(filtros: FiltrosTickets = {}): Promise<Ticket[]> {
  return (await cargarTickets(filtros)).tickets;
}

/** Las personas del CRM para «Lo reporta». Solo con `soporte.reportar_por_otro`. */
export async function personasParaReportar(): Promise<Array<{ id: number; nombre: string }>> {
  const r = await client.get('/soporte/personas').catch(() => ({ success: false, data: [] }));
  return r.success && Array.isArray(r.data) ? r.data : [];
}

/** Cuánto se tarda en responder y en cerrar (la mediana). Solo quien administra. */
export interface TiemposTickets {
  total: number;
  abiertos: number;
  sinResponder: number;
  medianaRespuestaSeg: number | null;
  medianaCierreSeg: number | null;
}

/** Las cifras, o por qué no llegaron (#1424: antes desaparecían sin decir nada). */
export async function cargarTiempos(): Promise<{ tiempos: TiemposTickets | null; error: string | null }> {
  try {
    const r = await client.get<TiemposTickets>('/soporte/tiempos');
    return { tiempos: r.success ? (r.data as TiemposTickets) : null, error: null };
  } catch (err) {
    return { tiempos: null, error: porQueNoLlego(err) };
  }
}

export async function tiemposTickets(): Promise<TiemposTickets | null> {
  return (await cargarTiempos()).tiempos;
}

/** Una duración en segundos, en corto: «45 min», «3 h», «2 d». */
export function duracionCorta(seg: number | null | undefined): string {
  if (seg == null || !Number.isFinite(seg) || seg < 0) return '—';
  const min = Math.round(seg / 60);
  if (min < 60) return `${Math.max(min, 1)} min`;
  const h = seg / 3600;
  if (h < 48) return `${Math.round(h)} h`;
  return `${Math.round(h / 24)} d`;
}

/** Entre dos instantes, en segundos. Sin el segundo, null. */
export function segundosEntre(desde?: string | null, hasta?: string | null): number | null {
  if (!desde || !hasta) return null;
  const s = (new Date(hasta).getTime() - new Date(desde).getTime()) / 1000;
  return Number.isFinite(s) ? s : null;
}

/**
 * Abre un adjunto en otra pestaña. Va con la sesión (la ruta la pide, y no
 * puede dejar de pedirla): por eso no es un `<a href>` sino un blob.
 */
export async function abrirAdjunto(adjuntoId: number) {
  const blob = (await client.get(`/soporte/adjuntos/${adjuntoId}`, { responseType: 'blob' })) as unknown as Blob;
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Un ticket (#1424). Un 404 o un 403 es «no existe o no es de tu alcance»
 * (`ticket` null, sin error); cualquier otro fallo es que no llegó, y se dice:
 * antes la ficha decía que no existía cuando solo había caído el servidor.
 */
export async function cargarTicket(id: string): Promise<{ ticket: Ticket | null; error: string | null }> {
  try {
    const r = await client.get<Ticket>(`/soporte/${id}`);
    return { ticket: r.success ? (r.data as Ticket) : null, error: null };
  } catch (err) {
    const status = (err as { status?: number } | null)?.status;
    if (status === 404 || status === 403) return { ticket: null, error: null };
    return { ticket: null, error: porQueNoLlego(err) };
  }
}

export async function getTicket(id: string): Promise<Ticket | null> {
  return (await cargarTicket(id)).ticket;
}

export interface CreateTicketInput {
  kind?: TicketKind;
  severity?: TicketSeverity;
  title?: string;
  description?: string;
  steps?: string;
  expected?: string;
  actual?: string;
  whyItMatters?: string;
  url?: string;
  attachments?: TicketAttachment[];
  projectId?: number | null;
  projectName?: string | null;
  /** «Lo reporta» (CRM#1307): de quién es, si no es de quien lo escribe. */
  reportaId?: number | null;
}

export async function createTicket(input: CreateTicketInput): Promise<Ticket | null> {
  const r = await client.post<Ticket>('/soporte', {
    reportaId: input.reportaId ?? null,
    kind: input.kind || 'question',
    severity: input.severity || 'low',
    title: input.title?.trim() || '(sin titulo)',
    description: input.description,
    steps: input.steps,
    expected: input.expected,
    actual: input.actual,
    whyItMatters: input.whyItMatters,
    url: input.url,
    projectId: input.projectId ?? null,
  }).catch(() => ({ success: false, data: null }));

  if (!r.success || !r.data) return null;
  const ticket = r.data as Ticket;

  // Los adjuntos van DESPUES y de uno en uno: el ticket tiene que existir
  // antes de poder colgarle nada. Si alguno falla, el ticket ya esta guardado
  // — que es lo que de verdad importaba.
  for (const a of input.attachments || []) {
    try {
      const fd = new FormData();
      fd.append('file', await comoFichero(a));
      await client.post(`/soporte/${ticket.id}/adjuntos`, fd);
    } catch { /* el ticket sigue en pie */ }
  }

  avisar();
  return ticket;
}

/** El formulario los trae como `dataUrl`; el servidor los quiere como fichero. */
async function comoFichero(a: TicketAttachment): Promise<File> {
  const blob = await (await fetch(a.dataUrl)).blob();
  return new File([blob], a.name, { type: blob.type });
}

/**
 * Cambiar el estado. Al pasar a «Resuelto» el servidor pide la `solucion`
 * (CRM#1307), que queda como mensaje del ticket. LANZA el error del servidor:
 * antes fallaba callado y la pantalla daba el cambio por hecho.
 */
export async function updateTicketStatus(id: string, status: TicketStatus, solucion?: string): Promise<Ticket | null> {
  // Avisa también si falla: la lista se recarga y no se queda con un estado que no es.
  try {
    const r = await client.patch<Ticket>(`/soporte/${id}/estado`, { status, solucion: solucion?.trim() || undefined });
    return r.success ? (r.data as Ticket) : null;
  } finally {
    avisar();
  }
}

/** Responder (o dejar una nota interna). Lanza el error del servidor. */
export async function addComment(id: string, body: string, interna = false): Promise<Ticket | null> {
  try {
    const r = await client.post<Ticket>(`/soporte/${id}/mensajes`, { body: body.trim(), interna });
    return r.success ? (r.data as Ticket) : null;
  } finally {
    avisar();
  }
}

/** Colgar un fichero de un ticket que ya existe. */
export async function subirAdjunto(id: string, file: File): Promise<void> {
  const fd = new FormData();
  fd.append('file', file);
  await client.post(`/soporte/${id}/adjuntos`, fd);
  avisar();
}

export async function deleteTicket(id: string): Promise<void> {
  await client.delete(`/soporte/${id}`).catch(() => {});
  avisar();
}
