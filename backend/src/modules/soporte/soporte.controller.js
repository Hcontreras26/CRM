import * as model from './soporte.model.js';
import {
  crearTicketSchema, cambiarEstadoSchema, responderSchema, listarSchema,
  pedirAccesoSchema, listarAccesosSchema, gestionarAccesoSchema,
} from './soporte.validation.js';
import { AppError } from '../../shared/utils/AppError.js';
import { logger } from '../../shared/utils/logger.js';
import { tienePermiso } from '../../shared/middleware/permissions.js';
import { explicarPermisos } from '../permissions/permissions.service.js';
import { saveLocal, getLocal, deleteLocal } from '../../shared/services/localStorage.service.js';
import { sendTicketNuevoEmail } from '../../shared/services/brevo.service.js';
import { notifyUsers } from '../notifications/notifications.service.js';
import { veTodoElCrm, campusDeLaPersona, campusParaRecortar } from '../../shared/utils/ambito.js';

/**
 * Quien atiende Soporte puede responder, cambiar el estado y ver las notas internas.
 * Es el permiso `soporte.gestionar` (catálogo, Diego 01/12: «que Ángel CEDIA pueda marcar los
 * soportes como hechos; no es un ticket, es un permiso»): admin, soporte y quien lo tenga suelto.
 */
async function administra(req) {
  return tienePermiso(req, 'soporte.gestionar');
}

/**
 * HASTA DONDE LLEGA CADA UNO (#245).
 *
 *   superadmin y soporte  todos los tickets: son quienes atienden el CRM.
 *   admin                 los de SUS campus y los que abrio el mismo.
 *   el resto              solo los suyos.
 *
 * Antes cualquier admin veia todos. Un ticket lleva pasos, una URL y a menudo
 * una captura con datos de un cliente: que el admin de una empresa pudiera
 * leer los de otra es la misma fuga de la que ya se cerro en Tutores, donde un
 * admin de CEDIA veia a un profesor de ICTESS con su IBAN.
 */
async function alcanceDe(req) {
  if (!(await administra(req))) return { tipo: 'propios', projectIds: [] };
  // El rol solo decide el alcance (#423): un admin, sus campus; quien atiende Soporte sin ser
  // admin (rol soporte, o el permiso dado a una persona), todos, como soporte.
  if (veTodoElCrm(req.user) || req.user?.role !== 'admin') return { tipo: 'todo', projectIds: [] };
  return { tipo: 'campus', projectIds: await campusDeLaPersona(req.user.userId) };
}

/** ¿Alcanza este ticket quien pregunta, dado su alcance? */
function alcanza(alcance, req, { autorId, apuntadoPorId = null, projectId }) {
  if (alcance.tipo === 'todo') return true;
  if (autorId != null && autorId === req.user.userId) return true;
  // Quien lo apunto por otra persona (CRM#1307) lo sigue viendo: sin esto, un
  // admin que apunta uno «General» a nombre de otro lo perdia al guardarlo.
  if (apuntadoPorId != null && apuntadoPorId === req.user.userId) return true;
  if (alcance.tipo === 'campus') {
    return projectId != null && alcance.projectIds.includes(Number(projectId));
  }
  return false;
}

/**
 * ¿Este ticket es alcanzable por quien lo pide?
 *
 * Un ticket lleva dentro pasos para reproducir, una URL del CRM y a menudo una
 * captura, que puede tener datos de un cliente. No es una lista publica.
 *
 * Devuelve el ticket ya cargado para no consultarlo dos veces.
 *
 * Un ticket que no existe y uno que existe pero no es tuyo dan EL MISMO 404:
 * con un 403 para el segundo, probando numeros se sabria cuales existen.
 */
async function exigirAcceso(req, id) {
  const t = await model.porId(id);
  if (!t || !alcanza(await alcanceDe(req), req, { autorId: t.autorId, apuntadoPorId: t.apuntadoPorId, projectId: t.projectId })) {
    throw new AppError('Ticket no encontrado', 404, 'NOT_FOUND');
  }
  // Una peticion de acceso ajena pide ademas «Ver las peticiones de acceso»
  // (CRM#820). Mismo 404: que exista no es cosa de quien no puede verla.
  if (t.kind === 'access' && t.autorId !== req.user.userId && !(await tienePermiso(req, 'accesos.view'))) {
    throw new AppError('Ticket no encontrado', 404, 'NOT_FOUND');
  }
  return t;
}

