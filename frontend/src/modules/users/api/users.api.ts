import client from '@/shared/api/client';
import type { UserRole } from '@/shared/types';

/** Un proyecto asignado, con su flag de round-robin. */
export interface ProjectAssignment {
  projectId: number;
  recibeLeads: boolean;
}

export interface CrmUser {
  id: number;
  nombre: string;
  email: string;
  /** El rol PRINCIPAL. Es el que sale en las listas y el que mira medio CRM. */
  role: UserRole;
  /** Roles de MAS: solo suman permisos. Vacio en casi todo el mundo. */
  roles_extra?: UserRole[];
  active: boolean;
  last_login_at: string | null;
  created_at: string | null;
  whatsapp_phone: string | null;
  whatsapp_display_name: string | null;
  avatar_url: string | null;
  projects: ProjectAssignment[];
  /**
   * Los permisos acotados. Van aparte del rol a proposito: ser «gestor» no basta
   * para decidir quien factura — Vanessa lo es y no debe.
   *
   * Estuvieron sin llegar aqui: el listado del backend los usaba en el WHERE
   * pero no los incluia en el SELECT, asi que nadie podia ver quien los tenia.
   * Por eso a Ana Comercial le falto uno desde su alta sin que nadie lo notara.
   * Ya vienen.
   */
  factura_manager?: boolean;
  editar_fechas_factura?: boolean;
  gestor_colaboraciones?: boolean;
  /**
   * Si usa el WhatsApp del CRM (#128).
   *
   * `null` significa que la migracion 156 todavia no esta aplicada — no que
   * este apagado. La pantalla lo distingue: con null la casilla no se puede
   * tocar y dice por que, en vez de dejar apagar algo que no se va a guardar.
   */
  usa_whatsapp?: boolean | null;
  /**
   * Las empresas ENTERAS de un admin (#220): le llegan también los campus que
   * se creen en ellas. `null` = falta la migración 203, no «ninguna».
   */
  empresa_ids?: number[] | null;
}

/** Una empresa del grupo: la sociedad emisora de los campus. */
export interface Empresa {
  id: number;
  razon_social: string;
}

export interface ListUsersParams {
  /** Proyecto concreto, o undefined para todos. */
  projectId?: number;
  /** El backend topa en 100. */
  limit?: number;
  page?: number;
}

export interface ListUsersResult {
  users: CrmUser[];
  /** Cuantos hay en total en el servidor — puede ser mayor que users.length. */
  total: number;
}

/**
 * El backend devuelve los proyectos en dos formas segun la antiguedad del dato:
 * `projects: [{projectId, recibeLeads}]` (actual) y `project_ids: [1,2]` (viejo).
 * Aqui se normaliza a una sola para que ningun componente tenga que saberlo.
 */
function normalizeProjects(raw: any): ProjectAssignment[] {
  const lista = raw?.projects;
  if (Array.isArray(lista) && lista.length > 0 && typeof lista[0] === 'object' && lista[0] !== null && 'projectId' in lista[0]) {
    return lista.map((p: any) => ({ projectId: Number(p.projectId), recibeLeads: !!p.recibeLeads }));
  }
  return (raw?.project_ids || []).map((id: number) => ({ projectId: Number(id), recibeLeads: false }));
}

function normalizeUser(raw: any): CrmUser {
  return {
    id: raw.id,
    nombre: raw.nombre || raw.name || '',
    email: raw.email || '',
    role: raw.role,
    // Los roles de mas, si los tiene. Vacio en casi todo el mundo.
    roles_extra: Array.isArray(raw.roles_extra) ? raw.roles_extra : [],
    active: raw.active !== false,
    last_login_at: raw.last_login_at ?? null,
    created_at: raw.created_at ?? null,
    whatsapp_phone: raw.whatsapp_phone ?? null,
    whatsapp_display_name: raw.whatsapp_display_name ?? null,
    avatar_url: raw.avatar_url ?? null,
    projects: normalizeProjects(raw),
    factura_manager: !!raw.factura_manager,
    editar_fechas_factura: !!raw.editar_fechas_factura,
    gestor_colaboraciones: !!raw.gestor_colaboraciones,
    // Sin `!!`: hace falta distinguir «apagado» de «todavia no hay columna».
    usa_whatsapp: raw.usa_whatsapp ?? null,
    // Igual que arriba: null si la migración 203 no está, para no fingir.
    empresa_ids: Array.isArray(raw.empresa_ids) ? raw.empresa_ids.map(Number) : null,
  };
}

