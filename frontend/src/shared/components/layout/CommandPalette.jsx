import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useProjectContext } from '@/contexts/ProjectContext';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { crearCan } from '@/shared/hooks/usePermission';
import { ROLE_LABELS_CORTOS } from '@/modules/users/lib/usersUi';
import { STATUS_LABEL } from '@/modules/tasks/lib/taskUi';
import { useIdsDelAmbito } from '@/shared/hooks/useAmbito';
import {
  NAV_SECTIONS,
  construirNavSections,
  entradasDeSeccion,
  canSeeItem,
  applyLabel,
  esSoloColaboraciones,
  rutaPermitida,
} from '@/shared/components/layout/Sidebar';
import { pestanasDe, TABS } from '@/modules/webhooks/lib/pestanas';
import { TRASLADOS_DE_MENU } from '@/shared/components/layout/trasladosDeMenu';
import { reubicar } from '@/shared/components/layout/bloquesDelMenu';
import { esCampusMio } from '@/shared/hooks/useCampusMio';
import { isBetaAllowed } from '@/shared/config/betaConfig';
import { CERTIFEX_PANEL_AL_COMPILAR, useCertifexPanel } from '@/shared/lib/certifexPanel';
import { tipoDelMenu } from '@/shared/lib/proyectosIA';
import { rolesDe } from '@/shared/lib/roles';
import client from '@/shared/api/client';
import { abrirChatCrm } from '@/shared/lib/abrirChatCrm';
import { useLinksPagoEncendidos } from '@/shared/lib/linksPago';
import Iniciales from '@/shared/components/ui/Iniciales';
import { euros as importe } from '@/shared/lib/format';
import { STATUS_LABELS, STATUS_STYLES } from '@/shared/components/ui/StatusBadge';
import {
  MagnifyingGlass,
  SquaresFour,
  LinkSimple,
  ChatCircle,
  NoteBlank,
  Package,
  User,
  ArrowRight,
  Plus,
  Moon,
  Sun,
  SignOut,
  ClockCounterClockwise,
  Lightning,
  Keyboard,
  Receipt,
  Kanban,
  ChatCircleText,
  UserGear,
  ChalkboardTeacher,
  Invoice,
  Certificate,
  GraduationCap,
} from '@phosphor-icons/react';

const RECENT_KEY = 'crm.palette.recents';
const MAX_RECENTS = 5;

/**
 * Las direcciones que cambiaron de sitio: las de `TRASLADOS_DE_MENU` (#690,
 * los webhooks juntos en Conexión › Webhooks), sin copiarlas aquí. Un reciente
 * guardado con la de antes lleva a la nueva en vez de desaparecer.
 */
/**
 * Cada dirección movida: de dónde a dónde, y su sección, entrada y pestaña de
 * serie («Conexión › Webhooks» → «Conexión» y «Webhooks»; la pestaña,
 * «Prospectos», «Make»…), para que el nombre diga adónde va.
 */
export function movidasDe(traslados = TRASLADOS_DE_MENU, pestanas = TABS) {
  return traslados.flatMap((t) => t.de.map((d) => {
    // `t.a` va con los nombres de antes del reparto por bloques (#534, parte 3):
    // la sección que se enseña es la de ahora («Conexión» → «Configuración»).
    // Con el menú corto (#1441) puede ser una pestaña de una entrada («Ajustes ›
    // Conexiones › Webhooks»): la entrada es la última, y lo de antes, dónde está.
    const partes = reubicar(t.a).split(' › ');
    const entrada = partes.at(-1);
    const seccion = partes.length > 1 ? partes.slice(0, -1).join(' › ') : entrada;
    const pestana = pestanas.find((x) => x.to === d.a)?.label;
    return { antes: d.ruta, ahora: d.a, seccion, entrada, pestana };
  }));
}
const MOVIDAS = movidasDe();
const movidaDe = (to) => MOVIDAS.find(({ antes }) => to === antes
  || ['/', '?', '#'].some((sep) => to?.startsWith(`${antes}${sep}`)));
export function rutaDeHoy(to) {
  const m = movidaDe(to);
  return m ? `${m.ahora}${to.slice(m.antes.length)}` : to;
}
const nombreMovido = (entrada, pestana) => (pestana ? `${entrada} › ${pestana}` : entrada);

/**
 * El reciente con su dirección de hoy y, si se movió, con su nombre y su sección
 * de hoy («Webhooks › Prospectos» · «Conexión»). `movido`: su sección es la de
 * serie, y al pintarlo se le pone el nombre que le dé el campus (`applyLabel`).
 */
export function recienteDeHoy(e) {
  if (!e?.to) return e;
  const m = movidaDe(e.to);
  // Guardado ya con la dirección nueva (al pulsarlo, o por una versión anterior
  // que marcaba `movido: true`): se recompone desde su destino.
  const ya = !m && MOVIDAS.find(({ ahora }) => e.to === ahora || ['/', '?', '#'].some((sep) => e.to.startsWith(`${ahora}${sep}`)));
  const de = m || (e.movido ? ya : null);
  if (!de) return e;
  const movido = { entrada: de.entrada, pestana: de.pestana, seccion: de.seccion };
  return { ...e, to: rutaDeHoy(e.to), label: nombreMovido(de.entrada, de.pestana), sublabel: de.seccion, movido };
}

function getRecents() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const lista = raw ? JSON.parse(raw) : [];
    return Array.isArray(lista) ? lista.map(recienteDeHoy) : [];
  } catch { return []; }
}
function pushRecent(entry) {
  try {
    const list = getRecents().filter((e) => e.to !== entry.to);
    list.unshift(entry);
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENTS)));
  } catch {}
}