/** Mover o borrar una peticion de acceso es «Gestionar las peticiones de acceso». */
async function exigirGestionSiEsAcceso(req, t) {
  if (t.kind === 'access' && !(await tienePermiso(req, 'accesos.gestionar'))) {
    throw new AppError('No autorizado', 403, 'FORBIDDEN');
  }
}

/**
 * El id de la URL: un entero positivo que cabe en INTEGER. Cualquier otra cosa
 * («abc», «1.5», uno enorme) es un 404, como un id que no existe: con
 * `Number('abc')` llegaba un NaN a la consulta y salia un error de Postgres.
 */
function idDe(valor, que = 'Ticket') {
  const s = String(valor ?? '');
  const n = /^\d{1,10}$/.test(s) ? Number(s) : NaN;
  if (!Number.isSafeInteger(n) || n < 1 || n > 2147483647) {
    throw new AppError(`${que} no encontrado`, 404, 'NOT_FOUND');
  }
  return n;
}

function parsear(schema, datos) {
  const r = schema.safeParse(datos);
  if (!r.success) throw new AppError(r.error.errors[0].message, 400, 'VALIDATION_ERROR');
  return r.data;
}

export async function listar(req, res, next) {
  try {
    const { projectId, ...f } = parsear(listarSchema, req.query);
    const alcance = await alcanceDe(req);
    const data = await model.listar({
      ...f,
      // «General (sin campus)» del filtro de /soporte (CRM#1307).
      projectId: projectId === 'general' ? undefined : projectId,
      sinCampus: projectId === 'general',
      // El recorte lo decide el servidor, no la pantalla: esconder el filtro y
      // fiarse seria dejar la puerta abierta a quien escriba la direccion.
      // `null` = sin recorte (superadmin y soporte); si no, los suyos y los de
      // sus campus.
      alcance: alcance.tipo === 'todo'
        ? null
        : { userId: req.user.userId, projectIds: alcance.projectIds },
      // Las peticiones de acceso de otros, solo con su permiso (CRM#820). Quien
      // no administra ya ve solo los suyos: no hace falta preguntar.
      sinAccesosDe: (await administra(req)) && (await tienePermiso(req, 'accesos.view')) ? null : req.user.userId,
    });
    res.json({
      success: true,
      data: data.tickets,
      pagination: { total: data.total, page: data.page, limit: data.limit, totalPages: data.totalPages },
    });
  } catch (err) { next(err); }
}

export async function porId(req, res, next) {
  try {
    const id = idDe(req.params.id);
    const t = await exigirAcceso(req, id);
    // Las notas internas no las ve quien abrio el ticket. Es lo que permite
    // discutir una averia sin que el comentario salga hacia fuera.
    t.comments = await model.mensajesDe(id, { incluirInternas: await administra(req) });
    t.attachments = await model.adjuntosDe(id);
    res.json({ success: true, data: t });
  } catch (err) { next(err); }
}

/**
 * El campus en el que se abre un ticket tiene que ser TUYO.
 *
 * Sin esto, cualquiera con sesion podia mandar un `projectId` ajeno y meter
 * tickets en la bandeja de otro campus (donde su admin los lee y los avisos le
 * llegan). Quien ve todo el CRM puede elegir cualquiera, pero que exista: una
 * clave foranea rota saldria como un 500. Para el resto, un campus que no es
 * suyo —exista o no— es el mismo 403, asi no se averigua cuales existen.
 */
async function exigirCampusPropio(req, projectId) {
  if (projectId == null) return;
  if (veTodoElCrm(req.user)) {
    if (!(await model.proyectoExiste(projectId))) {
      throw new AppError('Proyecto no encontrado', 404, 'NOT_FOUND');
    }
    return;
  }
  const mios = await campusDeLaPersona(req.user.userId);
  if (!mios.includes(Number(projectId))) {
    throw new AppError('Ese proyecto no es tuyo', 403, 'NO_ES_TUYO');
  }
}