export async function listUsers({ projectId, limit = 100, page = 1 }: ListUsersParams = {}): Promise<ListUsersResult> {
  const res = await client.get('/users', {
    params: {
      limit,
      page,
      // La pantalla de Usuarios es la que tiene que verlos a todos: profesores y
      // colaboraciones incluidos. El resto del CRM los pide sin este flag.
      incluirTodos: 'true',
      // El sentinel -1 («todos los proyectos») no vale: el backend valida > 0.
      projectId: projectId && projectId > 0 ? projectId : undefined,
    },
  });
  if (!res.success) throw new Error(res.error || 'No se pudieron cargar los usuarios');
  return {
    users: (res.data || []).map(normalizeUser),
    total: res.pagination?.total ?? (res.data || []).length,
  };
}

export interface CreateUserPayload {
  nombre: string;
  email: string;
  role: UserRole;
  /** Roles de MAS. Solo suman permisos; el principal sigue siendo `role`. */
  roles_extra?: UserRole[];
  projects: ProjectAssignment[];
  /** Empresas enteras (#220). Solo lo acepta el servidor de un super admin. */
  empresaIds?: number[];
  /** #694: excepciones de permisos, ya en el alta. Pide «Permisos de cada persona». */
  excepciones?: Record<string, boolean>;
}

export interface CreateUserResult {
  user: CrmUser;
  /** Link de invitacion — solo viene si el envio por email no salio. */
  setPasswordToken?: string;
}

export async function createUser(payload: CreateUserPayload): Promise<CreateUserResult> {
  const res = await client.post('/users', payload);
  if (!res.success) throw new Error(res.error || 'No se pudo crear el usuario');
  return { user: normalizeUser(res.data), setPasswordToken: res.data?.setPasswordToken };
}

/** Solo estos campos acepta el backend hoy. El email NO se puede cambiar. */
export interface UpdateUserPayload {
  nombre?: string;
  /** Solo lo acepta el servidor si quien lo manda es super admin (#246). */
  email?: string;
  /** Con el correo nuevo, mandarle el enlace para poner contraseña allí (#246). */
  reenviarEnlace?: boolean;
  role?: UserRole;
  /** Roles de MAS. Una lista vacia los quita todos, que es lo que se espera. */
  roles_extra?: UserRole[];
  projects?: ProjectAssignment[];
  /**
   * Formato viejo, que aqui sirve para una cosa que el nuevo no puede: dejar a
   * un usuario SIN proyectos. El backend lee `projects: []` como «no tocar»
   * (cae al else y se queda en null), mientras que `projectIds: []` si
   * desactiva todas sus asignaciones. Ver user.model.js · update().
   */
  projectIds?: number[];
  whatsapp_phone?: string;
  /**
   * Las casillas del formulario. Faltaban aqui, y por eso no se mandaban: el
   * dialogo las pintaba, se marcaban y al volver seguian como estaban. El
   * backend si las acepta desde el principio (`updateUserSchema`).
   */
  factura_manager?: boolean;
  editar_fechas_factura?: boolean;
  /** WhatsApp del CRM (#128). */
  usa_whatsapp?: boolean;
  /** Empresas enteras (#220). Lista vacía = quitarlas; sus campus se quedan. Solo super admin. */
  empresaIds?: number[];
}

export async function updateUser(id: number, payload: UpdateUserPayload): Promise<CrmUser> {
  const res = await client.patch(`/users/${id}`, payload);
  if (!res.success) throw new Error(res.error || 'No se pudo actualizar el usuario');
  return normalizeUser(res.data);
}

export async function deactivateUser(id: number): Promise<{ leads_huerfanizados?: number; leads_reasignados?: number }> {
  const res = await client.delete(`/users/${id}`);
  if (!res.success) throw new Error(res.error || 'No se pudo desactivar el usuario');
  return res.data || {};
}

export async function reactivateUser(id: number): Promise<void> {
  const res = await client.patch(`/users/${id}/reactivate`);
  if (!res.success) throw new Error(res.error || 'No se pudo reactivar el usuario');
}

/**
 * Reset de contraseña por un superadmin. Revoca sus refresh tokens: con la anterior
 * ya no entra, pero el JWT de acceso dura hasta 8 h y sus URL del MCP siguen vivas (#262).
 * Repetida, con las reglas de «Establece tu contraseña» (#248).
 */