export function sinAcentos(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function fuzzyScore(label, keywords, q) {
  const normQ = sinAcentos(q).trim();
  if (!normQ) return 0;
  const text = sinAcentos(`${label || ''} ${keywords || ''}`);
  if (text.includes(normQ)) return 1;
  // match por iniciales de palabras (e.g. "ca" matches "Cuentas por cobrar Anuales")
  const initials = text.split(/\s+/).map((w) => w[0]).join('');
  if (initials.startsWith(normQ)) return 0.8;
  return 0;
}

/**
 * Las páginas que encuentra alguien: exactamente las de su menú (#591).
 *
 * Mismo recorrido que `Sidebar`: la sección que no aplica a este tipo de
 * proyecto (`salvoTipo`), `entradasDeSeccion` para las entradas, `canSeeItem`
 * para los hijos de un grupo, y fuera lo «Próximamente» (la marca del propio
 * menú o la lista de la beta). Nada de una lista aparte: lo nuevo del menú sale
 * solo, con el nombre que le ponga la empresa, y lo que el menú no enseña
 * tampoco se encuentra aquí.
 */
export function paginasDelBuscador({ user, can, activeProject, navSections = NAV_SECTIONS }) {
  const soloColab = esSoloColaboraciones(user);
  const userRoles = rolesDe(user);
  const modules = activeProject?.modules;
  // Como el menú: apagado lo del #44, un proyecto IA busca lo de siempre.
  const projectType = tipoDelMenu(activeProject?.type);
  const labelOverrides = activeProject?.sidebar_labels;
  const abre = (it) => it.to && !it.href && !it.comingSoon && isBetaAllowed(it.to);

  const list = [];
  const seen = new Set();
  const meter = (it, sublabel, iconoPadre) => {
    if (!abre(it) || seen.has(it.to)) return;
    seen.add(it.to);
    list.push({
      label: applyLabel(it.label, labelOverrides),
      sublabel: applyLabel(sublabel, labelOverrides),
      detail: it.detail || '',
      to: it.to,
      icon: it.icon || iconoPadre || SquaresFour,
      keywords: [it.keywords, it.detail, sublabel].filter(Boolean).join(' '),
    });
  };

  for (const section of navSections) {
    if (Array.isArray(section.salvoTipo) && section.salvoTipo.includes(projectType)) continue;
    for (const item of entradasDeSeccion(section, { user, can, modules, projectType, soloColab })) {
      if (Array.isArray(item.children)) {
        item.children
          .filter((c) => canSeeItem(c, userRoles, modules, projectType, soloColab, user, can))
          .forEach((c) => meter(c, item.label, item.icon));
      } else {
        meter(item, section.label);
      }
    }
  }
  return list;
}

/**
 * Qué tipos de resultado busca alguien (#591): los mismos permisos que
 * protegen su pantalla y su ruta, los efectivos de /auth/me (con sus
 * excepciones), nunca el nombre del rol. Si falta el permiso no se llama al
 * servidor; el ámbito (sus campus, solo lo suyo si es gestora) lo pone él.
 *
 * Sin excepciones por rol: el tutor solo tiene lo suyo en el catálogo (Diego,
 * 03/11), así que tampoco lo busca.
 */
export function queBusca({ can, certifexPanel = CERTIFEX_PANEL_AL_COMPILAR }) {
  const tiene = (p) => typeof can === 'function' && can(p) === true;
  const personas = tiene('leads.view');
  const productos = tiene('products.view');
  return {
    personas,
    clientes: personas && tiene('clients.view'),
    productos,
    crearProspecto: personas && tiene('leads.create'),
    crearProducto: productos && tiene('products.create'),
    // Ventas por número y facturas: el servidor acota a sus campus y, si es
    // gestora, a las suyas.
    ventas: tiene('conversions.view'),
    facturas: tiene('facturas.view'),
    tareas: tiene('tasks.view_own') || tiene('tasks.view_all'),
    // Las consultas de alumnos: las suyas si las atiende; las de sus campus si las supervisa.
    consultasPanel: tiene('consultas.view'),
    consultasPropias: tiene('consultas.atender') && !tiene('consultas.view'),
    // Personas del equipo: quien puede ver usuarios. El servidor da todos a
    // superadmin y soporte, y al resto solo los de sus campus.
    usuarios: tiene('users.view'),
    // Tutores: quien gestiona colaboraciones (sin DNI ni IBAN: eso, en su ficha).
    tutores: tiene('tutores.gestionar'),
    facturasColaborador: tiene('facturas_colaborador.ver_todas'),
    // Diplomas: con la pantalla encendida (como el menú) y su permiso.
    diplomas: certifexPanel && (tiene('diplomas.view') || tiene('diplomas.emit')),
    cursosMoodle: tiene('moodle.view'),
  };
}

/** A dónde lleva cada resultado. Rutas de App.jsx (lo comprueba la prueba). */
export const destinoDePersona = (l) => (l.status === 'convertido' ? `/clientes/${l.id}` : `/prospectos/${l.id}`);
export const destinoDeProducto = (p) => `/productos/${p.id}`;
export const destinoDeVenta = (v) => `/finanzas/ventas/${v.id}`;
// Una factura no tiene ficha propia: se abre la venta de la que cuelga, o la lista.
export const destinoDeFactura = (f) => (f.conversion_id ? `/finanzas/ventas/${f.conversion_id}` : '/finanzas/facturas');
export const destinoDeTarea = (t) => `/tareas?id=${t.id}`;
export const destinoDeConsulta = (c) => `/consultas/${c.id}`;
// Un usuario no tiene ficha: la pestaña Usuarios de Configuración, con su nombre en el buscador.
export const destinoDeUsuario = (u) => `/configuracion?pestana=users&buscar=${encodeURIComponent(u.nombre || u.email || '')}`;
// Tampoco un tutor: la lista de Tutores, filtrada por su nombre.
export const destinoDeTutor = (t) => `/tutores?buscar=${encodeURIComponent(t.nombre || t.email || '')}`;
// La factura de un colaborador: el Historial, con su colaborador y su mes.
export const destinoDeFacturaColaborador = (f) => `/finanzas/facturas-colaboradores?vista=historial&colaborador=${f.colaborador_id}${f.periodo ? `&periodo=${f.periodo}` : ''}`;
// Un diploma: Emitidos (clave `enviados`) o Revocados, filtrado por el alumno.
// #624: un número revertido (anulado) no está en Emitidos. Si hoy vale otro número para esa
// matrícula (`vigente`), lleva a ese en Emitidos. Si no, a Revertidos, con el número anulado, y
// ahí dice en cuál de estos casos está:
//  · curso cerrado (se revocó un diploma de ese curso): no se vuelve a emitir;
//  · se volvió a emitir, y ese también se revirtió;
//  · todavía no se volvió a emitir: su matrícula está en «Aprobados sin diploma».
// Un Certifex anterior no manda `vigente`: entonces vale `sustituidaPor`.
const vigenteDe = (d) => (d.anulacion && 'vigente' in d.anulacion ? d.anulacion.vigente : d.anulacion?.sustituidaPor) || null;
export const destinoDeDiploma = (d) => {
  if (d.anulada) {
    const v = vigenteDe(d);
    return v
      ? `/clientes/matriculas/diplomas?pestana=enviados&buscar=${encodeURIComponent(v)}`
      : `/clientes/matriculas/diplomas?pestana=revertidos&buscar=${encodeURIComponent(d.nexpediente || d.alumno || '')}`;
  }
  return `/clientes/matriculas/diplomas?pestana=${d.revocada ? 'revocados' : 'enviados'}&buscar=${encodeURIComponent(d.alumno || d.nexpediente || '')}`;
};
// Lo que dice la fila de un diploma anulado: si hoy vale otro número, cuál.
export const rotuloAnulado = (d) => (d.anulacion?.cursoCerrado
  ? 'Anulado (revertido) · se revocó un diploma de ese curso: curso cerrado'
  : vigenteDe(d) ? `Anulado (revertido) · hoy vale ${vigenteDe(d)}` : 'Anulado (revertido)');
// Un curso de Moodle: la pantalla de su campus, con su nombre en el buscador y todos los estados.
export const destinoDeCursoMoodle = (c, campus) => `/conexion/moodle/${campus}?estado=todos&q=${encodeURIComponent(c.nombre || '')}`;

/**
 * Si antes de abrir un resultado hay que ponerse en su campus (revisión del
 * 02/11). La ficha de un producto pide un campus en la cabecera: con «Todos» o
 * con una empresa, llevaba al muro «Elige un campus». La de una venta (y la
 * factura, que abre su venta) vale con una empresa (`CON_SOCIEDAD_OK`), pero
 * no con «Todos». Las personas no: `/prospectos/:id` y `/clientes/:id` abren
 * con cualquier cabecera.
 */
export function campusAlAbrir(item, { unCampus, todos }) {
  // Un reciente guarda el tipo de lo que abrió (`tipo`): vale lo mismo.
  const tipo = item.tipo || item.type;
  if (!item.projectId || unCampus) return null;
  if (tipo === 'product') return Number(item.projectId);
  if ((tipo === 'venta' || tipo === 'factura') && todos) return Number(item.projectId);
  return null;
}

/** «1234» o «#1234»: el número de una venta. */
export const numeroDeVenta = (q) => (/^#?\d{1,9}$/.test(q.trim()) ? q.trim().replace('#', '') : null);
/** «F-2026/0641» se guarda como «2026/0641»: se quita la «F-» de delante. */
export const terminoDeFactura = (q) => q.trim().replace(/^f\s*-?\s*(?=\d)/i, '');

/**
 * Un reciente solo se enseña si hoy se podría volver a encontrar: si a alguien
 * le quitan un permiso, el reciente de esa pantalla desaparece con él.
 */
export function recienteSigueValiendo(to, { pages, busca, can, modules, projectType }) {
  if (pages.some((p) => p.to === to)) return true;
  // Una pestaña de Conexión › Webhooks o la ficha de un webhook (#690; los
  // recientes de las direcciones de antes llegan aquí traducidos, `rutaDeHoy`).
  // El buscador no las lista (enseña lo mismo que el menú), pero un reciente
  // vale si hoy se puede abrir, con las reglas de su barra de pestañas
  // (`SubNav`): el permiso de su ruta, el módulo y el tipo del campus. Solo las
  // que existen: la de transferencias no tiene ficha (App.jsx).
  const pestana = /^(\/conexion\/webhooks\/(?:prospectos|make|transferencias))(?:[?#].*)?$/.exec(to)
    || /^(\/conexion\/webhooks\/(?:prospectos|make))\/\d+(?:[?#].*)?$/.exec(to);
  if (pestana) {
    return pages.some((p) => p.to === '/conexion/webhooks')
      && typeof can === 'function' && rutaPermitida(pestana[1], can)
      && pestanasDe(modules, projectType).some((t) => t.to === pestana[1]);
  }
  if (/^\/prospectos\/\d+$/.test(to)) return busca.personas;
  if (/^\/clientes\/\d+$/.test(to)) return busca.clientes;
  if (/^\/productos\/\d+$/.test(to)) return busca.productos;
  if (/^\/finanzas\/ventas\/\d+$/.test(to)) return busca.ventas || busca.facturas;
  if (/^\/tareas\?id=\d+$/.test(to)) return busca.tareas;
  if (/^\/consultas\/\d+$/.test(to)) return busca.consultasPanel || busca.consultasPropias;
  if (to.startsWith('/configuracion?pestana=users')) return busca.usuarios;
  if (to.startsWith('/tutores?buscar=')) return busca.tutores;
  if (to.startsWith('/finanzas/facturas-colaboradores?')) return busca.facturasColaborador;
  if (to.startsWith('/clientes/matriculas/diplomas?')) return busca.diplomas;
  if (/^\/conexion\/moodle\/\d+\?/.test(to)) return busca.cursosMoodle;
  return false;
}

const SIN_OTROS = {
  ventas: [], facturas: [], tareas: [], consultas: [], usuarios: [],
  tutores: [], facturasColaborador: [], diplomas: [], cursosMoodle: [],
};
/** «2026-10» → «Octubre 2026», como lo dice la pantalla de facturas de colaboradores. */
export function nombreDelMes(periodo) {
  if (!/^\d{4}-\d{2}$/.test(periodo || '')) return periodo || '';
  const s = new Date(Number(periodo.slice(0, 4)), Number(periodo.slice(5, 7)) - 1, 1)
    .toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Letras a partir de las que se pregunta al servidor. */
export const MIN_SERVIDOR = 2;
/**
 * Diplomas y cursos de Moodle se preguntan EN VIVO a Certifex y a cada Moodle:
 * desde tres letras, y por su lado, sin hacer esperar al resto de resultados.
 */
export const MIN_REMOTO = 3;

/**
 * Lo que llega del servidor como clave («por_hacer», «gestor»), dicho como lo
 * dice el resto del CRM; si no hay etiqueta, «por_hacer» → «Por hacer».
 */
export function legible(valor, etiquetas = {}) {
  if (!valor) return '';
  if (etiquetas[valor]) return etiquetas[valor];
  const s = String(valor).replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const linksEncendidos = useLinksPagoEncendidos();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [recents, setRecents] = useState(() => getRecents());
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const navigate = useNavigate();
  const { activeProject, projects, switchProject, activeIssuerId, isAllProjects } = useProjectContext();
  const { user, logout, permissions } = useAuth();
  const { theme, toggleTheme } = useTheme();
  // `usePermission()` da una función `can` NUEVA en cada render. Aquí no vale:
  // `busca` y `search` dependen de ella, y una búsqueda «nueva» en cada render
  // relanzaba la búsqueda, que al pintar provocaba otro render… en bucle (se vio
  // en local: 75 peticiones por un «gonzalez»). La misma `can`, una vez por
  // usuario y mapa de permisos.
  const can = useMemo(() => crearCan(user, permissions), [user, permissions]);
  const idsDelAmbito = useIdsDelAmbito();

  const certifexPanel = useCertifexPanel();
  const pages = useMemo(
    () => paginasDelBuscador({ user, can, activeProject, navSections: construirNavSections(certifexPanel) }),
    [user, can, activeProject, certifexPanel]
  );
  const busca = useMemo(() => queBusca({ can, certifexPanel }), [can, certifexPanel]);

  // Crear solo si puede crear y su menú tiene la pantalla: si no, es el muro.
  const quickActions = useMemo(() => [
    busca.crearProspecto && pages.some((p) => p.to === '/prospectos')
      && { id: 'qa-new-lead', label: 'Crear nuevo prospecto', icon: Plus, keywords: 'nuevo lead crear contacto', run: () => navigate('/prospectos?new=1') },
    busca.crearProducto && pages.some((p) => p.to === '/productos')
      && { id: 'qa-new-product', label: 'Crear nuevo producto', icon: Plus, keywords: 'nuevo producto crear catalogo', run: () => navigate('/productos?new=1') },
    { id: 'qa-toggle-theme', label: theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro', icon: theme === 'dark' ? Sun : Moon, keywords: 'tema dark light claro oscuro', run: () => toggleTheme() },
    { id: 'qa-shortcuts', label: 'Ver atajos de teclado', icon: Keyboard, keywords: 'atajos teclado shortcuts ayuda', run: () => window.dispatchEvent(new Event('crm:open-shortcuts')) },
    { id: 'qa-logout', label: 'Cerrar sesión', icon: SignOut, keywords: 'logout salir', run: async () => { await logout(); navigate('/login'); } },
  ].filter(Boolean), [busca, pages, theme, toggleTheme, navigate, logout]);

  // Cambio de proyecto como acción rápida
  const projectActions = useMemo(() => (
    (projects || [])
      .filter((p) => p.id !== activeProject?.id)
      .map((p) => ({
        id: `proj-${p.id}`,
        label: `Cambiar a ${p.nombre}`,
        sublabel: 'Proyecto',
        icon: SquaresFour,
        keywords: `proyecto cambiar ${p.nombre} ${p.slug || ''}`,
        run: () => switchProject(Number(p.id)),
      }))
  ), [projects, activeProject?.id, switchProject]);

  // Keyboard shortcut + evento custom
  useEffect(() => {
    function handleKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
        setQuery('');
        setSelectedIdx(0);
        setRecents(getRecents());
      }
      if (e.key === 'Escape') setOpen(false);
    }
    function handleOpen() {
      setOpen(true);
      setQuery('');
      setSelectedIdx(0);
      setRecents(getRecents());
    }
    window.addEventListener('keydown', handleKey);
    window.addEventListener('crm:open-palette', handleOpen);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('crm:open-palette', handleOpen);
    };
  }, []);

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);

  const [leadResults, setLeadResults] = useState([]);
  const [productResults, setProductResults] = useState([]);
  const [otros, setOtros] = useState(SIN_OTROS);
  const [searching, setSearching] = useState(false);
  // El catálogo de cada campus se pide una vez por apertura, no en cada tecla:
  // con una empresa arriba eran catorce peticiones por letra.
  const catalogos = useRef(new Map());
  useEffect(() => { if (open) catalogos.current = new Map(); }, [open]);
  // Cada búsqueda lleva su número: si escribes «go» y luego «gonzalez», la
  // respuesta de «go» puede llegar la última y tapar la buena. Solo vale la última.
  const ultima = useRef(0);

  const search = useCallback(async (q) => {
    const turno = ++ultima.current;
    const vigente = () => turno === ultima.current;
    const vaciar = () => { setLeadResults([]); setProductResults([]); setOtros(SIN_OTROS); setSearching(false); };
    // Al servidor, desde dos letras (o un número de venta): con una sola, cada
    // tecla eran siete búsquedas sobre toda la base. Páginas y acciones, desde la primera.
    if (!q || (q.length < MIN_SERVIDOR && !numeroDeVenta(q))) return vaciar();

    // Un campus, o los del ámbito («Todos» o una empresa): el servidor exige
    // projectId o projectIds y los recorta a los de la persona.
    const hasSingleProject = activeProject?.id && activeProject.id > 0;
    const campus = hasSingleProject ? [activeProject.id] : idsDelAmbito;
    // Con un solo dígito, solo la venta de ese número; lo demás, desde dos letras.
    const b = q.length < MIN_SERVIDOR ? { ventas: busca.ventas } : busca;
    const algo = Object.values(b).some(Boolean);
    if (!campus.length || !algo) return vaciar();
    const ambito = hasSingleProject ? `projectId=${activeProject.id}` : `projectIds=${campus.join(',')}`;
    const lista = (r, campo) => (r?.success ? (campo ? r.data?.[campo] : r.data) : null);
    const pedir = (url) => client.get(url).catch(() => ({ success: false }));
    const nada = { success: true, data: [] };

    const catalogoDe = (pid) => {
      // Solo de un campus suyo: si no, 403 PROJECT_FORBIDDEN (CRM#859).
      if (!esCampusMio(projects, pid)) return Promise.resolve([]);
      if (!catalogos.current.has(pid)) {
        catalogos.current.set(pid, client.get(`/products?projectId=${pid}`)
          .then((r) => (r.success && Array.isArray(r.data) ? r.data : []))
          .catch(() => []));
      }
      return catalogos.current.get(pid);
    };

    // Cada tipo, solo con su permiso: si falta, no se llama (#591). El ámbito
    // (sus campus, y si es gestora solo lo suyo) lo pone la ruta del servidor.
    const texto = encodeURIComponent(q);
    const numero = numeroDeVenta(q);
    // Las consultas van por la cabecera: un campus, o una empresa; con «Todos», las de sus campus.
    const ambitoConsultas = hasSingleProject ? `&projectId=${activeProject.id}` : (activeIssuerId ? `&issuerId=${activeIssuerId}` : '');
    // Usuarios: acotados a la cabecera si hay un campus o una empresa; con «Todos», sin acotar
    // (al superadmin le saldría solo quien tiene campus, y soporte no tiene ninguno).
    const ambitoUsuarios = hasSingleProject || activeIssuerId ? `&projectIds=${campus.join(',')}` : '';

    setSearching(true);
    try {
      // Lo remoto (Certifex y Moodle) sale a la vez pero no se espera: llega cuando llega.
      const remoto = q.length >= MIN_REMOTO && (b.diplomas || (b.cursosMoodle && hasSingleProject));
      // Lo que traiga lo remoto de ESTA búsqueda: si llega antes que lo demás, lo
      // recoge el resto al pintar; si llega después, se pinta solo.
      let remotoLlegado = null;
      let principalPintado = false;
      if (remoto) {
        Promise.all([
          b.diplomas ? pedir(`/certifex/diplomas?estado=todos&q=${texto}&tam=5`) : nada,
          b.cursosMoodle && hasSingleProject
            ? pedir(`/moodle/cursos?proyecto_id=${activeProject.id}&estado=todos&texto=${texto}&limite=5&con_alumnos=0`)
            : nada,
        ]).then(([diplomasRes, moodleRes]) => {
          if (!vigente()) return;
          const filas = (r, campo) => { const l = lista(r, campo); return Array.isArray(l) ? l.slice(0, 5) : []; };
          remotoLlegado = {
            diplomas: filas(diplomasRes, 'filas'),
            cursosMoodle: filas(moodleRes, 'cursos').map((c) => ({ ...c, campus: activeProject.id })),
          };
          if (principalPintado) setOtros((antes) => ({ ...antes, ...remotoLlegado }));
        });
      }
      const [leadsRes, catalogo, ventaRes, facturasRes, tareasRes, consultasRes, usuariosRes, tutoresRes, facturasColRes] = await Promise.all([
        b.personas
          // `includeConverted`: Diego, 14/09: buscar también a los clientes;
          // solo para quien puede abrir su ficha (clients.view).
          ? pedir(`/leads?${ambito}&search=${texto}&limit=5${b.clientes ? '&includeConverted=1' : ''}`)
          : nada,
        b.productos
          ? Promise.all(campus.map(catalogoDe)).then((listas) => {
            const vistos = new Set();
            return listas.flat().filter((p) => !vistos.has(p.id) && vistos.add(p.id));
          })
          : [],
        // Una venta por su número: la ficha ya comprueba campus y, si es gestora, que sea suya.
        b.ventas && numero ? pedir(`/conversions/${numero}`) : { success: false },
        // La lista de facturas entiende un campus cada vez (`GET /invoices` no
        // acepta `projectIds`): con «Todos» eran diez peticiones por búsqueda.
        // Facturas, solo con un campus en la cabecera (revisión del 02/11).
        b.facturas && hasSingleProject
          ? pedir(`/invoices?projectId=${activeProject.id}&search=${encodeURIComponent(terminoDeFactura(q))}&limit=5`)
          : nada,
        b.tareas ? pedir(`/tasks?search=${texto}`) : nada,
        b.consultasPanel ? pedir(`/consultas?buscar=${texto}${ambitoConsultas}`)
          : b.consultasPropias ? pedir(`/consultas/mias?buscar=${texto}`) : nada,
        b.usuarios ? pedir(`/users/buscar?q=${texto}${ambitoUsuarios}`) : nada,
        b.tutores ? pedir(`/tutores/buscar?q=${texto}${ambitoUsuarios}`) : nada,
        // Por empresa: con una arriba, la suya; si no, las de sus campus (lo recorta el servidor).
        b.facturasColaborador
          ? pedir(`/facturas-colaborador/facturas?vista=historial&q=${texto}${activeIssuerId ? `&issuerId=${activeIssuerId}` : ''}`)
          : nada,
      ]);
      if (!vigente()) return;

      setLeadResults(lista(leadsRes) || []);
      // Productos: filtrado aquí, sin acentos (Diego, 02/11).
      const normQ = sinAcentos(q);
      setProductResults(catalogo.filter((p) =>
        sinAcentos(p.nombre).includes(normQ) || sinAcentos(p.codigo || p.sku).includes(normQ),
      ).slice(0, 5));
      const venta = ventaRes.success && ventaRes.data?.id ? ventaRes.data : null;
      const deLista = (r, campo) => { const l = lista(r, campo); return Array.isArray(l) ? l.slice(0, 5) : []; };
      setOtros({
        ventas: venta ? [venta] : [],
        facturas: deLista(facturasRes),
        tareas: deLista(tareasRes),
        consultas: deLista(consultasRes, 'consultas'),
        usuarios: deLista(usuariosRes),
        tutores: deLista(tutoresRes),
        facturasColaborador: deLista(facturasColRes, 'facturas'),
        // Lo remoto, si ya llegó; si no, vacío hasta que llegue (nunca lo de la búsqueda anterior).
        diplomas: remotoLlegado?.diplomas ?? [],
        cursosMoodle: remotoLlegado?.cursosMoodle ?? [],
      });
      principalPintado = true;
    } catch {
      if (vigente()) vaciar();
    } finally {
      if (vigente()) setSearching(false);
    }
  }, [activeProject?.id, activeIssuerId, idsDelAmbito, busca, projects]);

  useEffect(() => {
    // Cerrado no busca: si se cierra con Escape dejando texto y luego cambia la
    // cabecera, no hay nadie mirando.
    if (!open) return undefined;
    const q = query.trim();
    // «Buscando…» desde que escribes, no desde que sale la petición: si no, entre
    // tecla y respuesta asomaba «No hay resultados».
    if (q.length >= MIN_SERVIDOR || numeroDeVenta(q)) setSearching(true);
    const timer = setTimeout(() => search(q), 250);
    return () => clearTimeout(timer);
  }, [open, query, search]);

  // Construye la lista plana de resultados (con grupos visuales) según query
  const groups = useMemo(() => {
    const q = query.trim();
    const out = [];

    if (!q) {
      // Estado inicial: recientes + acciones rápidas
      const vigentes = recents.filter((r) => recienteSigueValiendo(r.to, { pages, busca, can, modules: activeProject?.modules, projectType: tipoDelMenu(activeProject?.type) }));
      if (vigentes.length > 0) {
        out.push({
          label: 'Recientes',
          items: vigentes.map((r) => ({
            type: 'recent',
            // Movido: con los nombres que este campus da a su menú, desde los de serie.
            label: r.movido ? nombreMovido(applyLabel(r.movido.entrada, activeProject?.sidebar_labels), r.movido.pestana) : r.label,
            // La sección puede tener varias partes («Ajustes › Conexiones»): el nombre del campus, en cada una.
            sublabel: r.movido ? r.movido.seccion.split(' › ').map((s) => applyLabel(s, activeProject?.sidebar_labels)).join(' › ') : r.sublabel,
            movido: r.movido,
            to: r.to,
            tipo: r.tipo,
            projectId: r.projectId,
            icon: ClockCounterClockwise,
          })),
        });
      }
      out.push({
        label: 'Acciones rápidas',
        items: quickActions.map((a) => ({ type: 'action', ...a })),
      });
      out.push({
        label: 'Páginas frecuentes',
        items: pages.slice(0, 6).map((s) => ({ type: 'section', ...s })),
      });
      return out;
    }

    // Con query — calcula scores y agrupa
    const sectionMatches = pages
      .map((s) => ({ ...s, score: fuzzyScore(s.label, s.keywords, q) }))
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const actionMatches = [...quickActions, ...projectActions]
      .map((a) => ({ ...a, score: fuzzyScore(a.label, a.keywords, q) }))
      .filter((a) => a.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    // Primero las personas, que es lo que más se busca; luego acciones y pantallas.
    if (leadResults.length > 0) {
      const campusDe = (id) => (projects || []).find((p) => Number(p.id) === Number(id))?.nombre;
      out.push({
        label: 'Personas',
        items: leadResults.map((l) => ({
          type: 'lead',
          label: l.nombre,
          // A la derecha, qué es y de qué campus; el correo o el teléfono, al pasar el ratón.
          sublabel: [l.status === 'convertido' ? 'Cliente' : 'Prospecto', campusDe(l.project_id)].filter(Boolean).join(' · '),
          title: l.email || l.telefono || `#${l.id}`,
          to: destinoDePersona(l),
          // El estado, como píldora junto al nombre: es el dato que ya trae la búsqueda.
          estado: l.status || null,
          icon: User,
        })),
      });
    }
    // Lo que se hace con la primera persona encontrada, sin abrir antes su ficha (#1441):
    // cobrarle, escribirle o apuntarle una nota. Cada una, con el permiso que pide en la ficha.
    const primera = leadResults[0];
    const conPersona = primera ? [
      linksEncendidos && can('links_pago.crear') && { id: 'persona-cobrar', label: `Enviar link de pago a ${primera.nombre}`, icon: LinkSimple,
        run: () => navigate(`/prospectos/${primera.id}?accion=cobrar`) },
      primera.telefono && { id: 'persona-whatsapp', label: `Escribir por WhatsApp a ${primera.nombre}`, icon: ChatCircle,
        run: () => { abrirChatCrm({ leadId: primera.id, telefono: primera.telefono }).then((d) => navigate(d || `/prospectos/${primera.id}`)); } },
      { id: 'persona-nota', label: `Añadir nota a ${primera.nombre}`, icon: NoteBlank,
        run: () => navigate(`/prospectos/${primera.id}?accion=nota`) },
    ].filter(Boolean) : [];
    if (conPersona.length > 0 || actionMatches.length > 0) {
      out.push({
        label: 'Acciones',
        items: [...conPersona, ...actionMatches].map((a) => ({ type: 'action', ...a })),
      });
    }
    if (sectionMatches.length > 0) {
      out.push({
        label: 'Pantallas',
        items: sectionMatches.map((s) => ({ type: 'section', ...s })),
      });
    }
    if (productResults.length > 0) {
      out.push({
        label: 'Productos',
        items: productResults.map((p) => ({
          type: 'product',
          label: p.nombre,
          sublabel: p.codigo ? `${p.codigo} · ${p.precio ? `${p.precio}€` : ''}` : (p.precio ? `${p.precio}€` : ''),
          to: destinoDeProducto(p),
          projectId: p.project_id,
          icon: Package,
        })),
      });
    }
    const euros = (n) => (n != null && n !== '' ? importe(n) : '');
    const grupo = (label, filas, item) => { if (filas.length) out.push({ label, items: filas.map(item) }); };
    grupo('Ventas', otros.ventas, (v) => ({
      type: 'venta', label: `Venta ${v.id}`, icon: Receipt, to: destinoDeVenta(v), projectId: v.project_id,
      sublabel: [v.lead_nombre, v.producto_contratado, euros(v.importe_total)].filter(Boolean).join(' · '),
    }));
    grupo('Facturas', otros.facturas, (f) => ({
      type: 'factura', label: `${f.tipo === 'proforma' ? 'Proforma' : 'Factura'} ${f.codigo || f.numero}`, icon: Receipt, to: destinoDeFactura(f), projectId: f.project_id,
      sublabel: [f.cliente_nombre, euros(f.total)].filter(Boolean).join(' · '),
    }));
    grupo('Tareas', otros.tareas, (t) => ({
      type: 'tarea', label: t.title, icon: Kanban, to: destinoDeTarea(t), sublabel: legible(t.status, STATUS_LABEL),
    }));
    grupo('Consultas', otros.consultas, (c) => ({
      type: 'consulta', label: c.alumno_nombre || `Consulta ${c.id}`, icon: ChatCircleText, to: destinoDeConsulta(c),
      sublabel: [c.curso_nombre, legible(c.estado)].filter(Boolean).join(' · '),
    }));
    grupo('Usuarios', otros.usuarios, (u) => ({
      type: 'usuario', label: u.nombre, icon: UserGear, to: destinoDeUsuario(u),
      sublabel: [u.email, legible(u.role, ROLE_LABELS_CORTOS), u.active === false ? 'Inactivo' : ''].filter(Boolean).join(' · '),
    }));
    grupo('Tutores', otros.tutores, (t) => ({
      type: 'tutor', label: t.nombre, icon: ChalkboardTeacher, to: destinoDeTutor(t),
      sublabel: [t.email, t.marcas, t.active === false ? 'Retirado' : ''].filter(Boolean).join(' · '),
    }));
    grupo('Facturas de colaboradores', otros.facturasColaborador, (f) => ({
      type: 'factura_colaborador', label: `${f.colaborador_nombre} · ${f.numero_factura ? `factura ${f.numero_factura}` : nombreDelMes(f.periodo)}`,
      icon: Invoice, to: destinoDeFacturaColaborador(f),
      sublabel: [f.numero_factura ? nombreDelMes(f.periodo) : '', f.empresa, euros(f.importe), legible(f.estado)].filter(Boolean).join(' · '),
    }));
    grupo('Diplomas', otros.diplomas, (d) => ({
      type: 'diploma', label: d.alumno || d.nexpediente, icon: Certificate, to: destinoDeDiploma(d),
      sublabel: [d.nexpediente, d.titulacion, d.revocada ? 'Revocado' : d.anulada ? rotuloAnulado(d) : ''].filter(Boolean).join(' · '),
    }));
    grupo('Cursos de Moodle', otros.cursosMoodle, (c) => ({
      type: 'curso_moodle', label: c.nombre, icon: GraduationCap, to: destinoDeCursoMoodle(c, c.campus),
      sublabel: [c.nombre_corto, c.categoria, legible(c.estado)].filter(Boolean).join(' · '),
    }));
    return out;
  }, [query, recents, quickActions, projectActions, pages, busca, can, linksEncendidos, navigate, activeProject?.modules, activeProject?.type, activeProject?.sidebar_labels, leadResults, productResults, otros, projects]);

  const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  useEffect(() => { setSelectedIdx(0); }, [query]);

  // Mantener el item seleccionado dentro del viewport del scroll
  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${selectedIdx}"]`);
    if (el) el.scrollIntoView({ block: 'nearest' });
  }, [selectedIdx]);

  function executeItem(item) {
    if (item.type === 'action' && typeof item.run === 'function') {
      item.run();
      setOpen(false);
      setQuery('');
      return;
    }
    if (item.to) {
      // Un reciente movido se guarda con sus nombres de serie y `movido`: así, en
      // otro campus, sale con los nombres de ese campus.
      pushRecent(item.movido
        ? { label: nombreMovido(item.movido.entrada, item.movido.pestana), sublabel: item.movido.seccion, to: item.to, tipo: item.tipo || item.type, projectId: item.projectId, movido: item.movido }
        : { label: item.label, sublabel: item.sublabel, to: item.to, tipo: item.tipo || item.type, projectId: item.projectId });
      const pid = campusAlAbrir(item, { unCampus: activeProject?.id > 0, todos: isAllProjects });
      if (pid) switchProject(pid);
      navigate(item.to);
      setOpen(false);
      setQuery('');
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((prev) => Math.min(prev + 1, flatItems.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Tab' && !e.shiftKey) {
      // Tab salta a las acciones (las de la persona encontrada, si las hay).
      const i = flatItems.findIndex((it) => it.type === 'action');
      if (i >= 0) { e.preventDefault(); setSelectedIdx(i); }
    } else if (e.key === 'Enter' && flatItems[selectedIdx]) {
      e.preventDefault();
      executeItem(flatItems[selectedIdx]);
    }
  }

  if (!open) return null;

  let runningIdx = 0;
  return (
    <div role="dialog" aria-label="Búsqueda rápida" className="fixed inset-0 !m-0 z-[60] flex items-start justify-center pt-[110px] max-sm:pt-[12vh]">
      {/* El velo, del color del texto al 32 %: oscurece sin tapar del todo lo de detrás. En oscuro, negro: el color del texto aclaraba. */}
      <div className="absolute inset-0 bg-foreground/[.32] dark:bg-black/60" onClick={() => setOpen(false)} />
      <div className="relative mx-4 w-full max-w-[640px] overflow-hidden rounded-2xl border border-border bg-card shadow-dialog">
        {/* La búsqueda: 52 px, letra de 15 y la lupa a 18. */}
        <div className="flex h-[52px] items-center gap-2.5 border-b border-border px-3 sm:px-[18px]">
          <MagnifyingGlass size={20} className="flex-shrink-0 text-tenue" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Buscar personas, ventas, facturas, páginas…"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-results"
            aria-activedescendant={flatItems[selectedIdx] ? `command-palette-opcion-${selectedIdx}` : undefined}
            className="h-full min-w-0 w-full bg-transparent text-base outline-none placeholder:text-tenue"
          />
          {searching && flatItems.length > 0 && <span className="hidden sm:inline text-xs text-tenue animate-pulse flex-shrink-0">Buscando…</span>}
          <kbd className="hidden sm:inline-flex flex-shrink-0 items-center rounded border border-border bg-card px-1 font-sans text-[11px] font-normal text-tenue">
            Esc
          </kbd>
        </div>

        {/* Resultados de lado a lado, sin margen alrededor: como las filas de una lista. */}
        <div ref={listRef} id="command-palette-results" role="listbox" className="max-h-[400px] overflow-y-auto pb-1 sidebar-scroll">
          {flatItems.length === 0 ? (
            <div className="py-10 text-center">
              <Lightning size={28} weight="regular" className="text-tenue/50 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground" role="status">
                {!query ? 'Empieza a escribir para buscar.'
                  : searching ? 'Buscando…'
                    : `No hay resultados para “${query}”`}
              </p>
              {query && !searching && (
                <p className="text-xs text-tenue mt-1">
                  Prueba con un nombre, correo, teléfono, número de venta o factura, o el nombre de una pantalla.
                </p>
              )}
            </div>
          ) : (
            groups.map((group) => (
              <div key={group.label}>
                <p className="px-[18px] pb-1 pt-2.5 text-xs font-medium text-tenue">
                  {group.label}
                </p>
                {group.items.map((item) => {
                  const idx = runningIdx++;
                  const Icon = item.icon || ArrowRight;
                  const active = selectedIdx === idx;
                  return (
                    <button
                      key={`${group.label}-${idx}`}
                      id={`command-palette-opcion-${idx}`}
                      data-idx={idx}
                      role="option"
                      aria-selected={active}
                      onClick={() => executeItem(item)}
                      onMouseEnter={() => setSelectedIdx(idx)}
                      title={item.title}
                      className={`flex h-[38px] w-full items-center gap-2.5 px-[18px] text-sm text-foreground transition-colors ${
                        active ? 'bg-info-soft/50' : 'hover:bg-muted/60'
                      }`}
                    >
                      {/* Una persona lleva sus iniciales en gris; lo demás, su icono. */}
                      {item.type === 'lead'
                        ? <Iniciales nombre={item.label} tamano="xs" neutro className="h-[22px] w-[22px] text-xs" />
                        : <Icon size={16} weight="regular" className="flex-shrink-0 text-tenue" />}
                      {/* Rediseño #1441: una línea por resultado; el estado junto al nombre y el detalle, a la derecha. */}
                      <span className="min-w-0 truncate text-left">{item.label}</span>
                      {item.estado && (
                        <span className={`ml-1 inline-flex flex-shrink-0 items-center rounded-full px-2 py-px text-xs font-medium ${STATUS_STYLES[item.estado] || 'bg-muted text-muted-foreground'}`}>
                          {STATUS_LABELS[item.estado] || item.estado}
                        </span>
                      )}
                      <span className="flex-1" />
                      {item.sublabel && (
                        <span className="max-w-[45%] truncate text-xs text-tenue">{item.sublabel}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {/* «Esc» ya va arriba, junto a la búsqueda; aquí, moverse, abrir y los atajos. */}
        <div className="hidden sm:flex items-center gap-4 border-t border-border px-[18px] py-[9px] text-xs text-tenue">
          <span className="flex items-center gap-1"><kbd className="rounded border border-border px-1 font-sans text-[11px] font-normal">↑↓</kbd> moverse</span>
          <span className="flex items-center gap-1"><kbd className="rounded border border-border px-1 font-sans text-[11px] font-normal">Enter</kbd> abrir</span>
          {flatItems.some((it) => it.type === 'action')
            ? <span className="flex items-center gap-1"><kbd className="rounded border border-border px-1 font-sans text-[11px] font-normal">Tab</kbd> ver acciones</span>
            : <span className="flex items-center gap-1"><kbd className="rounded border border-border px-1 font-sans text-[11px] font-normal">?</kbd> atajos</span>}
          {/* Con un solo campus no hace falta decir en cuál se busca. */}
          {activeProject?.nombre && (projects || []).length > 1 && (
            <span className="ml-auto truncate min-w-0">En <strong>{activeProject.nombre}</strong></span>
          )}
        </div>
      </div>
    </div>
  );
}