export async function crear(req, res, next) {
  try {
    const { reportaId, ...d } = parsear(crearTicketSchema, req.body);
    await exigirCampusPropio(req, d.projectId);
    // «Lo reporta» (CRM#1307): el ticket es de quien lo reporta —lo ve, le
    // llegan las respuestas— y queda dicho quien lo apunto. Apuntarlo por otro
    // es un permiso del catalogo, no un rol.
    const porOtro = reportaId != null && reportaId !== req.user.userId;
    if (porOtro) {
      if (!(await tienePermiso(req, 'soporte.reportar_por_otro'))) {
        throw new AppError('No puedes apuntar un ticket a nombre de otra persona', 403, 'FORBIDDEN');
      }
      // Activa Y de su alcance (CRM#1315): la misma lista que le ofrece la
      // pantalla. Fuera de ella, el mismo 400 exista o no esa persona.
      if (!(await model.personaAlAlcance(reportaId, await campusParaRecortar(req)))) {
        throw new AppError('Esa persona no está entre las que puedes elegir', 400, 'VALIDATION_ERROR');
      }
    }
    const t = await model.crear({
      ...d,
      abiertoPor: porOtro ? reportaId : req.user.userId,
      apuntadoPor: porOtro ? req.user.userId : null,
    });

    // EL AVISO VA POR LA CAMPANA, NO POR CORREO.
    //
    // Angel: «no hay correo de soporte para el CRM, nosotros somos el
    // soporte». Con eso, mandar un correo a una direccion inventada seria dar
    // el aviso por hecho sin que llegue a nadie — y ya hay un sitio donde el
    // equipo mira todos los dias.
    //
    // Entra como ACCION, asi que cuenta para el globo y sale en «lo que toca»
    // del dashboard. Es exactamente lo que es: algo que alguien tiene que
    // atender.
    //
    // SOLO A QUIEN PUEDE VERLO: superadmin, soporte y los admins del campus del
    // ticket. `notifyAdmins` lo mandaba a TODOS los admins, y el aviso lleva el
    // titulo, el autor y la URL: se saltaba el recorte por campus de `listar`.
    // Sin destinatarios no se avisa a nadie (una lista vacia en `notifyUsers`
    // significaria «todos»).
    model.destinatariosDelAviso(t.projectId)
      .then((targetUserIds) => (targetUserIds.length ? notifyUsers({
        targetUserIds,
        type: 'ticket_nuevo',
        title: t.title,
        message: porOtro
          // El nombre, de la base: el token no lo lleva y salía «Alguien del equipo».
          ? `${t.apuntadoPor || req.user?.nombre || 'Alguien del equipo'} ha apuntado un ticket de ${t.autor || 'otra persona'}`
          : `${t.autor || req.user?.nombre || 'Alguien del equipo'} ha abierto un ticket`,
        // Directo a su ficha (CRM#1307).
        link_path: `/soporte/${t.id}`,
        metadata: { ticketId: t.id, kind: t.kind, severity: t.severity, url: t.url },
        triggered_by_user_id: req.user.userId,
      }) : null))
      .catch((e) => logger.error({ err: e.message, ticketId: t.id }, 'Aviso de ticket: error'));

    // Y ADEMAS por correo, SOLO si alguien ha puesto `SOPORTE_EMAIL`. Vacia
    // —que es el caso hoy— no manda nada y no falla. Se deja montado porque el
    // dia que haya un buzon de soporte es una linea de `.env`, no un cambio.
    //
    // Va sin esperar: abrir un ticket no puede tardar lo que tarde Brevo, y si
    // el correo falla el ticket ya esta guardado — que es lo que de verdad
    // importaba, porque antes no se guardaba en ningun sitio.
    sendTicketNuevoEmail({ ticket: t, autor: req.user })
      .then((r) => {
        if (r?.sent) logger.info({ ticketId: t.id }, 'Correo de ticket enviado');
        else logger.debug({ ticketId: t.id, reason: r?.reason }, 'Correo de ticket no enviado');
      })
      .catch((e) => logger.error({ err: e.message, ticketId: t.id }, 'Correo de ticket: error'));

    res.status(201).json({ success: true, data: t });
  } catch (err) { next(err); }
}