export async function setUserPassword(id: number, password: string, confirmPassword: string): Promise<void> {
  const res = await client.patch(`/users/${id}/password`, { password, confirmPassword });
  if (!res.success) throw new Error(res.error || 'No se pudo cambiar la contraseña');
}

/**
 * Las empresas del grupo, para la casilla «todos los campus de esta empresa»
 * (#220). Salen todas, también las que aún no tienen campus: un admin se puede
 * dar de alta antes que el primero.
 */
export async function listEmpresas(): Promise<Empresa[]> {
  const res = await client.get('/projects/sociedades');
  if (!res.success) throw new Error(res.error || 'No se pudieron cargar las empresas');
  return (res.data || []).map((e: any) => ({ id: Number(e.id), razon_social: e.razon_social }));
}

/** Si cambiarle el correo a alguien puede dejarle sin prospectos de Make (#248). */
export interface AvisoCambioCorreo {
  email: string;
  campusEnReparto: number;
  prospectosAsignados: number;
  enviosDeMake: number;
  recibeProspectos: boolean;
}

export async function avisoCambioCorreo(id: number): Promise<AvisoCambioCorreo> {
  const res = await client.get(`/users/${id}/aviso-correo`);
  if (!res.success) throw new Error(res.error || 'No se pudo comprobar si recibe prospectos');
  return res.data as AvisoCambioCorreo;
}

/** Si quien da de alta puede dar un rol: como principal o como añadido (Tony, 03/11). */
export interface PuedeDarRol {
  puede: boolean;
  /** Los tres primeros permisos que le daría y quien da de alta no tiene. */
  faltan: string[];
  /** Cuántos son en total (pueden ser más de tres). */
  cuantos: number;
}

export interface RolAsignable {
  rol: UserRole;
  nombre: string;
  principal: PuedeDarRol;
  anadido: PuedeDarRol;
}

/** Qué roles puede dar en un alta quien pregunta. La misma regla que al guardar. */
export async function listRolesAsignables(): Promise<RolAsignable[]> {
  const res = await client.get('/users/roles-asignables');
  if (!res.success) throw new Error(res.error || 'No se pudo saber qué roles puedes dar');
  return (res.data || []) as RolAsignable[];
}

/**
 * Un correo del equipo que Brevo se niega a entregar (migración 290). Caso real
 * de ISEIE (17/11/2026): una gestora tres semanas sin avisos por un rebote duro.
 */
export interface BrevoBloqueo {
  id: number;
  user_id: number;
  /** El código de Brevo: hardBounce, contactFlaggedAsSpam, unsubscribedViaEmail… */
  codigo: string | null;
  /** Ya en castellano. */
  motivo: string | null;
  bloqueado_desde: string | null;
  detectado_at: string | null;
}

export interface BrevoBloqueos {
  /** Si la vigilancia está encendida (BREVO_BLOQUEADOS_ACTIVO). Apagada, no hay marcas. */
  activo: boolean;
  bloqueos: BrevoBloqueo[];
}

export async function listBrevoBloqueos(): Promise<BrevoBloqueos> {
  const res = await client.get('/users/brevo-bloqueos');
  if (!res.success) throw new Error(res.error || 'No se pudieron leer los bloqueos de Brevo');
  return { activo: !!res.data?.activo, bloqueos: (res.data?.bloqueos || []) as BrevoBloqueo[] };
}

/** «Desbloquear en Brevo». Si el buzón sigue sin existir, Brevo lo vuelve a bloquear. */
export async function desbloquearBrevo(id: number): Promise<void> {
  const res = await client.delete(`/users/${id}/brevo-bloqueo`);
  if (!res.success) throw new Error(res.error || 'Brevo no lo desbloqueó');
}

/**
 * Un cambio de correo con código (#1199), tal como lo ve administración en la
 * ficha. Nunca trae el código ni su hash. Una dirección que ya era de otra
 * persona se ve igual que una libre: el servidor no lo distingue aquí.
 */
export interface CambioDeCorreo {
  id: number;
  estado: 'pendiente' | 'confirmado' | 'anulado' | 'caducado';
  /** El correo que tenía al pedirlo (`null` si el registro no lo tiene). */
  de: string | null;
  a: string;
  pedido_at: string;
  expira_at: string;
  intentos: number;
  /** Cuándo se confirmó, se anuló o caducó. */
  cuando: string;
}