export async function responder(req, res, next) {
  try {
    const id = idDe(req.params.id);
    const antes = await exigirAcceso(req, id);
    const { body, interna } = parsear(responderSchema, req.body);
    // Solo quien administra puede dejar notas internas: si quien abrio el
    // ticket pudiera marcarlas, escribiria algo que el equipo no lee.
    const esInterna = interna && (await administra(req));
    await model.responder(id, req.user.userId, body, esInterna);
    // A quien lo reporto le llega la respuesta a la campana (CRM#1307): hasta
    // ahora nadie contestaba desde la pantalla, y una respuesta que nadie lee no
    // responde. Una nota interna no: no la ve.
    const t = await ticketEntero(req, id);
    if (!esInterna) {
      // El nombre, del propio mensaje (el token no lo lleva).
      const quien = t?.comments?.at(-1)?.autor || req.user?.nombre || 'Soporte';
      avisarAlAutor(req, antes, `${quien} ha respondido: ${body.slice(0, 200)}`);
    }
    res.status(201).json({ success: true, data: t });
  } catch (err) { next(err); }
}

/** El ticket con su hilo y sus adjuntos, como lo devuelve `porId`. */
async function ticketEntero(req, id) {
  const t = await model.porId(id);
  if (!t) return null;
  t.comments = await model.mensajesDe(id, { incluirInternas: await administra(req) });
  t.attachments = await model.adjuntosDe(id);
  return t;
}

/** La campana de quien reporto el ticket, si no es quien actua. Sin esperar. */
function avisarAlAutor(req, t, message) {
  if (!t?.autorId || t.autorId === req.user.userId) return;
  notifyUsers({
    targetUserIds: [t.autorId],
    type: 'ticket_respondido',
    title: t.title,
    message,
    link_path: `/soporte/${t.id}`,
    metadata: { ticketId: t.id, kind: t.kind },
    triggered_by_user_id: req.user.userId,
  }).catch((e) => logger.error({ err: e.message, ticketId: t.id }, 'Aviso de ticket respondido: error'));
}

/** Los estados en los que un ticket queda acabado: los dos piden su solucion. */
const ACABADOS = ['resolved', 'closed'];

export async function cambiarEstado(req, res, next) {
  try {
    // Solo quien administra: `exigirAcceso` deja pasar a quien abrio el ticket,
    // y un usuario raso no tiene por que poder cerrar su propio ticket (la
    // issue #38 no lo pide) y dejarlo fuera de lo que el equipo mira.
    if (!(await administra(req))) throw new AppError('No autorizado', 403, 'FORBIDDEN');
    const id = idDe(req.params.id);
    const t = await exigirAcceso(req, id);
    await exigirGestionSiEsAcceso(req, t);
    const { status, solucion } = parsear(cambiarEstadoSchema, req.body);
    // LA SOLUCION AL RESOLVER (CRM#1307). Es la norma: cada ajuste queda como
    // ticket resuelto con su descripcion y su solucion. Se pide al PASAR a
    // «Resuelto» o a «Cerrado» (CRM#1315, Diego: cerrar directamente tambien
    // deja el ticket acabado); uno que ya estaba en uno de los dos, o que ya
    // lleva su solucion en el hilo, no la vuelve a pedir. Una peticion de
    // acceso tiene su nota opcional en su propia ruta y no la pide.
    const acaba = ACABADOS.includes(status);
    const pasaAAcabado = acaba && !ACABADOS.includes(t.status);
    if (pasaAAcabado && t.kind !== 'access' && !solucion && !(await model.tieneSolucion(id))) {
      throw new AppError(
        `Escribe la solución para dejarlo ${status === 'closed' ? 'cerrado' : 'resuelto'}`, 400, 'SOLUCION_REQUERIDA');
    }
    // La solucion y el estado, en UNA transaccion (CRM#1315): si falla el
    // estado no queda una solucion suelta en el hilo de un ticket abierto.
    const actualizado = solucion && acaba
      ? await model.cambiarEstadoConSolucion(id, req.user.userId, status, solucion)
      : await model.cambiarEstado(id, status);
    if (pasaAAcabado) {
      const que = status === 'closed' ? 'Cerrado' : 'Resuelto';
      avisarAlAutor(req, t, solucion ? `${que}: ${solucion.slice(0, 200)}` : `Tu ticket está ${que.toLowerCase()}`);
    }
    res.json({ success: true, data: actualizado ? await ticketEntero(req, id) : null });
  } catch (err) { next(err); }
}

/**
 * Las personas para «Lo reporta» (CRM#1307). Con `soporte.reportar_por_otro`
 * en la ruta: es el mismo permiso que deja usarlas.
 */
export async function personas(req, res, next) {
  try {
    // Solo las de su alcance (CRM#1315): superadmin y soporte, todas; el
    // resto, las de sus campus.
    res.json({ success: true, data: await model.personas(await campusParaRecortar(req)) });
  } catch (err) { next(err); }
}

export async function subirAdjunto(req, res, next) {
  try {
    const id = idDe(req.params.id);
    await exigirAcceso(req, id);
    if (!req.file) throw new AppError('Archivo requerido', 400, 'FILE_REQUIRED');

    const ext = (req.file.originalname.split('.').pop() || 'bin')
      .toLowerCase().replace(/[^a-z0-9]/g, '');
    const azar = Math.random().toString(36).slice(2, 10);
    const clave = `tickets/${id}/a-${Date.now()}-${azar}.${ext}`;
    await saveLocal(clave, req.file.buffer);

    const a = await model.guardarAdjunto({
      ticketId: id, mensajeId: null, nombre: req.file.originalname,
      clave, mime: req.file.mimetype, bytes: req.file.size, subidoPor: req.user.userId,
    });
    res.status(201).json({ success: true, data: a });
  } catch (err) { next(err); }
}

/**
 * Descargar un adjunto.
 *
 * PIDE SESION Y COMPRUEBA DE QUIEN ES EL TICKET. Suena obvio y no lo es: en
 * Matriculas la ruta equivalente quedo publica «porque la URL ya es
 * no-guessable», y la URL era un entero correlativo — hoy se descargan DNI
 * escaneados sin credencial. Aqui la ruta va detras de `verifyToken` desde el
 * primer commit y ademas se comprueba el dueño.
 */
export async function descargarAdjunto(req, res, next) {
  try {
    const a = await model.adjuntoPorId(idDe(req.params.adjuntoId, 'Adjunto'));
    if (!a) throw new AppError('Adjunto no encontrado', 404, 'NOT_FOUND');
    if (!alcanza(await alcanceDe(req), req, { autorId: a.abierto_por, apuntadoPorId: a.apuntado_por, projectId: a.ticket_project_id })) {
      throw new AppError('Adjunto no encontrado', 404, 'NOT_FOUND');
    }
    const { buffer } = await getLocal(a.clave);
    res.setHeader('Content-Type', a.mime || 'application/octet-stream');
    // Que el navegador respete el tipo declarado y no se ponga a adivinarlo.
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(a.nombre)}"`);
    res.send(buffer);
  } catch (err) { next(err); }
}

/**
 * Borrar. Solo quien administra (y dentro de su alcance, que lo comprueba
 * `exigirAcceso`). El borrado es en cascada —mensajes y adjuntos— y no se
 * deshace, asi que no es cosa de quien abrio el ticket.
 *
 * Tambien se borran del disco los ficheros de sus adjuntos: la cascada solo
 * toca las filas y las capturas quedarian huerfanas.
 */