export interface CambiosDeCorreo {
  pendiente: CambioDeCorreo | null;
  historial: CambioDeCorreo[];
  intentos_max: number;
}

export async function getCambiosDeCorreo(userId: number): Promise<CambiosDeCorreo> {
  const res = await client.get(`/users/${userId}/cambios-de-correo`);
  if (!res.success) throw new Error(res.error || 'No se pudo cargar el cambio de correo');
  return res.data;
}

export async function anularCambioDeCorreo(userId: number): Promise<CambiosDeCorreo> {
  const res = await client.post(`/users/${userId}/cambios-de-correo/anular`);
  if (!res.success) throw new Error(res.error || 'No se pudo anular el cambio de correo');
  return res.data;
}

/* ─── Cuenta de Moodle por campus, en la ficha (CRM#1263) ─────────────────── */

/** enlazada · pendiente (su correo no es usuario del campus) · sin_cuenta (aún sin comprobar o sin cuenta). */
export type EstadoCuentaMoodle = 'enlazada' | 'pendiente' | 'sin_cuenta';

export interface CuentaMoodleEnlazada {
  id: number;
  nombre: string | null;
  /** El usuario de Moodle: solo si el servicio del campus lo deja ver. */
  usuario: string | null;
  email: string | null;
  suspendido: boolean;
}

export interface CampusCuentaMoodle {
  project_id: number;
  campus: string;
  /** Si es un campus de quien mira: solo en esos se enlaza o desenlaza. */
  gestionable: boolean;
  estado: EstadoCuentaMoodle;
  moodle_user_id: number | null;
  cuenta: CuentaMoodleEnlazada | null;
  aviso: string | null;
  error: string | null;
  admin_sitio_excepcion: boolean;
  admin_sitio_excepcion_at: string | null;
  admin_sitio_excepcion_por: string | null;
  /** En cuántos cursos tiene un rol de tutora y en cuántos está (#1394). null = no se sabe. */
  cursos_tutora?: number | null;
  cursos_matriculada?: number | null;
  /** Tutora con la cuenta enlazada y activa, pero sin ningún curso como profesora. */
  sin_cursos?: boolean;
}

export interface CuentasMoodleDeLaFicha {
  /** false: esa persona no usa «Mi campus» y no hay nada que enlazar. */
  aplica: boolean;
  campus: CampusCuentaMoodle[];
  admin_del_sitio?: boolean;
}

/** Una cuenta de Moodle encontrada por su correo. */
export interface CuentaMoodleEncontrada { id: number; nombre: string | null; email: string | null; suspendido: boolean }

export async function getCuentasMoodle(userId: number): Promise<CuentasMoodleDeLaFicha> {
  const res = await client.get(`/users/${userId}/moodle-campus`);
  if (!res.success) throw new Error(res.error || 'No se pudo cargar la cuenta de Moodle');
  return res.data;
}

export async function buscarCuentaMoodle(userId: number, projectId: number, correo: string): Promise<CuentaMoodleEncontrada | null> {
  const res = await client.get(`/users/${userId}/moodle-campus/${projectId}/buscar-cuenta?q=${encodeURIComponent(correo)}`);
  if (!res.success) throw new Error(res.error || 'No se pudo buscar la cuenta');
  return res.data ?? null;
}

/** Con `excepcionAdminDelSitio`, la cuenta de administración del sitio, confirmada en la ficha. */
export async function enlazarCuentaMoodle(
  userId: number, projectId: number, moodleUserId: number, excepcionAdminDelSitio = false,
): Promise<CuentasMoodleDeLaFicha> {
  const res = await client.post(`/users/${userId}/moodle-campus/${projectId}/vincular`,
    excepcionAdminDelSitio ? { moodleUserId, excepcionAdminDelSitio: true } : { moodleUserId });
  if (!res.success) throw new Error(res.error || 'No se pudo enlazar la cuenta');
  return res.data;
}

export async function desenlazarCuentaMoodle(userId: number, projectId: number): Promise<CuentasMoodleDeLaFicha> {
  const res = await client.post(`/users/${userId}/moodle-campus/${projectId}/desvincular`, {});
  if (!res.success) throw new Error(res.error || 'No se pudo desenlazar la cuenta');
  return res.data;
}