export async function borrar(req, res, next) {
  try {
    if (!(await administra(req))) throw new AppError('No autorizado', 403, 'FORBIDDEN');
    const id = idDe(req.params.id);
    await exigirGestionSiEsAcceso(req, await exigirAcceso(req, id));
    const claves = await model.clavesDeAdjuntos(id);
    await model.borrar(id);
    // Primero la fila y luego el disco: si el borrado fallara, no se pierden
    // capturas de un ticket que sigue ahi. Un fichero que no se deja borrar se
    // registra y no estropea la respuesta: el ticket ya no existe.
    for (const clave of claves) {
      try { await deleteLocal(clave); } catch (e) {
        logger.warn({ err: e.message, clave, ticketId: id }, 'Adjunto de ticket borrado: no se pudo quitar del disco');
      }
    }
    res.json({ success: true, data: { id } });
  } catch (err) { next(err); }
}

/** Cuanto se tarda en responder y en cerrar. Solo para quien administra. */
export async function tiempos(req, res, next) {
  try {
    if (!(await administra(req))) throw new AppError('No autorizado', 403, 'FORBIDDEN');
    const projectId = req.query.projectId ? Number(req.query.projectId) : null;
    const alcance = await alcanceDe(req);
    // Un admin mide SUS campus; pedir uno ajeno es un 403, no unos numeros.
    if (alcance.tipo === 'campus' && projectId && !alcance.projectIds.includes(projectId)) {
      throw new AppError('Ese proyecto no es tuyo', 403, 'NO_ES_TUYO');
    }
    res.json({
      success: true,
      data: await model.tiempos({
        projectId,
        projectIds: alcance.tipo === 'campus' ? alcance.projectIds : null,
      }),
    });
  } catch (err) { next(err); }
}

/* ─── Pedir acceso o permiso (CRM#820) ──────────────────────────────────────

  «Dale acceso a X», «se me cerró Claude», «necesito permisos de tutor»: le
  llegaban a Diego por chat. Ahora entran como un ticket de Soporte del tipo
  `access`, en la misma bandeja que el resto, y le llegan a soporte y a los
  admins del campus.

  NADA DE ESTO CREA USUARIOS NI DA PERMISOS. Solo deja la peticion apuntada,
  con su forma, para que soporte la prepare y la confirme quien pueda. Si un dia
  se quiere que «hecha» haga algo, que sea a mano y por la pantalla de siempre:
  una peticion no puede ser una puerta para darse permisos uno mismo.
*/

const QUE_SE_PIDE = {
  alta: 'Alta',
  permiso: 'Permiso',
  campus: 'Acceso a un campus',
  claude: 'Acceso a Claude / MCP',
  otro: 'Otra petición de acceso',
};

/** El titulo del ticket, para que la lista lo diga de un vistazo. */
export function tituloDeAcceso(d) {
  let t = QUE_SE_PIDE[d.tipo] || QUE_SE_PIDE.otro;
  if (d.tipo === 'alta') t += `: ${d.nombre}${d.correo ? ` (${d.correo})` : ''}`;
  else if (d.tipo === 'permiso' && d.permiso) t += `: ${d.permiso}`;
  else if (d.tipo === 'campus' && d.campus) t += `: ${d.campus}`;
  return t.slice(0, 300);
}

/** Lo que se guarda en `tickets.acceso`: solo lo que viene, sin claves vacias. */
export function datosDeAcceso(d) {
  const acceso = { tipo: d.tipo };
  if (d.permiso) acceso.permiso = d.permiso;
  if (d.nombre || d.correo) acceso.persona = { nombre: d.nombre || null, correo: d.correo || null };
  if (d.campus) acceso.campus = d.campus;
  return acceso;
}

/**
 * A quien avisar de una peticion: los del aviso de un ticket (superadmin,
 * soporte y los admins del campus) que ademas puedan VERLA. A quien se le haya
 * quitado «Ver las peticiones de acceso» no le llega un aviso que no puede abrir.
 */
async function destinatariosDeAcceso(projectId, quienPide) {
  const candidatos = await model.destinatariosDelAviso(projectId);
  const out = [];
  for (const id of candidatos) {
    if (id === quienPide) continue;
    try {
      const e = await explicarPermisos(id);
      if (e?.mapa?.['accesos.view'] === true) out.push(id);
    } catch (err) {
      logger.warn({ err: err.message, userId: id }, 'Peticion de acceso: no se pudieron leer los permisos de un destinatario');
    }
  }
  return out;
}

export async function pedirAcceso(req, res, next) {
  try {
    const d = parsear(pedirAccesoSchema, req.body);
    // El campus de la lista tiene que ser suyo, como en cualquier ticket. Uno
    // que no tiene —que es justo lo que puede estar pidiendo— va escrito en
    // `campus`, y la peticion queda sin campus: la ve soporte.
    await exigirCampusPropio(req, d.projectId);
    const t = await model.crearAcceso({
      abiertoPor: req.user.userId,
      projectId: d.projectId ?? null,
      titulo: tituloDeAcceso(d),
      explicacion: d.explicacion,
      url: d.url,
      acceso: datosDeAcceso(d),
    });

    // La campana, sin esperar: la peticion ya esta guardada, que es lo que importa.
    destinatariosDeAcceso(t.projectId, req.user.userId)
      .then((targetUserIds) => (targetUserIds.length ? notifyUsers({
        targetUserIds,
        type: 'acceso_pedido',
        title: t.title,
        message: `${req.user?.nombre || 'Alguien del equipo'} pide acceso`,
        link_path: '/soporte',
        metadata: { ticketId: t.id, kind: 'access', tipo: d.tipo, permiso: d.permiso || null },
        triggered_by_user_id: req.user.userId,
      }) : null))
      .catch((e) => logger.error({ err: e.message, ticketId: t.id }, 'Aviso de peticion de acceso: error'));

    res.status(201).json({ success: true, data: t });
  } catch (err) { next(err); }
}

/** Las peticiones de acceso, con el alcance de cualquier ticket (`accesos.view` en la ruta). */
export async function listarAccesos(req, res, next) {
  try {
    const f = parsear(listarAccesosSchema, req.query);
    const alcance = await alcanceDe(req);
    const data = await model.listar({
      ...f,
      kind: 'access',
      alcance: alcance.tipo === 'todo'
        ? null
        : { userId: req.user.userId, projectIds: alcance.projectIds },
    });
    res.json({
      success: true,
      data: data.tickets,
      pagination: { total: data.total, page: data.page, limit: data.limit, totalPages: data.totalPages },
    });
  } catch (err) { next(err); }
}

const COMO_QUEDA = {
  open: 'vuelve a estar abierta',
  in_review: 'está en proceso',
  follow_up: 'está en seguimiento',
  resolved: 'está hecha',
  closed: 'se ha cerrado sin hacer',
};

/**
 * Mover una peticion (`accesos.gestionar` en la ruta): en preparacion, hecha o
 * cerrada, con unas lineas opcionales que le llegan a quien la pidio como
 * respuesta del ticket. Solo cambia el ticket: no da nada a nadie.
 */
export async function gestionarAcceso(req, res, next) {
  try {
    const id = idDe(req.params.id);
    const t = await exigirAcceso(req, id);
    if (t.kind !== 'access') throw new AppError('Ticket no encontrado', 404, 'NOT_FOUND');
    const { status, nota } = parsear(gestionarAccesoSchema, req.body);
    if (nota) await model.responder(id, req.user.userId, nota, false);
    const actualizado = await model.cambiarEstado(id, status);

    if (t.autorId && t.autorId !== req.user.userId) {
      notifyUsers({
        targetUserIds: [t.autorId],
        type: 'acceso_respondido',
        title: t.title,
        message: `Tu petición ${COMO_QUEDA[status]}${nota ? `: ${nota.slice(0, 200)}` : ''}`,
        link_path: '/soporte',
        metadata: { ticketId: t.id, kind: 'access', status },
        triggered_by_user_id: req.user.userId,
      }).catch((e) => logger.error({ err: e.message, ticketId: t.id }, 'Aviso de peticion respondida: error'));
    }

    res.json({ success: true, data: actualizado });
  } catch (err) { next(err); }
}
