import { useState, useEffect, useRef, useMemo } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  CalendarCheck,
  Stamp,
  ArrowCounterClockwise,
  SquaresFour,
  Users,
  Package,
  Megaphone,
  ChartLineUp,
  ChartBar,
  Gear,
  SignOut,
  CaretDown,
  CaretRight,
  Moon,
  Sun,
  Calculator,
  Receipt,
  UserCheck,
  Coins,
  MagnifyingGlass,
  Robot,
  Sparkle,
  Envelope,
  Globe,
  PlugsConnected,
  CloudArrowDown,
  WarningCircle,
  ShoppingBag,
  BookOpen,
  Headset,
  WarningDiamond,
  ActivityIcon as Activity,
  ClipboardText,
  FilePdf,
  UserCircle,
  Wrench,
  Clock,
  EyeSlash,
  CaretLeft,
  CreditCard,
  ChatCircleText,
  ChatsCircle,
  ArrowSquareOut,
  WebhooksLogo,
  Tree,
  ListBullets,
  GraduationCap,
  Student,
  CurrencyEur,
  TrendUp,
  TrendDown,
  Wallet,
  Prohibit,
  HandCoins,
  GitMerge,
  CopySimple,
  WhatsappLogo,
  ChatText,
  UsersThree, QrCode, Warning, Key, ListChecks, Kanban, ClockCounterClockwise, SlidersHorizontal, Code, Certificate, ArrowsLeftRight,
  // Los de los encabezados de seccion (#105). Ninguno repite el de una
  // entrada de su propia seccion: si el encabezado lleva el mismo dibujo
  // que una de sus filas, deja de ordenar y pasa a confundir.
  Flask, House, Funnel, Books, ChalkboardTeacher, Bank, Shuffle, ChartPieSlice, EnvelopeSimple, LinkSimple,
  Bell, Sliders, MoneyWavy, SidebarSimple, Question, GearSix,
  // El rayo de los atajos, en el «Más» del móvil (CRM#1441, QA ronda 5).
  Lightning,
  // Las entradas y los bloques del menú corto (#1441).
  DotsThreeCircle, Info,
  // Subir al campus (tutoras redactoras, 11/12).
  UploadSimple,
  // La app de escritorio de WhatsApp (CRM#1572).
  Desktop,
} from '@phosphor-icons/react';
import { IconoHoy, IconoWhatsApp, IconoTareas, IconoProspectos, IconoVentas, IconoCobros, IconoAlumnos, IconoCatalogo, IconoDinero, IconoNota, IconoCampana, IconoVista, IconoInformes, IconoConexion, IconoAvisos, IconoAyuda, IconoClientes, IconoEquipo, IconoTutores, IconoCursos, IconoAnuncios } from '@/shared/components/ui/iconosDelMenu';
import { linksPagoEncendidos } from '@/shared/lib/linksPago';
import { funcionEncendida } from '@/shared/lib/funcionesDelServidor';
import { useAuth } from '@/contexts/AuthContext';
import usePermission from '@/shared/hooks/usePermission';
import { rolesDe, soloEsColaborador, soloEsTutor, soloEsTutorRedactor, ROLES_DE_GESTORA } from '@/shared/lib/roles';
import { useProjectContext } from '@/contexts/ProjectContext';
import { useIdsDelAmbito } from '@/shared/hooks/useAmbito';
import { useTheme } from '@/contexts/ThemeContext';
import { cn } from '@/shared/lib/utils';
import { lazy, Suspense } from 'react';
import client from '@/shared/api/client';
import Portal from '@/shared/components/ui/portal';
import { ProjectAvatar, EmpresaAvatar } from '@/shared/components/ui/ProjectAvatar';
import { isFloatingDockHidden, setFloatingDockHidden } from './FloatingDock';
import { toast } from '@/shared/hooks/useToast';
import { isBetaAllowed } from '@/shared/config/betaConfig';
import { VERSION_APP, ETIQUETA_VERSION } from '@/shared/config/version';
import { moduloApagado } from '@/shared/lib/modulos';
// #1278, segunda mitad: el menú ya se puede reconstruir con el valor real del
// servidor (`construirNavSections`, más abajo). CERTIFEX_PANEL (el de
// compilar) se queda como valor de serie para las funciones de aquí que no
// viven dentro de un componente (permisos de ruta, «Mi vista», etiquetas):
// esas no cambian hoy, no son pantalla.
import { CERTIFEX_PANEL_AL_COMPILAR as CERTIFEX_PANEL, useCertifexPanel } from '@/shared/lib/certifexPanel';
import { SOLO_EN_PRUEBAS } from '@/shared/lib/soloEnPruebas';
import { PANTALLAS_IA } from '@/shared/lib/pantallasIA';
// Lo del #44 (proyectos IA) solo en pruebas: apagado, un proyecto IA ve el menú de siempre.
import { tipoDelMenu } from '@/shared/lib/proyectosIA';
import { abrirPedirAcceso } from '@/modules/soporte/lib/accesos';
import { MARCA } from '@/shared/config/marca';
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import { soloSupervisaTutores } from '@/shared/lib/soloSupervisaTutores';

import { reagruparMenu } from './bloquesDelMenu';
import { BotonFijar, FilaDelMenu, nombreDeLaEntrada, nombreFijada, resolverFijadas, useMenuFijado } from './MenuFijado';
import SelectorProyecto from './SelectorProyecto';
import BotonRecorrido from './BotonRecorrido';
import BotonAtajos, { useAtajos, iconoDelAtajo } from './BotonAtajos';
import useEsPC from '@/shared/hooks/useEsPC';
import { publicarCuenta, useCuentaDelMenu } from '@/shared/lib/cuentasDelMenu';

const ProjectSettingsDialog = lazy(() => import('@/modules/settings/components/ProjectSettingsDialog'));
const NotificationsBell = lazy(() => import('./NotificationsBell'));
const BotonTelefono = lazy(() => import('@/modules/zadarma/components/BotonTelefono'));
const IS_REDESIGN_NAV_ENABLED = import.meta.env.DEV
  || (import.meta.env.BASE_URL || '').startsWith('/testeo/')
  || (import.meta.env.BASE_URL || '').startsWith('/testeo2/');

// Secciones del sidebar — cada una con label + items.
// Cada item: roles (omitir=todos) + module (clave en project.modules; omitir=siempre)
// Quién tiene tablero de tareas: el mismo `ROLES_TAREAS` que el backend.
// El tutor redactor (CRM#708) tiene su tablero como un colaborador.
const ROLES_TAREAS = ['superadmin', 'admin', 'colaborador', 'tutor_redactor'];

// Ninguna entrada puede llevar a «Página no encontrada» (#226). Diego, 10/10:
// lo que no existe se marca «Próximamente» (sin enlace, `comingSoon: true`); lo
// que existe, que funcione y esté en el menú. Lo vigila
// `test/menuSinRutasRotas.test.jsx`: cada `to` tiene su <Route> en App.jsx, o
// lleva `comingSoon`. Las de `href` salen a otra compilación y no cuentan.
// Conexión › Webhooks (#690): la entrada se ve con el permiso de alguna de las
// TRES entradas que sustituye (Captación › Webhooks, Captación › Make y
// Conexión › Webhook de transferencias), ni uno más: así la ve exactamente
// quien veía alguna de ellas, también con permisos quitados o dados a mano. Lo
// demás que reúne el resumen (Stripe, formularios…) tiene su pantalla propia, y
// dentro cada tarjeta pide su permiso. Lo vigilan test/webhooksJuntos690.test.jsx
// y el traslado de `trasladosDeMenu.js`.
export const PERMISOS_WEBHOOKS = ['webhooks.view', 'make.view', 'webhooks_salientes.view'];

// El apartado «Testeo» (solo existe en /testeo y en local) son herramientas de
// diseño —la maqueta del rediseño, la referencia y el muestrario de
// primitivas—, no pantallas de trabajo: las ve quien construye o decide el CRM.
// A una gestora le salían en el menú (QA de /testeo del 18/11). Soporte y
// superadmin las ven además por su regla de «ve todo».
export const ROLES_DE_DISENO = ['superadmin', 'admin', 'soporte'];

/*
  LAS SECCIONES DE ANTES, tal cual: cada entrada con sus permisos, roles y
  módulos. El menú que se pinta (`NAV_SECTIONS`, abajo) sale de repartirlas por
  bloques de uso (#534, parte 3, `bloquesDelMenu.js`): ahí se dice adónde va cada
  una, y aquí sigue todo lo que decide quién la ve.
*/
export function construirSecciones(certifexPanel = CERTIFEX_PANEL) {
  return [
  {
    label: 'Testeo',
    icon: Flask,
    items: [
      { label: 'TESTEO2', to: '/testeo2', detail: 'Maqueta del rediseño', href: '/testeo2/prospectos', icon: ChartBar, previewOnly: true, featured: true, roles: ROLES_DE_DISENO },
      { label: 'SUITE DASH', to: '/suite-dash', detail: 'La referencia', href: '/testeo2/suite-dash', icon: Sparkle, previewOnly: true, featured: true, roles: ROLES_DE_DISENO },
      // El muestrario de primitivas. Sin esta entrada existe pero no lo
      // encuentra nadie: hay que escribir /dev/components a mano, que es
      // exactamente lo que hacía que «no existiera».
      { label: 'Las 22 primitivas', to: '/dev/components', detail: 'Las piezas, juntas', icon: Sparkle, previewOnly: true, roles: ROLES_DE_DISENO },
    ],
  },
  {
    label: 'Principal',
    icon: House,
    items: [
      // `pestana`: el nombre corto que lleva en la barra de pestañas de su entrada (#1441).
      { label: 'Dashboard', pestana: 'Hoy', to: '/', detail: 'Cómo va hoy', icon: SquaresFour },
      // Prospectos cuelga de si mismo, como WhatsApp: la lista, la cola del dia
      // y el proceso son el mismo sitio. La cola dice a quien le toca hoy y el
      // proceso es lo que la cola aplica; de «Sistema» o «Configuracion» no lo
      // encontraba nadie.
      //
      // `defaultOpen` porque esta es la pantalla del dia: si el grupo arrancara
      // cerrado, la gestora pagaria un clic de mas cada manana para llegar a lo
      // que mas usa.
      //
      // Leerlo lo puede hacer cualquiera —la gestora necesita ver en que paso
      // va cada prospecto—; editarlo, solo administradores, y eso lo decide la
      // propia pantalla y el servidor.
      {
        label: 'Prospectos',
        salvoTipo: ['ia'],
        icon: Users,
        module: 'leads',
        defaultOpen: true,
        // Las vistas de la lista que no son entradas del menú, también como pestañas.
        pestanasExtra: [
          { label: 'Pipeline', to: '/prospectos/pipeline' },
          { label: 'Audiencias', to: '/prospectos/audiencias' },
        ],
        children: [
          // `end` porque si no, estando en la cola o en el proceso este
          // tambien se marcaria activo: el resaltado diria que estas en dos
          // sitios a la vez.
          { label: 'Lista de prospectos', pestana: 'Lista', to: '/prospectos', detail: 'Lista, pipeline y más', icon: Users, end: true, permiso: 'leads.view' },
          { label: 'La cola del día', to: '/prospectos/cola', detail: 'A quién le toca hoy', icon: CalendarCheck, permiso: 'proceso.view' },
          // El quinto paso no cabe en la cola del dia: es toda la base que no
          // compro, y se repasa cuando se puede, no cada mañana.
          { label: 'Seguimiento de fin de mes', to: '/prospectos/seguimiento', detail: 'La base que no compró', icon: ArrowCounterClockwise, permiso: 'proceso.view' },
          { label: 'Proceso comercial', to: '/prospectos/proceso', detail: 'Los cinco pasos', icon: ListChecks, permiso: 'proceso.view' },
          // Sin aprobar para producción (07/10): solo en /testeo.
          { label: 'Convocatorias', to: '/prospectos/convocatorias', detail: 'Las becas y su embudo', icon: GraduationCap, permiso: 'convocatorias.view' },
        ],
      },
      // WhatsApp cuelga de su propia entrada, con lo suyo escalonado debajo: son
      // tres pantallas del mismo sitio, no tres apartados sueltos del menu.
      {
        label: 'WhatsApp',
        salvoTipo: ['ia'],
        icon: WhatsappLogo,
        module: 'whatsapp',
        apagable: 'whatsapp',
        // Rediseño #1441: una sola entrada, al chat, y sin barra de pestañas. Plantillas
        // y el banco van en la cabecera del chat y la conexión en su rueda; lo de
        // dentro sigue aquí para los permisos, la ruta y el buscador (Ctrl K).
        sinPestanas: true,
        children: [
          // Un solo sitio: el Chat. «Mi WhatsApp» y el panel del equipo eran del
          // metodo viejo —cada gestora en un navegador remoto— y tener los dos a la
          // vez es lo que confunde: dos pantallas que parecen lo mismo y no lo son.
          // Abierto a todo el equipo por decision del owner. El aviso previo —lo
          // que puede pasarle a su numero— ya esta, con su casilla y su registro
          // de quien lo acepto (tarea #45).
          // `irA`: la entrada lleva a `/whatsapp`, que es el mismo chat.
          { label: 'Chat', to: '/whatsapp/chat', irA: '/whatsapp', detail: 'Conversaciones', icon: ChatText, permiso: 'whatsapp.usar' },
          { label: 'Plantillas', to: '/whatsapp/plantillas', detail: 'Mensajes preparados', icon: ChatText, permiso: 'whatsapp.plantillas' },
          // El banco de mensajes (#101). Va aqui y no dentro del chat porque no
          // es el chat: uno sirve para conversar y este para buscar, auditar y
          // llevarse una copia. El servidor recorta lo que ve cada cual — un
          // admin lo ve entero, una gestora solo su numero.
          // El servidor pide usarlo, supervisarlo o verlo (#631; `whatsapp.banco`, el project
          // manager, Diego 04/11: «el project manager ve todo», con las líneas de sus campus).
          { label: 'Banco de mensajes', to: '/whatsapp/banco', detail: 'Buscar y auditar', icon: ChatText, permiso: ['whatsapp.usar', 'whatsapp.supervisar', 'whatsapp.banco'] },
          // Si cada gestora responde y lo que apunta (Diego, 30/10). Para quien ve Reportes.
          { label: 'Actividad', to: '/whatsapp/actividad', detail: 'Quién responde', icon: ChartBar, permiso: 'reports.view' },
          // «WhatsApp del equipo» no esta: entraba en la sesion de cada gestora
          // a traves del navegador remoto, y ese metodo se retiro. Su pantalla y
          // su codigo de servidor se borraron el 21/08/2026 — no quedaba ni una
          // ruta que llegara a ellos. Vuelve cuando se rehaga sobre el chat
          // nuevo, que ya guarda las conversaciones: sera leerlas, no meterse en
          // la sesion de nadie.
          // Sin recorte por rol: cada gestora enlaza SU numero, y el servidor solo
          // la deja tocar el suyo. Estaba solo para administradores, asi que la
          // pantalla existia pero ninguna gestora podia llegar a ella.
          { label: 'Conexión', to: '/whatsapp/conexion', detail: 'Enlazar tu número', icon: QrCode, permiso: 'whatsapp.usar' },
          // La app de Windows para conectar el WhatsApp (CRM#1572): bajarla y ver cómo va.
          { label: 'App de escritorio', to: '/whatsapp/app-escritorio', detail: 'Conecta tu WhatsApp', icon: Desktop, permiso: 'whatsapp.usar' },
          // La guia, en el menu y no escondida: si hay que preguntar donde esta,
          // ya se ha perdido a quien tenia que leerla.
          { label: 'Cómo se usa', to: '/whatsapp/ayuda', detail: 'La guía, paso a paso', icon: BookOpen },
        ],
      },
      // Ventas vive en Principal (flujo diario) y también en Finanzas. Clientes
      // y Revisión duplicados pasan a la sección Clientes al final.
      { label: 'Ventas', to: '/finanzas/ventas', detail: 'Registrar y consultar', icon: Receipt, module: 'conversions', permiso: 'ventas.view' },
      // Links de pago de Stripe (#680; Diego, 19/11: «tampoco hay una opción en el
      // menú»). Quien los crea o los ve todos, y solo con los links encendidos en
      // el servidor (`funcion`, de /auth/me). Va a Comercial, detrás de Ventas.
      { label: 'Links de pago', to: '/links-pago', detail: 'Crear y enviar links de Stripe', icon: LinkSimple, permiso: ['links_pago.crear', 'links_pago.ver_todos'], funcion: 'links_pago' },
    ],
  },
  // El tablero del equipo (#210 y mejoras del 07/10). Es lo único que ve quien
  // es solo colaborador. «Configurar tablero» se enseña por permiso (`permiso`),
  // no por rol: lo que se cambie en Configuración › Roles manda también aquí.
  // «Por revisar» pasó a «Historial de tareas» (CRM#707): quien hace la tarea la
  // cierra él mismo y nadie tiene una bandeja de «por aprobar» (tampoco Carlos).
  // Aprobada para producción en la 2.2.0 (Diego, 16/10).
  {
    label: 'Equipo de Desarrollo',
    // Para quien es solo tutora redactora, «Mis tareas»: funciona igual (Diego, 24/11/2026).
    labelRedactora: 'Mis tareas',
    icon: Code,
    items: [
      // El tutor, su tablero de tutores (Diego, 04/11): con «Ver su tablero».
      { label: 'Mi tablero', to: '/tareas', detail: 'Lo que llevas, supervisas y creaste', icon: Kanban, roles: [...ROLES_TAREAS, 'tutor'], permiso: 'tasks.view_own', oPermiso: 'tasks.view_own' },
      { label: 'Historial de tareas', to: '/tareas/historial', detail: 'Lo hecho: quién y cuándo', icon: ClockCounterClockwise, roles: [...ROLES_TAREAS, 'tutor'], permiso: 'tasks.view_own', oPermiso: 'tasks.view_own', recorrido: 'historial' },
      { label: 'Configurar tablero', to: '/tareas/configurar', detail: 'Columnas, áreas y proyectos', icon: SlidersHorizontal, roles: ROLES_TAREAS, permiso: 'tasks.manage', oPermiso: 'tasks.manage', recorrido: 'configurar' },
      // «Mi factura» (#202): el colaborador con usuario sube aquí su factura del mes.
      // Y la vendedora de la lista (CRM#710): con su ficha se le da «Subir su factura» a ella
      // (`oPermiso`), sin perder lo que ve como gestora. `conFicha`: solo quien tiene ficha viva;
      // un super admin (que lo puede todo) no la ve si no factura.
      { label: 'Mi factura', to: '/mi-factura', detail: 'Sube tu factura del mes', icon: Receipt, roles: ['colaborador', 'tutor_redactor'], permiso: 'facturas_colaborador.subir', oPermiso: 'facturas_colaborador.subir', conFicha: true },
      // Monitask (#236): qué hace cada colaborador y el cotejo con sus facturas. Sale
      // cuando el SERVIDOR lo tiene encendido (MONITASK_ACTIVO → `/auth/me` →
      // `funciones.monitask`), también en /crm. Antes iba detrás de SOLO_EN_PRUEBAS
      // y en producción no salía nunca, aunque se encendiera.
      { label: 'Actividad', to: '/equipo/actividad', detail: 'Horas de Monitask y cotejo', icon: ChartBar, roles: ['superadmin', 'admin'], permiso: 'monitask.view', funcion: 'monitask' },
      // Horas (#1712): el control de horas propio, una sola entrada. Con HORAS_ACTIVO en el
      // servidor y alguno de sus permisos; las gestoras no lo traen.
      { label: 'Horas', to: '/horas', detail: 'El control de horas propio', icon: Clock, roles: ['superadmin', 'admin', 'colaborador', 'tutor_redactor'], permiso: ['horas.fichar', 'horas.view', 'horas.configurar'], oPermiso: ['horas.fichar', 'horas.view', 'horas.configurar'], colaboradorConPermiso: 'horas.fichar', funcion: 'horas' },
    ],
  },
  {
    label: 'Captación',
    salvoTipo: ['ia'],
    icon: Funnel,
    items: [
      { label: 'Email', seguirPorRol: true, to: '/secuencias-email', detail: 'Correos automáticos', icon: Envelope, roles: ['superadmin', 'admin'], module: 'email_sequences', permiso: 'email_sequences.view' },
      { label: 'Formularios', seguirPorRol: true, to: '/captacion', detail: 'Formularios de la web', icon: Globe, roles: ['superadmin', 'admin'], module: 'forms', permiso: 'forms.view' },
      // Make y Webhooks estaban aquí: desde la #690, en Conexión › Webhooks. Lo
      // que Webhooks pedía además (`forms.view`, #842) va con su parte y su pestaña.
      { label: 'Widget web', seguirPorRol: true, to: '/captacion/whatsapp', detail: 'El botón de la web', icon: WhatsappLogo, roles: ['superadmin', 'admin', 'soporte'], permiso: 'widget.view' },
      // Campañas y Tráfico orgánico («Próximamente», #216) salen del menú hasta
      // que tengan pantalla (#534, parte 3; `menu-sin-proximamente-534`).
    ],
  },
  {
    label: 'Publicidad',
    salvoTipo: ['ia'],
    icon: Megaphone,
    items: [
      // Meta Ads: administración por su rol; y en solo lectura a quien se le da
      // `meta_ads.view` (26/10/2026: el equipo de desarrollo), también si es solo colaborador.
      { label: 'Meta Ads', to: '/meta-ads', detail: 'Gasto y resultados', icon: ChartBar, roles: ['superadmin', 'admin'], permiso: 'meta_ads.view', oPermiso: 'meta_ads.view', colaboradorConPermiso: 'meta_ads.view' },
      // Google Analytics (CRM#55): visitas → prospectos → ventas, por canal y por página.
      { label: 'Google Analytics', to: '/google-analytics', detail: 'Lo que pasa antes del lead', icon: ChartLineUp, roles: ['superadmin', 'admin'], permiso: 'google_analytics.view', oPermiso: 'google_analytics.view' },
      // Tráfico orgánico (CRM#36): Search Console, búsquedas, páginas e indexación.
      { label: 'Tráfico orgánico', to: '/trafico-organico', detail: 'Search Console', icon: MagnifyingGlass, roles: ['superadmin', 'admin'], permiso: 'search_console.view', oPermiso: 'search_console.view' },
      // Google Ads (CRM#54): campañas, grupos y anuncios con su gasto y su coste por venta.
      { label: 'Google Ads', to: '/google-ads', detail: 'Gasto y coste por venta', icon: ChartBar, roles: ['superadmin', 'admin'], permiso: 'google_ads.view', oPermiso: 'google_ads.view' },
    ],
  },
  {
    label: 'Catálogo',
    salvoTipo: ['ia'],
    icon: Books,
    items: [
      { label: 'Productos', to: '/productos', detail: 'Cursos a la venta', icon: Package, roles: ['superadmin', 'admin'], module: 'products', permiso: 'products.view' },
      // `oPermiso` (#770): el tutor y el tutor redactor no tienen «Ver productos»,
      // pero sus avisos («Te han asignado un curso») llevan aquí. Con «Sus cursos»
      // la pantalla se les abre (`rutaPermitida`); el menú no cambia, porque la
      // entrada sigue pidiendo `products.view` para salir.
      { label: 'Cursos pendientes', to: '/productos/pendientes', detail: 'Por campus, con tutora y fecha', icon: Clock, roles: ['superadmin', 'admin', ...ROLES_DE_GESTORA, 'tutor'], module: 'products', permiso: 'products.view', oPermiso: 'tutores.mis_cursos' },
      { label: 'WooCommerce', to: '/productos/woocommerce', detail: 'Sincronía de tienda', icon: ShoppingBag, roles: ['superadmin', 'admin'], module: 'woocommerce', permiso: 'woocommerce.view' },
      // Cada entrada se llama como la pantalla que abre (#79). «Árbol de
      // categorías» apuntaba a /productos/arbol, que es OTRA pantalla, y el
      // árbol de verdad no tenía entrada en ningún sitio.
      { label: 'Productos por categoría', to: '/productos/arbol', detail: 'Productos agrupados', icon: ListBullets, roles: ['superadmin', 'admin'], module: 'products', permiso: 'products.view' },
      { label: 'Árbol de categorías', to: '/productos/categorias', detail: 'Jerarquía de categorías', icon: Tree, roles: ['superadmin', 'admin'], module: 'products', permiso: 'products.categorias' },
      // CRM#957: qué curso de Moodle es cada producto; sin él, la matrícula automática (#767)
      // no sabe dónde matricular. Admin y soporte de serie (`moodle.cursos_producto`).
      { label: 'Cursos de Moodle', to: '/productos/cursos-moodle', detail: 'El curso de cada producto', icon: GraduationCap, roles: ['superadmin', 'admin'], module: 'products', permiso: 'moodle.cursos_producto' },
      // «Certificados» (/documentos) fuera del menú: estaba vacío, y los títulos
      // ahora los emite Certifex desde Matrículas → Certificaciones (Diego, 30/09).
    ],
  },
  {
    label: 'Tutores',
    salvoTipo: ['ia'],
    icon: ChalkboardTeacher,
    items: [
      { label: 'Tutores', to: '/tutores', detail: 'Quién imparte qué', icon: GraduationCap, roles: ['superadmin', 'admin'], module: 'tutores', permiso: 'tutores.gestionar', oPermiso: 'tutores.gestionar' },
      // «Mis cursos» (sus cursos y su parte) ya no va en el menú (05/11): la tutora trabaja
      // desde «Mi campus». La pantalla sigue en /mis-cursos para los enlaces de los correos.
      // #681: sus cursos en Moodle, con lo que tiene por corregir y contestar.
      // Y administración (Diego, 25/11), con «Mi campus de administración»: todo el campus.
      // Quien solo supervisa tutores (sin cursos propios ni administración) no tiene nada
      // por corregir: su detalle dice dónde está lo suyo (UX 28/11, CRM#1266).
      { label: 'Mi campus', to: '/mis-cursos/campus', detail: 'Por corregir, dudas y alumnos', detailSoloSupervisa: 'Supervisar tutores', icon: ClipboardText, roles: ['superadmin', 'admin', 'tutor', 'tutor_redactor'], statusTag: 'Pruebas', permiso: ['tutores.mis_cursos', 'tutores.campus_administracion', 'tutores.supervisar'] },
      // Subir a los módulos de un curso de Moodle lo que hace la tutora redactora (archivos,
      // vídeos, enlaces, páginas, tareas, H5P y SCORM; plugin local_crm 1.19.0). Diego, 11/12.
      { label: 'Subir al campus', to: '/moodle/subir', detail: 'Archivos, vídeos y tareas a cada módulo', icon: UploadSimple, roles: ['superadmin', 'admin', 'soporte', 'tutor_redactor'], statusTag: 'Pruebas', permiso: 'moodle.subir_contenido', oPermiso: 'moodle.subir_contenido', funcion: 'contenido_moodle' },
      // Productos › Formaciones para la tutora redactora que crea cursos (Diego, 15/12):
      // las demás la tienen en Productos; ella no ve Productos. Solo con el permiso
      // dado a ella (crear o editar formaciones); sin él no sale.
      { label: 'Formaciones', to: '/productos/formaciones', detail: 'Crear cursos y llevarlos a Moodle', icon: BookOpen, roles: ['tutor_redactor'], soloRedactora: true, permiso: ['products.edit', 'products.create'] },
      // Consultas de alumnos (#188): el tutor, su bandeja; administración, todas.
      { label: 'Consultas', to: '/consultas', detail: 'Las dudas de los alumnos', icon: ChatCircleText, roles: ['superadmin', 'admin', 'tutor', 'tutor_redactor'], module: 'tutores', statusTag: 'Pruebas', permiso: ['consultas.view', 'consultas.atender'], oPermiso: 'consultas.view' },
      { label: 'Sin tutor', to: '/tutores/sin-tutor', detail: 'Formaciones sin asignar', icon: Warning, roles: ['superadmin', 'admin'], module: 'tutores', permiso: 'tutores.gestionar', oPermiso: 'tutores.gestionar' },
      { label: 'Comisiones', to: '/tutores/comisiones', detail: 'Lo que se les debe', icon: Coins, roles: ['superadmin', 'admin'], module: 'tutores', permiso: 'tutores.gestionar', oPermiso: 'tutores.gestionar' },
    ],
  },
  {
    // EL APARTADO DE LOS PROYECTOS IA.
    //
    // Angel: «deberias hacer un apartado especifico para los proyectos IA,
    // estos no estan muy cargados, por ende la cantidad de apartados son
    // menores». Un proyecto IA es una suscripcion: quien paga, cuanto entra
    // y por que se va. No hay embudo, ni equipo, ni catalogo.
    //
    // Cuatro entradas y se acabo. El resto del menu se esconde solo, porque
    // sus secciones no aplican a este tipo.
    label: 'Proyecto IA',
    icon: Robot,
    items: [
      // Lleva al panel de Contabilidad, que en IA YA trae lo suyo: MRR,
      // activas, altas, bajas y por que se van, ademas de cobrado, gastos y
      // balance. Antes eran dos pantallas de resumen del mismo proyecto, que
      // es como se llega a que digan cifras distintas.
      { label: 'Resumen', to: '/finanzas', detail: 'Lo que entra y lo que se va', icon: ChartBar, roles: ['superadmin', 'admin'], projectType: 'ia', permiso: 'accounting.view' },
      { label: 'Cobros', seguirPorRol: true, to: '/finanzas/pagos-stripe', detail: 'Lo que ha entrado', icon: CreditCard, roles: ['superadmin', 'admin'], projectType: 'ia', permiso: 'stripe.view' },
      { label: 'Suscriptores', to: '/clientes', detail: 'Quien paga', icon: UserCheck, projectType: 'ia', permiso: 'clients.view' },
      { label: 'Facturación', to: '/finanzas/facturas', detail: 'Facturas y series', icon: Receipt, roles: ['superadmin', 'admin'], projectType: 'ia', permiso: 'facturas.emitir', oPermiso: 'facturas.emitir' },
      { label: 'Conexión', to: '/finanzas/integraciones', detail: 'Stripe y Supabase', icon: PlugsConnected, roles: ['superadmin', 'admin'], projectType: 'ia', permiso: 'integrations.view' },
    ],
  },
  {
    label: 'Finanzas',
    // En IA no: sus doce entradas se resumen en las cinco de «Proyecto IA»,
    // que estan justo encima. Doce apartados para un proyecto que solo
    // cobra suscripciones es lo que hacia que no se encontrara ninguno.
    salvoTipo: ['ia'],
    icon: Bank,
    items: [
      { label: 'Dashboard', pestana: 'Resumen', to: '/finanzas', detail: 'Caja del mes', icon: ChartBar, roles: ['superadmin', 'admin'], statusTag: 'Pruebas', permiso: 'accounting.view' },
      { label: 'Ventas', to: '/finanzas/ventas', detail: 'Registrar y consultar', icon: Receipt, module: 'conversions', statusTag: 'Pruebas', permiso: 'ventas.view' },
      { label: 'Ingresos', seguirPorRol: true, to: '/finanzas/ingresos', detail: 'Entradas de dinero', icon: TrendUp, roles: ['superadmin', 'admin'], module: 'accounting_income', statusTag: 'Pruebas', permiso: 'conversions.view' },
      { label: 'Conversiones', seguirPorRol: true, to: '/finanzas/conversiones', detail: 'Los que compraron', icon: CurrencyEur, roles: ['superadmin', 'admin'], module: 'conversions', statusTag: 'Pruebas', permiso: 'conversions.view' },
      { label: 'Egresos', to: '/finanzas/egresos', detail: 'Gastos y salidas', icon: TrendDown, roles: ['superadmin', 'admin'], module: 'accounting_expenses', statusTag: 'Pruebas', permiso: 'expenses.view' },
      { label: 'Cuentas por cobrar', pestana: 'Cuotas', to: '/finanzas/por-cobrar', detail: 'Pendiente de cobro', icon: Wallet, roles: ['superadmin', 'admin', 'soporte', ...ROLES_DE_GESTORA], permiso: 'accounting.por_cobrar' },
      // CRM#1439: vencen hoy, se suspenden mañana, suspendidos por impago y reactivados.
      { label: 'Impagos y suspensiones', pestana: 'Impagos', to: '/finanzas/impagos', detail: 'Vencidas y acceso al campus', icon: Prohibit, roles: ['superadmin', 'admin', 'soporte', ...ROLES_DE_GESTORA], permiso: 'impagos.view' },
      { label: 'Cuentas por pagar', to: '/finanzas/por-pagar', detail: 'Pendiente de pago', icon: MoneyWavy, roles: ['superadmin', 'admin'], module: 'accounting_payable', statusTag: 'Pruebas', permiso: 'accounts_payable.view' },
      { label: 'Comisiones', salvoTipo: ['ia'], to: '/finanzas/comisiones', detail: 'Del equipo comercial', icon: HandCoins, roles: ['superadmin', 'admin'], module: 'commissions', statusTag: 'Pruebas', permiso: 'commissions.view' },
      { label: 'Nóminas', salvoTipo: ['ia'], to: '/finanzas/nominas', detail: 'Pagos al equipo', icon: Calculator, roles: ['superadmin', 'admin'], module: 'payroll', statusTag: 'Pruebas', permiso: 'payroll.view' },
      { label: 'Pendientes de facturar', seguirPorRol: true, to: '/finanzas/pendiente-facturar', detail: 'Ventas sin factura', icon: WarningCircle, roles: ['superadmin', 'admin'], statusTag: 'Pruebas', permiso: 'facturas.view' },
      { label: 'Pagos Stripe', seguirPorRol: true, to: '/finanzas/pagos-stripe', detail: 'Cobros por Stripe', icon: CreditCard, roles: ['superadmin', 'admin'], statusTag: 'Pruebas', permiso: 'stripe.view' },
      // Registro automático de cobros (#766): solo en /testeo y en local hasta que
      // Diego lo apruebe. Además, cada parte va con su interruptor del servidor.
      ...(SOLO_EN_PRUEBAS
        ? [{ label: 'PayPal y banco', to: '/finanzas/cobros-externos', detail: 'Cobros de PayPal y extractos', icon: Wallet, roles: ['superadmin', 'admin'], statusTag: 'Pruebas', permiso: 'cobros_externos.view' }]
        : []),
      // Disputas de Stripe (#396): solo admin y super admin, cada uno las de sus campus.
      { label: 'Disputas de Stripe', pestana: 'Disputas', to: '/finanzas/disputas', detail: 'Abiertas, por empresa y campus', icon: Warning, roles: ['superadmin', 'admin'], statusTag: 'Pruebas', permiso: 'stripe.edit' },
      // Conciliación (#905): facturas sin cobro y cobros sin factura, y enlazarlos.
      // Es de administración: admin y super admin, cada uno en sus campus. Sus
      // pestañas, cada una con su permiso en `SIN_ENTRADA`; la entrada, con el de
      // cualquiera de ellas (basta uno): los cargos de Stripe (#906) piden `stripe.edit`.
      { label: 'Conciliación', seguirPorRol: true, to: '/finanzas/conciliacion', detail: 'Facturas, cobros y cargos sin enlazar', icon: ArrowsLeftRight, roles: ['superadmin', 'admin'], statusTag: 'Pruebas', permiso: ['facturas.gestionar', 'stripe.edit'] },
      { label: 'Facturación', to: '/finanzas/facturas', detail: 'Facturas y series', icon: Receipt, roles: ['superadmin', 'admin', 'soporte', ...ROLES_DE_GESTORA], permiso: 'facturas.emitir', oPermiso: 'facturas.emitir' },
      // Facturas de colaboradores (#202): en evaluación, solo en /testeo y en local.
      { label: 'Facturas de colaboradores', to: '/finanzas/facturas-colaboradores', detail: 'Las que suben cada mes', icon: Receipt, roles: ['superadmin', 'admin'], permiso: 'facturas_colaborador.ver_todas' },
      { label: 'Integraciones', to: '/finanzas/integraciones', detail: 'Servicios conectados', icon: PlugsConnected, roles: ['superadmin', 'admin'], statusTag: 'Pruebas', permiso: 'integrations.view' },
    ],
  },
  {
    label: 'Análisis',
    icon: ChartPieSlice,
    items: [
      // «Cifras» (rediseño #1441, pasada 3): el ranking, los productos vendidos, el embudo
      // y la actividad, que antes iban plegados debajo de «Hoy». Los mismos datos que «Hoy».
      // La gestora llega por el enlace «Ver cifras» de Hoy: en su menú no hay «Más».
      { label: 'Cifras', to: '/informes/cifras', detail: 'Ranking, productos y embudo', icon: ChartBar, roles: ['superadmin', 'admin', 'soporte'] },
      { label: 'Reportes', to: '/informes', detail: 'Números descargables', icon: ChartLineUp, roles: ['superadmin', 'admin'], module: 'reports', permiso: 'reports.view' },
      // Por que no compran: enviados, respondidos y motivos (#170).
      { label: 'Feedback', seguirPorRol: true, to: '/informes/feedback', detail: 'Por qué no compran', icon: ChatCircleText, roles: ['superadmin', 'admin'], module: 'reports', permiso: 'feedback.view' },
      // Las pantallas de IA del CRM (#30) —Análisis IA, Pregunta a tus datos y
      // Chat IA— están APAGADAS (Diego, 10/11/2026: se usa Claude por el MCP).
      // Se encienden las tres juntas con `PANTALLAS_IA` (`shared/lib/pantallasIA.js`).
      ...(PANTALLAS_IA
        ? [
          // Para cualquier campus (#216): el informe sale de sus leads, ventas y UTM.
          { label: 'Análisis IA', to: '/informes/ia', detail: 'Lectura automática', icon: Sparkle, roles: ['superadmin', 'admin'], permiso: 'reports_ia.view' },
          // Preguntarle a los datos (#30): además, solo en pruebas hasta que haya clave y tope (#22).
          ...(SOLO_EN_PRUEBAS
            ? [{ label: 'Pregunta a tus datos', to: '/informes/preguntar', detail: 'Con IA, sin inventar', icon: Sparkle, roles: ['superadmin', 'admin'], module: 'reports', permiso: 'reports_ia.generar' }]
            : []),
          { label: 'Chat IA', to: '/chat-ia', detail: 'Preguntar a tus datos', icon: ChatCircleText, roles: ['superadmin', 'admin'] },
        ]
        : []),
    ],
  },
  {
    // Clientes = consulta de datos de clientes (no ventas). Va al final.
    label: 'Clientes',
    icon: UsersThree,
    items: [
      { label: 'Clientes', to: '/clientes', detail: 'Quién ya compró', icon: UserCheck, module: 'clients', permiso: 'clients.view' },
      { label: 'Revisión duplicados', to: '/prospectos/revision-duplicados', detail: 'Repetidos por webhook', icon: GitMerge, roles: ['superadmin', 'admin'], module: 'leads', permiso: 'leads.duplicados' },
      { label: 'Buscar duplicados', to: '/prospectos/duplicados', detail: 'Buscarlos a mano', icon: CopySimple, roles: ['superadmin', 'admin'], module: 'leads', permiso: 'leads.duplicados' },
      { label: 'Solicitud de admisión', to: '/clientes/matriculas', detail: 'Las que llegan del formulario', icon: GraduationCap, module: 'matriculas', permiso: 'matriculas.view',
        // Se llamó «Matrículas» hasta la #831: el buscador la sigue encontrando así.
        keywords: 'matrículas matricula admisión inscripción' },
      // Apostilla de La Haya (CRM#1130): el trámite de cada apostilla vendida. La ven
      // todos los que entran al CRM salvo tutores, colaboradores y redactoras (`apostillas.view`).
      { label: 'Apostillas', to: '/clientes/apostillas', detail: 'Apostilla de La Haya', icon: Stamp, permiso: 'apostillas.view',
        keywords: 'apostilla haya legalización título' },
      // Diplomas de Certifex (#272): lo que piden los alumnos desde Moodle, aprobarlo,
      // enviarlo y revocarlo. Los mismos roles que la API (`soloRoles` admin/superadmin),
      // y además, para VERLO en solo lectura, quien tenga `diplomas.view` (#384,
      // `oPermiso`), y para emitir, quien tenga `diplomas.emit` (Diego, 22/10/2026:
      // «que Dayana pueda emitir»). Se enciende por configuración, como
      // Certificaciones (VITE_CERTIFEX_PANEL).
      ...(certifexPanel ? [{ label: 'Diplomas', to: '/clientes/matriculas/diplomas', detail: 'Solicitudes y enviados', icon: Certificate, roles: ['superadmin', 'admin'], permiso: ['diplomas.view', 'diplomas.emit'], oPermiso: ['diplomas.view', 'diplomas.emit'] }] : []),
    ],
  },
  // Conexión (MCP de Claude). Diego: «estará en el menú en la sección de
  // conexión y pondrás algo como MCP». «Roles únicamente que tendrán acceso a
  // Claude: super admin, admin, personas que se le puedes colocar».
  // `accesoMcp` y no `roles`/`permiso`: soporte se salta esos dos, y aquí no
  // puede. Es la misma regla que el servidor (`puedeUsarMcp` en mcp.acceso.js).
  //
  // Y los Conectores (#6), que estaban en Captación. Diego, 29/09: «todo lo que
  // sea conexión con WordPress y eso pase allí, a la sección de conexión del
  // menú». Lo que conecta el CRM con fuera, junto.
  {
    label: 'Conexión',
    icon: PlugsConnected,
    items: [
      { label: 'MCP', to: '/conexion/mcp', detail: 'Consultar desde Claude', icon: Robot, accesoMcp: true },
      { label: 'Lectura de mensajes con IA', to: '/conexion/lectura-mensajes', detail: 'WhatsApp, una empresa por Claude', icon: Robot, roles: ['superadmin', 'admin'], permiso: 'connectors.view' },
      // #335: los cursos, alumnos y recursos de los Moodle de cada campus. En el menú,
      // «Moodle › Cursos y alumnos» (apartado Moodle, Diego 25/11: `bloquesDelMenu.js`).
      { label: 'Moodle', to: '/conexion/moodle', detail: 'Cursos y alumnos de cada campus', icon: GraduationCap, roles: ['superadmin', 'admin'], permiso: 'moodle.view' },
      { label: 'Conectores', to: '/conexion/conectores', detail: 'WordPress, tiendas y APIs', icon: CloudArrowDown, roles: ['superadmin', 'admin'], module: 'connectors', permiso: 'connectors.view' },
      // Todos los webhooks en un sitio, señalados por su función (#690, Diego 05/11:
      // «hay demasiados y están repartidos por el menú»). Reúne los que estaban en
      // Captación (Webhooks, Make) y el de transferencias, que estaba aquí suelto
      // (Diego, 15/10). Se ve con el permiso de alguna de las tres entradas que
      // sustituye (PERMISOS_WEBHOOKS, arriba); dentro, cada tarjeta pide el suyo.
      { label: 'Webhooks', to: '/conexion/webhooks', detail: 'Todos, por su función', icon: WebhooksLogo, roles: ['superadmin', 'admin'], permiso: PERMISOS_WEBHOOKS,
        // Cada entrada de antes con su permiso, su módulo y su sección (Captación ›
        // Webhooks llevaba `module: 'webhooks'`; Captación › Make, `module: 'make'`;
        // y Captación no sale en un proyecto IA, `salvoTipo: ['ia']`).
        // La de Webhooks pedía además `forms.view` (#842): la pantalla lee `/api/forms`.
        partes: [{ permiso: 'webhooks.view', tambienPermiso: 'forms.view', module: 'webhooks', salvoTipo: ['ia'] }, { permiso: 'make.view', module: 'make', salvoTipo: ['ia'] }, { permiso: 'webhooks_salientes.view' }],
        // Para que el buscador (Ctrl K) los siga encontrando por su nombre de antes,
        // también escrito entero («Webhook de transferencias»: `fuzzyScore` busca
        // la frase seguida). El buscador enseña lo mismo que el menú, así que no
        // lista las pestañas: lleva aquí, y desde aquí a cada una.
        keywords: 'webhook de transferencias · webhooks de captación · webhooks de prospectos · escenarios de make · make zapier n8n transferencias depósitos stripe woocommerce admisión matrícula formularios entradas avisos' },
      { label: 'Asignación de leads', to: '/conexion/asignacion-leads', detail: 'A quién va cada formulario', icon: Shuffle, roles: ['superadmin', 'admin'], permiso: 'webhooks_salientes.view' },
    ],
  },
  // El apartado Moodle (Diego, 25/11/2026: «que en el menú salga un apartado de
  // Moodle […] y poder meter todo lo de Moodle ahí»). Sus entradas se declaran
  // donde estaban, con sus permisos y roles, y `bloquesDelMenu.js` las trae aquí
  // (Mi campus, Consultas, Cursos y alumnos, Cursos de Moodle, Cursos pendientes,
  // Diplomas). La única propia es la conexión del campus: la tarjeta Moodle de
  // Integraciones, con el mismo permiso que «Integraciones» (`integrations.view`).
  {
    label: 'Moodle',
    // Su propio icono: GraduationCap ya es el de «Cursos y alumnos» y «Cursos de Moodle» (#105).
    icon: Student,
    items: [
      { label: 'Conexión del campus', to: '/moodle/conexion', detail: 'Integraciones › Moodle', icon: PlugsConnected, roles: ['superadmin', 'admin'], salvoTipo: ['ia'], permiso: 'integrations.view' },
    ],
  },
  {
    label: 'Sistema',
    icon: Gear,
    items: [
      // Lo que trae cada versión del CRM (Diego, 28/09). Para todo el equipo.
      { label: 'Novedades', to: '/novedades', detail: 'Lo nuevo de cada versión', icon: Sparkle, roles: ['superadmin', 'admin', ...ROLES_DE_GESTORA, 'soporte'], permiso: 'novedades.view' },
      { label: 'Mensajes', to: '/mensajes', detail: 'Del equipo', icon: ChatsCircle, permiso: 'mensajes.usar' },
      { label: 'Solicitudes de cambio', to: '/solicitudes-cambio', detail: 'Pedir un cambio', icon: GitMerge, permiso: 'change_requests.view' },
      // Para todos. También para quien es SOLO tutora, redactora o colaborador, a
      // quienes el menú solo enseña lo que les nombra (#1420): la campana ya la
      // tenían y «Ver todas» no les llevaba a ningún sitio.
      { label: 'Notificaciones', to: '/notificaciones', detail: 'Lo que ha pasado', icon: Bell, tambienRolesRecortados: true },
      // El tutor entra aqui: es donde cambia su contraseña.
      { label: 'Mis preferencias', to: '/preferencias', detail: 'Tus ajustes', icon: Sliders, roles: ['superadmin', 'admin', ...ROLES_DE_GESTORA, 'tutor', 'colaborador', 'tutor_redactor'] },
      { label: 'Soporte', to: '/soporte', detail: 'Ayuda y contacto', icon: Headset },
      // Incidencias (#253). Diego: «en el menú, al lado de Soporte». Los mismos
      // roles que traen `incidencias.view` de serie (la gestora ve las suyas).
      { label: 'Incidencias', to: '/incidencias', detail: 'Lo que falló y cómo va', icon: WarningDiamond, roles: ['superadmin', 'admin', ...ROLES_DE_GESTORA, 'soporte'], permiso: 'incidencias.view' },
      // Claves y variables (#80). Desde CRM#632 (03/11) también el admin, que
      // ve las de sus campus; guardar y revelar siguen siendo de soporte.
      { label: 'Claves y variables', to: '/configuracion/claves', detail: 'Credenciales del proyecto', icon: Key, roles: ['superadmin', 'admin', 'soporte'], permiso: 'credentials.view' },
      // Módulos y tareas programadas (#1276): encender, apagar y la hora de cada tarea. Solo super admin.
      { label: 'Módulos y tareas programadas', to: '/configuracion/tareas-programadas', detail: 'Lo que el CRM hace solo y cuándo', icon: Clock, roles: ['superadmin'], permiso: 'tareas_programadas.view' },
      // El registro (#111). Los mismos roles que exige el servidor con
      // `roleGuard('admin', 'superadmin')`: cruza todas las fichas y a todos
      // los compañeros, y ofrecerlo a quien la API va a negar es peor que no
      // ofrecerlo.
      { label: 'Registro', to: '/registro', detail: 'Todo lo que ha pasado', icon: ClipboardText, roles: ['superadmin', 'admin'], permiso: 'registro.view' },
      // Los correos que salen del CRM (#146). Mismos roles que el Registro, y
      // aqui pesa mas: esto enseña el TEXTO de correos a personas. El detalle
      // nombra los buzones (UX 28/11, #1269): se conectan desde aquí, y solo con
      // «lo que ha mandado el CRM» nadie los encontraba.
      { label: 'Correos', to: '/correos', detail: 'Lo enviado y los buzones conectados', icon: EnvelopeSimple, roles: ['superadmin', 'admin'], permiso: 'correos.view' },
      // Lo que enseña pide `status.view` (piezas y correos), `credentials.view` o
      // `woocommerce.view`: sin ninguno, la pantalla era solo 403 (#631).
      { label: 'Status', to: '/status', detail: 'Si algo está caído', icon: Activity, permiso: ['status.view', 'credentials.view', 'woocommerce.view'] },
      { label: 'Manual del CRM', to: '/manual', detail: 'Cómo se usa cada cosa', icon: BookOpen },
    ],
  },
  ];
}
// Versión «tal como se sabe al compilar»: la siguen usando las funciones de
// aquí que no viven dentro de un componente (permisos de ruta, «Mi vista»,
// etiquetas) — #1278 no cambia ésas, solo lo que se pinta.
export const SECCIONES_DE_ANTES = construirSecciones();

// El menú por bloques de uso (#534, parte 3). Los iconos de los bloques nuevos;
// los que conservan su nombre (Finanzas, Análisis...) conservan el suyo.
/**
 * El `data-recorrido` de cada bloque del menú: «menu-» y su nombre sin tildes
 * («Captación y publicidad» → `menu-captacion-y-publicidad`). Lo señalan el
 * recorrido del menú (#928) y el recorrido general según el rol (CRM#1012).
 */
export function anclaDelBloque(label) {
  return `menu-${String(label).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

// El menú corto (#1441, `MENU_CORTO` en bloquesDelMenu.js): los bloques y, como
// «Bloque › Entrada», las entradas nuevas que recogen varias de antes. Cada una con
// su icono y, si las tiene, sus pestañas que no son entradas (`pestanasExtra`) o
// las rutas que la encienden sin ser pestaña (`rutasExtra`).
const BLOQUES_DEL_MENU = {
  Hoy: { icon: House },
  Comercial: { icon: UsersThree },
  Captación: { icon: Funnel },
  'Alumnos y campus': { icon: ChalkboardTeacher },
  Dinero: { icon: Bank },
  Más: { icon: DotsThreeCircle },
  Ajustes: { icon: Gear },
  'Avisos y ayuda': { icon: Info },
  // Los iconos de las entradas (iconosDelMenu): Phosphor en regular, como todo el CRM.
  'Hoy › Hoy': { icon: IconoHoy },
  'Hoy › WhatsApp': { icon: IconoWhatsApp },
  'Hoy › Tareas': { icon: IconoTareas },
  'Comercial › Prospectos': { icon: IconoProspectos },
  // El análisis de ventas y las ventas sin formación son botones de la cabecera de Ventas.
  'Comercial › Ventas': { icon: IconoVentas, rutasExtra: ['/finanzas/ventas-analisis', '/finanzas/ventas-sin-formacion'] },
  'Comercial › Clientes': { icon: IconoClientes },
  'Captación › Campañas': { icon: IconoCampana },
  'Captación › Formularios y web': { icon: IconoVista },
  'Captación › Anuncios': { icon: IconoAnuncios },
  'Alumnos y campus › Tutores': { icon: IconoTutores },
  'Alumnos y campus › Mi campus': { icon: IconoAlumnos },
  'Alumnos y campus › Cursos de Moodle': { icon: IconoCursos },
  'Dinero › Resumen': { icon: IconoDinero },
  'Dinero › Cobros': { icon: IconoCobros },
  'Dinero › Facturación': { icon: IconoNota },
  'Dinero › Pagos y equipo': { icon: IconoEquipo },
  'Más › Productos': { icon: IconoCatalogo, pestanasExtra: [{ label: 'Formaciones', to: '/productos/formaciones' }] },
  'Más › Informes': { icon: IconoInformes },
  'Ajustes › Conexiones': { icon: IconoConexion },
  'Ajustes › Reparto de prospectos': { icon: Shuffle },
  'Ajustes › Sistema': { icon: Wrench },
  'Ajustes › Mi cuenta': { icon: UserCircle },
  'Avisos y ayuda › Avisos': { icon: IconoAvisos },
  'Avisos y ayuda › Ayuda': { icon: IconoAyuda },
};

/** La versión en vivo (#1278): se le pasa el valor real del servidor. */
export function construirNavSections(certifexPanel = CERTIFEX_PANEL) {
  return reagruparMenu(construirSecciones(certifexPanel), BLOQUES_DEL_MENU);
}

export const NAV_SECTIONS = reagruparMenu(SECCIONES_DE_ANTES, BLOQUES_DEL_MENU);

/**
 * Los bloques que no van en la lista del menú del PC (#1441): «Ajustes» se abre
 * desde la rueda del pie, y «Avisos y ayuda» es la campana y la ayuda (el «?» del
 * pie). En el «Más» del móvil sí salen, como un bloque más.
 */
export const BLOQUE_EN_LA_RUEDA = 'Ajustes';
export const BLOQUE_FUERA_DEL_PC = 'Avisos y ayuda';
/** Los bloques que arrancan plegados (cada uno recuerda luego cómo lo dejaste). */
export const BLOQUES_PLEGADOS = ['Captación', 'Más', 'Testeo'];
/** El bloque de arriba no lleva rótulo: Hoy, WhatsApp y Tareas, siempre a la vista. */
export const BLOQUE_SIN_ROTULO = 'Hoy';
/** Hasta cuántas entradas (fuera de las de arriba) van juntas bajo «Registros». */
export const MAXIMO_PARA_REGISTROS = 7;
/** Con tantas pantallas o menos, las de dentro de cada entrada salen abiertas de serie. */
export const PANTALLAS_A_LA_VISTA = 14;

/**
 * Cuál de las entradas está encendida. Gana la más concreta (#131).
 *
 * `NavLink` sin `end` enciende una entrada en cualquier ruta que cuelgue de la
 * suya. Como `/captacion` es la de Formularios y Conectores vive en
 * `/captacion/conectores`, al abrir Conectores el menú marcaba **Formularios**.
 * Pasaba igual en todo el Catálogo: estando en WooCommerce —`/productos/
 * woocommerce`— se encendía «Productos».
 *
 * Y no es un detalle de pintura: el #131 va de que cinco entradas parecidas no
 * se distinguen. Que el menú señale la equivocada es la misma confusión, pero
 * afirmada por el propio CRM.
 *
 * No vale con exigir coincidencia exacta: la ficha de un producto vive en
 * `/productos/123`, no está en el menú, y ahí «Productos» SÍ tiene que
 * encenderse. La regla es la de siempre en un menú: coincide la que encaja, y
 * si encajan varias, gana la más larga.
 */
const RUTAS_DEL_MENU = NAV_SECTIONS.flatMap((s) =>
  s.items.flatMap((it) => [it.to, ...(it.children || []).map((c) => c.to)]),
).filter(Boolean);

const encaja = (camino, ruta) => camino === ruta || camino.startsWith(`${ruta}/`);

/**
 * ¿Hay en el menú otra entrada más concreta que también encaje aquí?
 *
 * Se le pasa a `NavLink` como `end`, en vez de decidir el encendido por fuera:
 * así el `aria-current="page"` que pone el router coincide con lo que se ve.
 * Pintar una cosa y anunciar otra es peor que no pintar nada.
 */
export function hayRutaMasConcreta(camino, ruta, rutas = RUTAS_DEL_MENU) {
  // «Más concreta QUE ESTA» solo significa algo si esta encaja. Sin esta línea
  // devolvía true para una entrada que no pinta nada en la ruta actual: da
  // igual para el `end` —esa entrada no se enciende de ninguna manera— pero
  // hace que la función mienta, y alguien la va a leer para otra cosa.
  if (!ruta || !encaja(camino, ruta)) return false;
  return rutas.some((otra) => otra.length > ruta.length && encaja(camino, otra));
}

// CRM-217: catálogo de labels personalizables del sidebar para el editor de
// «Etiquetas del menú» en ProjectSettingsDialog. Cada label original sirve de
// clave de override en `projects.sidebar_labels`.
export function getSidebarLabelCatalog() {
  return NAV_SECTIONS.map((section) => {
    const labels = [];
    for (const item of section.items) {
      labels.push({ label: item.label, type: item.children ? 'group' : 'item' });
      if (item.children) {
        for (const child of item.children) labels.push({ label: child.label, type: 'child' });
      }
    }
    return { section: section.label, labels };
  });
}

// Aplica el override (si existe) y deja el original en otro caso.
export function applyLabel(original, overrides) {
  if (!overrides || typeof overrides !== 'object') return original;
  const o = overrides[original];
  return typeof o === 'string' && o.trim().length > 0 ? o : original;
}

// Interruptor de compilacion para dejar una parte fuera de una instalacion sin
// borrar su codigo. Se usa con WhatsApp, que en produccion todavia no se enciende
// —esta en revision— pero viaja en el mismo build que el resto.
//
// Va aqui y no en los bundles del servidor porque esto es el menu: el modulo del
// backend puede estar montado y aun asi no querer enseñarlo.
// El criterio vive en shared/lib/modulos: no es solo el menu, tambien lo usa el
// aviso de llamada entrante. Teniendolo en dos sitios se llega a que uno diga
// que si y el otro que no.

// «Usar el MCP» del catálogo (#423), como el servidor (`puedeUsarMcp`).
export function tieneAccesoMcp(can) {
  return typeof can === 'function' && can('mcp.usar') === true;
}

/**
 * Que entradas del menu ve alguien.
 *
 * Recibe TODOS sus roles, no uno: desde que se puede tener mas de uno, «es
 * gestor» dejo de ser una pregunta de igualdad. Quien es gestora y ademas
 * tutora ve lo de las dos.
 *
 * `can` es el de usePermission: lo usa `oPermiso`, una entrada que se ve por
 * su rol O por un permiso del sistema de Roles (Diplomas, #384).
 */
/**
 * El `permiso` de una entrada del menú puede ser dos cosas distintas.
 *
 * - Una clave del sistema de Roles, con punto: `tasks.close`, `tasks.manage`.
 *   Esa la contesta `can`.
 * - Una casilla de la propia persona, sin punto (antes, la de facturar). Esa NO
 *   está en el mapa de Roles, así que `can` da siempre false; la mira
 *   `canSeeItem` en el usuario.
 *
 * Desde el 07/10 (#210) las dos pasaban por `can` y la entrada «Facturación»
 * dejó de salirle a TODA gestora que factura: Yolanda (ICTESS), Ana, Dayana…
 * Diego, 23/10: «a Yolanda no le salen las funciones de facturación». En ISEIE
 * no pasaba: allí solo se le pregunta a `can` por las de `tasks.`.
 *
 * Con #423 la casilla de facturar es una excepción de la persona
 * (`facturas.emitir`, migración 222) y la entrada pide esa clave: ya pasa por
 * `can`. Esto se queda para que una entrada sin punto no vuelva a esconderse.
 */
export function pasaPermisoDeRoles(item, can) {
  if (!item?.permiso) return true;
  // `permiso` puede ser una lista: basta con una.
  return [].concat(item.permiso).some((p) => !String(p).includes('.') || (typeof can === 'function' && can(p) === true));
}

/**
 * ¿Puede abrir esta pantalla, por la dirección? (#631)
 *
 * El menú ya esconde lo que no se puede usar cuando la entrada declara su
 * `permiso`, pero escribiendo la dirección la pantalla se abría igual y luego
 * llegaba el 403. Esta es la misma regla, para la ruta: todas las entradas del
 * menú que llevan a ella (Clientes sale dos veces); si alguna pide `permiso` y
 * ninguna lo cumple, está cerrada. Solo el permiso, nunca el rol (#423): los
 * `roles` de cada entrada dicen a quién se le enseña de serie, no quién entra.
 * Lo que no está en el menú (fichas de detalle…) no se toca.
 */
const SIN_ENTRADA = {
  // El chat de WhatsApp también se abre por `/whatsapp` (App.jsx), sin entrada.
  // Lo mismo que su entrada «Chat» (`/whatsapp/chat`): usarlo. Antes valía también
  // supervisarlo, y a un supervisor sin WhatsApp propio el chat le arrancaba
  // pidiendo SU sesión: cuatro 403 (CRM#1377 / ISEIE#989). La supervisión se hace
  // desde el Banco de mensajes (Diego, 03/12: «que pida lo mismo que /whatsapp/chat»).
  '/whatsapp': 'whatsapp.usar',
  // Las pestañas de Conexión › Webhooks (#690): el permiso de las entradas que
  // tenían en el menú antes de juntarse.
  '/conexion/webhooks/prospectos': ['webhooks.view'],
  '/conexion/webhooks/make': ['make.view'],
  '/conexion/webhooks/transferencias': ['webhooks_salientes.view'],
  // La pestaña Tutores de Consultas: la del panel de tutores en el servidor
  // (`/api/consultas/tutores-panel`). Escrita a mano por una tutora decía «No
  // hay tutores aquí» en vez de que no tiene acceso (#188).
  '/consultas/tutores': 'consultas.view',
  // Las pestañas de Finanzas › Conciliación (#905): la de facturas y cobros.
  '/finanzas/conciliacion/facturas': 'facturas.gestionar',
  // Las dos pantallas que cuelgan de Facturas (CRM#1391): lo que pide su servidor.
  // Cada una decidía por su cuenta («Solo admin/superadmin/soporte puede ver
  // esta página», por el ROL) y sin botón para pedir el permiso.
  '/finanzas/facturas/automatica': 'facturas.automatica',
  '/finanzas/facturas/configuracion': 'facturas.configurar',
  // La de cargos de Stripe (#906): la clave de «Asociar» en Pagos Stripe.
  '/finanzas/conciliacion/cargos-stripe': 'stripe.edit',
  // Productos › Formaciones (CRM#1113): crear y editar formaciones con sus módulos.
  // La pestaña, a quien puede editar el catálogo; el servidor pide lo mismo.
  '/productos/formaciones': ['products.edit', 'products.create'],
  // Ventas sin formación (#1390): es de quien ve las ventas del equipo; a la
  // gestora su pestaña la llevaba a «No tienes acceso». El servidor pide lo mismo.
  '/finanzas/ventas-sin-formacion': 'ventas.view_equipo',
  // Configuración › Roles y permisos (#1424): Configuración ya no le enseña la
  // pestaña a quien no tiene «Ver roles», pero escrita a mano la pantalla pedía
  // /permissions/roles (403) y dejaba un marco vacío. El servidor pide lo mismo.
  '/configuracion/roles': 'roles.view',
};
// Lo que esas rutas piden ADEMÁS (todos), como `tambienPermiso` en una entrada
// del menú. La pestaña Prospectos es la pantalla de Captación › Webhooks, que
// lee y escribe en `/api/forms` (#842): con `webhooks.view` solo, daba 403.
const SIN_ENTRADA_TAMBIEN = {
  '/conexion/webhooks/prospectos': 'forms.view',
};

export function rutaPermitida(pathname, can) {
  const ruta = String(pathname || '').replace(/\/+$/, '') || '/';
  const suyas = [];
  const recorrer = (items) => {
    for (const it of items || []) {
      if (it.to && !it.href && it.to === ruta) suyas.push(it);
      if (it.children) recorrer(it.children);
    }
  };
  for (const s of NAV_SECTIONS) recorrer(s.items);
  // Rutas sin entrada propia en el menú: su permiso, aquí.
  if (!suyas.length && SIN_ENTRADA[ruta]) suyas.push({ permiso: SIN_ENTRADA[ruta], tambienPermiso: SIN_ENTRADA_TAMBIEN[ruta] });
  if (!suyas.length) return true;
  return suyas.some((it) => tieneLosDeMas(it, can) && (!it.permiso || pasaPermisoDeRoles(it, can)
    || (it.oPermiso && [].concat(it.oPermiso).some((p) => typeof can === 'function' && can(p) === true))));
}

/**
 * `tambienPermiso`: lo que pide ADEMÁS la pantalla, porque es lo que mira el
 * servidor. Todos, no basta uno. Captación › Webhooks pide `webhooks.view`
 * —lo que dice el catálogo— pero la pantalla lee y escribe en `/api/forms`
 * (los webhooks de captación son formularios con `kind='webhook'`), que pide
 * `forms.*`: con uno solo de los dos la pantalla se abría y daba 403.
 */
export function tieneLosDeMas(item, can) {
  if (!item?.tambienPermiso) return true;
  return typeof can === 'function' && [].concat(item.tambienPermiso).every((p) => can(p) === true);
}

/**
 * La clave del permiso que le falta para abrir esta pantalla (CRM#820), para
 * que «No tienes acceso» ofrezca pedir ESE. Con la misma regla que
 * `rutaPermitida`: la primera clave del catálogo que pide su entrada del menú y
 * no tiene. `null` si la puede abrir o no se sabe cuál es.
 */
export function permisoQueFalta(pathname, can) {
  if (rutaPermitida(pathname, can)) return null;
  const ruta = String(pathname || '').replace(/\/+$/, '') || '/';
  const claves = [];
  const recorrer = (items) => {
    for (const it of items || []) {
      if (it.to && !it.href && it.to === ruta && it.permiso) claves.push(...[].concat(it.permiso));
      if (it.children) recorrer(it.children);
    }
  };
  for (const s of NAV_SECTIONS) recorrer(s.items);
  if (!claves.length && SIN_ENTRADA[ruta]) claves.push(...[].concat(SIN_ENTRADA[ruta]), ...[].concat(SIN_ENTRADA_TAMBIEN[ruta] || []));
  return claves.find((c) => String(c).includes('.') && !(typeof can === 'function' && can(c) === true)) || null;
}

export function canSeeItem(item, roles, modules, projectType, soloColaboraciones, permisos, can) {
  const suyos = Array.isArray(roles) ? roles.filter(Boolean) : [roles].filter(Boolean);
  const es = (...r) => r.some((x) => suyos.includes(x));
  // «Por su rol o porque se le ha dado»: quien tiene el permiso la ve aunque su
  // rol no esté en `roles`. Lo que ve dentro lo recorta la pantalla (y la API).
  // `oPermiso` puede ser una lista: basta con uno (Diplomas: ver O emitir).
  const porPermiso = Boolean(item.oPermiso && typeof can === 'function'
    && [].concat(item.oPermiso).some((p) => can(p) === true));
  if (item.apagable && moduloApagado(item.apagable)) return false;
  // Una entrada solo para quien es SOLO tutora redactora (Formaciones, 15/12): los demás
  // con ese permiso ya la tienen en Productos y la verían dos veces.
  if (item.soloRedactora && !(suyos.length > 0 && suyos.every((r) => r === 'tutor_redactor'))) return false;
  if (item.previewOnly && !IS_REDESIGN_NAV_ENABLED) return false;
  // Una función que enciende el servidor (`/auth/me` → `funciones`): apagada, no sale.
  if (item.funcion === 'links_pago' && !linksPagoEncendidos(permisos)) return false;
  if (item.funcion && item.funcion !== 'links_pago' && !funcionEncendida(permisos, item.funcion)) return false;
  // projectType filter (e.g. solo proyectos IA): aplica a todos los roles
  if (item.projectType && projectType !== item.projectType) return false;
  // El permiso de la pantalla (#423): sin él no sale, sea quien sea. Es el mismo
  // mapa que mira el servidor; quitarle a alguien «Ver prospectos» le quita
  // también la entrada. Los `roles` de cada entrada siguen diciendo a quién se
  // le enseña de serie.
  // `permiso` también puede ser una lista: basta con uno (Diplomas: ver O emitir).
  const tienePermisoDeLaPantalla = !item.permiso || (typeof can === 'function' && [].concat(item.permiso).some((p) => can(p) === true));
  if (!tienePermisoDeLaPantalla) return false;
  if (!tieneLosDeMas(item, can)) return false;
  // «Mi factura» (CRM#710): quien no es colaborador ni tutor redactor la ve solo si
  // tiene ficha viva en Facturas de colaboradores (`factura_propia`, de /auth/me): la
  // lista explícita de vendedoras, no el rol. Ni el super admin sin ficha.
  if (item.conFicha && !es('colaborador', 'tutor_redactor') && permisos?.factura_propia !== true) return false;
  // Una entrada que junta varias (Conexión › Webhooks, #690): sale si alguna de
  // sus `partes` se puede abrir, cada una con su permiso (y lo que pide además,
  // `tambienPermiso`, #842), su módulo y el tipo de proyecto en que no salía
  // (`salvoTipo`: Make y Webhooks estaban en Captación, que un proyecto IA no
  // tiene), como salían las entradas que sustituye. Con Make y Webhooks
  // apagados, quien solo tenía esas dos no la ve.
  if (Array.isArray(item.partes) && !item.partes.some((p) => (!p.permiso || (typeof can === 'function' && can(p.permiso) === true))
    && tieneLosDeMas(p, can)
    && !(p.module && modules && modules[p.module] === false)
    && !(Array.isArray(p.salvoTipo) && p.salvoTipo.includes(projectType)))) return false;
  // Y al reves: lo que en un tipo de proyecto NO EXISTE.
  //
  // Un proyecto IA no tiene tutores, ni comisiones, ni nominas, ni campañas
  // ni catalogo de veinte cursos: tiene suscriptores y cobros. Enseñarle ocho
  // apartados vacios es lo que hace que no encuentre los dos que si tienen
  // algo. Angel, mirando Tarot: «estos no estan muy cargados, por ende la
  // cantidad de apartados son menores».
  if (Array.isArray(item.salvoTipo) && item.salvoTipo.includes(projectType)) return false;
  // Un tutor solo ve lo suyo: lo que no le nombre expresamente queda fuera.
  // Al reves —listar lo prohibido— se olvida siempre algo, y lo que se olvida
  // es un tutor paseandose por Prospectos o por Finanzas.
  // El recorte del tutor es para quien es SOLO tutor. Con otro rol encima ya
  // no se le esconde el CRM: se le suma lo suyo.
  // Lo que es de todos de verdad (Notificaciones) lo ven también ellos.
  const recortado = (suyos.length === 1 && suyos[0] === 'tutor')
    || (suyos.length > 0 && (suyos.every((r) => r === 'colaborador') || suyos.every((r) => r === 'tutor_redactor')));
  if (recortado && item.tambienRolesRecortados) return true;
  if (suyos.length === 1 && suyos[0] === 'tutor') {
    return Array.isArray(item.roles) && item.roles.includes('tutor');
  }
  // Lo mismo para quien es SOLO colaborador (#210, fase 5): Tareas y sus
  // preferencias. El servidor le responde 403 en todo lo demas.
  if (suyos.length > 0 && suyos.every((r) => r === 'colaborador')) {
    // Lo que no es de su rol, solo si se le ha dado a propósito para él (Meta
    // Ads, 26/10/2026). `oPermiso` a secas no basta: Diplomas no es para un colaborador.
    if (item.colaboradorConPermiso) return typeof can === 'function' && can(item.colaboradorConPermiso) === true;
    return Array.isArray(item.roles) && item.roles.includes('colaborador');
  }
  // Y para quien es SOLO tutor redactor (CRM#708): su tablero, su factura, sus
  // consultas y sus cursos. El servidor le responde 403 en todo lo demas.
  if (suyos.length > 0 && suyos.every((r) => r === 'tutor_redactor')) {
    return Array.isArray(item.roles) && item.roles.includes('tutor_redactor');
  }
  // MCP de Claude: super admin y admin por su rol; el resto solo con la casilla.
  // Va ANTES del atajo de soporte: «roles únicamente», dijo Diego.
  if (item.accesoMcp) return tieneAccesoMcp(can);
  // Un gestor de colaboraciones se dedica SOLO a los tutores: no lleva
  // prospectos, ni ventas, ni finanzas. Se declara lo que puede ver, igual que
  // con el tutor — enumerar lo prohibido deja fuera siempre la pantalla nueva.
  if (soloColaboraciones) {
    // «Sin tutor» faltaba, y era un olvido de la lista, no una decisión: el
    // servidor ya la dejaba entrar —`formacionesSinTutor` pasa por
    // `exigirGestion`, que acepta la casilla de colaboraciones— y era la
    // pantalla la que se la escondía. Y es justo la que dice qué formaciones
    // están sin cubrir, o sea el trabajo de quien lleva las colaboraciones.
    //
    // Van las TRES del apartado. «Mis cursos» no: esa es la de un tutor
    // mirando lo suyo, no la de quien los organiza.
    // Y lo que se le haya dado a propósito (`oPermiso`, #384).
    return ['/tutores', '/tutores/sin-tutor', '/tutores/comisiones', '/preferencias']
      .includes(item.to) || porPermiso;
  }

  // soporte ve todo (rol generico tipo dev)
  if (es('soporte', 'superadmin')) {
    if (item.module && modules && modules[item.module] === false) return false;
    return true;
  }
  // El menú, por permiso y no por rol (#423: «el rol solo vale para el ALCANCE»).
  // Una entrada que pide `permiso` sale a quien lo TIENE —ya comprobado arriba—,
  // sea cual sea su rol: una gestora con permisos de admin dados como excepción
  // ve sus pantallas (Productos con `products.view`, por ejemplo). Los `roles`
  // de la entrada solo deciden a quién se le enseña de serie cuando la entrada
  // NO pide permiso. Antes esto era solo del project manager (Diego, 04/11).
  // Lo que ve dentro, de sus campus o solo lo suyo: lo recorta el servidor.
  //
  // `seguirPorRol` (pendiente de Diego): entradas cuyo permiso trae DE SERIE el
  // rol de gestora. Con la regla de arriba le saldrían a todas las gestoras;
  // hasta que Diego decida, siguen saliendo solo a sus `roles` (o con `oPermiso`).
  // El project manager las ve como antes, por su permiso.
  if (item.permiso && !item.comingSoon && (!item.seguirPorRol || es('project_manager'))) {
    if (item.module && modules && modules[item.module] === false) return false;
    return true;
  }
  // Un permiso acotado manda sobre el rol.
  //
  // La entrada de Facturacion la ve quien PUEDE facturar, no todo el que sea
  // gestor. En ISEIE ninguna gestora factura —lo hacen Adriana y Daniela, que
  // son admin— y aun asi las doce veian el panel. En ISEIH lo veia Vanessa, que
  // es «gestor» pero lleva tutores.
  //
  // Se comprueba solo para gestor: un admin puede facturar por su rol, y a
  // soporte y superadmin se les ha dejado pasar justo arriba.
  // Se comprueba a quien NO tiene un rol de mando: si ademas es admin, puede
  // por ese otro rol y esconderselo seria quitarle lo que se le acaba de dar.
  if (item.roles && !item.roles.some((r) => suyos.includes(r)) && !porPermiso) return false;
  if (item.module && modules && modules[item.module] === false) return false;
  return true;
}

/** Vanessa y quien lleve las colaboraciones: solo tutores. Un admin con la casilla NO se recorta. */
/** El nombre de una sección del menú: la tutora redactora ve el suyo si lo tiene (Diego, 24/11/2026). */
export function nombreDeSeccion(section, user) {
  return section.labelRedactora && soloEsTutorRedactor(user) ? section.labelRedactora : section.label;
}

export function esSoloColaboraciones(user) {
  return user?.gestor_colaboraciones === true
    && !['superadmin', 'admin', 'soporte'].includes(user?.role);
}

/**
 * Lo que cada uno se ha quitado del menú en Preferencias › Mi vista, más lo que
 * le quita su rol (CRM#1420). `escondidas` son las `to` que manda `/auth/me`
 * en `view.rutas_escondidas`. Un grupo pierde los hijos escondidos, y si se
 * queda sin ninguno, no se pinta.
 *
 * Solo el MENÚ: la pantalla se sigue abriendo por su dirección y con el
 * buscador (Ctrl K), que no pasa esta lista. Es orden, no permiso.
 */
export function quitarEscondidas(items, escondidas) {
  if (!escondidas?.length) return items;
  const fuera = new Set(escondidas);
  return items.flatMap((item) => {
    if (item.children) {
      const hijos = item.children.filter((c) => !fuera.has(c.to));
      return hijos.length ? [{ ...item, children: hijos }] : [];
    }
    return fuera.has(item.to) ? [] : [item];
  });
}

/**
 * Las direcciones del menú que ve alguien, sin contar lo que se haya escondido
 * (#1420). Con esto «Mi vista» solo ofrece casillas de lo que esa persona
 * tiene: a la gestora no le sirve de nada «esconder» Comisiones o Webhooks,
 * que no le salen nunca.
 */
export function rutasQueVe({ user, can, modules, projectType }) {
  const soloColab = esSoloColaboraciones(user);
  const roles = rolesDe(user);
  return NAV_SECTIONS
    .filter((s) => !(Array.isArray(s.salvoTipo) && projectType && s.salvoTipo.includes(projectType)))
    .flatMap((s) => entradasDeSeccion(s, { user, can, modules, projectType, soloColab }))
    .flatMap((item) => (item.children
      ? item.children.filter((c) => canSeeItem(c, roles, modules, projectType, soloColab, user, can)).map((c) => c.to)
      : [item.to]))
    .filter(Boolean);
}

/**
 * Las entradas de una sección que ve alguien (#423: sacado del componente para
 * poder probar qué menú ve cada perfil sin montarlo). Lo de dentro de una entrada
 * (sus pestañas) se filtra luego con `canSeeItem` (`paginasDeLaEntrada`).
 */
export function entradasDeSeccion(section, { user, can, modules, projectType, soloColab, escondidas }) {
  // Una sección que no es de este tipo de proyecto no da ninguna entrada
  // (`salvoTipo: ['ia']`: en un proyecto IA no hay catálogo). El menú lateral ya
  // la escondía entera; esto lo asegura para todo el que pida las entradas (el
  // buscador, los recorridos), también cuando una sección conserva su nombre y
  // el `salvoTipo` no ha bajado a cada entrada (#1441, «Catálogo»).
  if (Array.isArray(section.salvoTipo) && section.salvoTipo.includes(projectType)) return [];
  const ve = (item) => canSeeItem(item, rolesDe(user), modules, projectType, soloColab, user, can);
  // «Mi vista» (#1420): lo que la persona escondió no sale en el menú.
  return quitarEscondidas(section.items, escondidas)
    .filter((item) => !item.permiso || [].concat(item.permiso).some((p) => pasaPermisoDeRoles({ permiso: p }, can)))
    // Una entrada nueva que recoge varias (#1441, `agrupa`) no tiene permiso ni rol
    // propios: se ve si se ve alguna de las suyas, cada una con lo suyo de siempre.
    .filter((item) => (item.agrupa ? item.children.some(ve) : ve(item)))
    // Quien solo supervisa tutores (UX 28/11, CRM#1266): en «Mi campus» no hay nada
    // suyo por corregir, así que el detalle dice lo que sí encuentra. La regla es la
    // misma con la que la pantalla le abre la pestaña «Supervisión de tutores». Vale
    // también para «Mi campus» dentro de una entrada que agrupa (#1441).
    .map((item) => {
      const supervisa = soloSupervisaTutores(can);
      const conDetalle = (it) => (it.detailSoloSupervisa && supervisa ? { ...it, detail: it.detailSoloSupervisa } : it);
      return item.children ? { ...conDetalle(item), children: item.children.map(conDetalle) } : conDetalle(item);
    });
}

/**
 * Todas las pantallas que esa persona tiene en el menú, en una lista plana (las de
 * dentro de un grupo, también). La barra de abajo del móvil (#1441) solo enseña
 * un atajo si su pantalla está aquí: el mismo filtro que el menú, no otra lista.
 */
export function entradasVisiblesDelMenu({ user, can, activeProject }) {
  const soloColab = esSoloColaboraciones(user);
  const modules = activeProject?.modules;
  const projectType = tipoDelMenu(activeProject?.type);
  const sePuedeAbrir = (e) => !!e.to && !e.comingSoon && isBetaAllowed(e.to);
  return NAV_SECTIONS.flatMap((section) => entradasDeSeccion(section, { user, can, modules, projectType, soloColab }))
    .flatMap((item) => (item.children
      ? item.children.filter((c) => canSeeItem(c, rolesDe(user), modules, projectType, soloColab, user, can))
      : [item]))
    .filter(sePuedeAbrir);
}

/**
 * Las pantallas de una entrada que ve alguien, en su orden: las de dentro que
 * puede abrir (sus pestañas), o la propia entrada si no tiene nada dentro.
 */
export function paginasDeLaEntrada(item, { user, can, modules, projectType, soloColab }) {
  if (!item.children) return [item];
  return item.children.filter((c) => canSeeItem(c, rolesDe(user), modules, projectType, soloColab, user, can));
}

/**
 * Cada entrada del menú que ve alguien, con su bloque y sus pantallas
 * (`paginasDeLaEntrada`). Una entrada sin ninguna pantalla que abrir no sale.
 */
export function entradasDelMenu(ctx, secciones = NAV_SECTIONS) {
  return secciones.flatMap((seccion) => entradasDeSeccion(seccion, ctx)
    .map((item) => ({ seccion, item, paginas: paginasDeLaEntrada(item, ctx) }))
    .filter((e) => e.paginas.length > 0));
}

/** Adónde lleva una entrada: a su primera pantalla que se puede abrir. */
export function destinoDeLaEntrada(paginas) {
  const p = paginas.find((x) => x.to && !x.comingSoon && isBetaAllowed(x.to)) || paginas[0];
  return p?.irA || p?.to;
}

/**
 * De qué entrada es una ruta, entre las que ve esa persona (#1441): la que tiene
 * la pantalla que encaja más de cerca, como en `hayRutaMasConcreta`. Cuentan sus
 * pestañas, las de más (`pestanasExtra`) y las rutas que la encienden
 * (`rutasExtra`): la ficha de un prospecto (`/prospectos/12`) es de Prospectos, y
 * la cola (`/prospectos/cola`), de Hoy. El `end` de una pantalla es para su
 * pestaña, no para esto: la ficha `/prospectos/12` sigue siendo de Prospectos.
 */
export function entradaDeLaRuta(pathname, entradas) {
  const ruta = String(pathname || '').replace(/\/+$/, '') || '/';
  let mejor = null;
  let largo = -1;
  for (const e of entradas) {
    const rutas = [
      ...e.paginas.flatMap((p) => [
        p.to && { to: p.to, exacta: p.to === '/' },
        p.irA && { to: p.irA, exacta: true },
      ]),
      ...(e.item.pestanasExtra || []).map((t) => ({ to: t.to })),
      ...(e.item.rutasExtra || []).map((to) => ({ to })),
    ].filter(Boolean);
    for (const r of rutas) {
      const ok = r.exacta ? ruta === r.to : encaja(ruta, r.to);
      if (ok && r.to.length > largo) { mejor = e; largo = r.to.length; }
    }
  }
  return mejor;
}

/**
 * Las pestañas de la entrada en la que se está (#1441): sus pantallas, con su
 * nombre corto (`pestana`) si lo tiene, y las de más que puede abrir. Una
 * pestaña se marca solo en su ruta exacta si otra de la fila cuelga de ella
 * (`/finanzas` y `/finanzas/ingresos`); si no, también en lo que cuelga de ella.
 *
 * `null` si la ruta no es de ninguna entrada; `esGrupo: false` si su entrada no
 * lleva pestañas (no tiene nada dentro, o es WhatsApp: `sinPestanas`).
 */
export function pestanasDeLaRuta(pathname, ctx) {
  const e = entradaDeLaRuta(pathname, entradasDelMenu(ctx));
  if (!e) return null;
  if (!e.item.children || e.item.sinPestanas) return { entrada: e.item, esGrupo: false, pestanas: [] };
  const pestanas = [
    ...e.paginas
      .filter((p) => p.to && !p.href && !p.comingSoon && isBetaAllowed(p.to))
      .map((p) => ({ label: p.pestana || p.label, to: p.to, exacta: !!p.end, ...(p.recorrido ? { recorrido: p.recorrido } : {}) })),
    ...(e.item.pestanasExtra || [])
      .filter((t) => rutaPermitida(t.to, ctx.can))
      .map((t) => ({ label: t.label, to: t.to, exacta: false })),
  ];
  return {
    entrada: e.item,
    esGrupo: true,
    pestanas: pestanas.map(({ exacta, ...t }) => ({
      ...t,
      end: exacta || t.to === '/' || pestanas.some((o) => o !== t && o.to.startsWith(`${t.to}/`)),
    })),
  };
}

/**
 * Una entrada del menú que todavía no lleva a ninguna parte (#226).
 *
 * Diego, 10/10: lo que no existe, «Próximamente» y sin enlace. Es un <div> y
 * no un enlace: no navega, el tabulador no se para en ella y no hay forma de
 * acabar en «Página no encontrada». La etiqueta dice siempre «Próximamente»:
 * antes salía «Próx.» o el `statusTag` —«Pruebas»—, y «Pruebas» es otra cosa,
 * esa SÍ se abre.
 *
 * El mismo aspecto que en CRM-ISEIE. `compacta` es la de dentro de un grupo,
 * que va sin icono y en letra más pequeña, como sus hermanas.
 */
export function EntradaProximamente({ label, icon: Icon, collapsed = false, compacta = false, movil = false }) {
  return (
    <div
      aria-disabled="true"
      data-proximamente=""
      title={`${label} — Próximamente`}
      aria-label={`${label} — Próximamente`}
      className={movil ? cn(FILA_MOVIL, 'text-muted-foreground/50 cursor-not-allowed select-none', compacta && 'pl-11') : cn(
        'relative flex items-center text-muted-foreground/50 cursor-not-allowed select-none',
        compacta ? 'gap-2 px-3 py-1.5 rounded-lg text-xs' : 'rounded-md text-sm',
        !compacta && (collapsed ? 'justify-center h-9' : 'gap-2.5 px-3 py-1.5'),
      )}
    >
      {!compacta && Icon && <Icon size={16} weight="regular" />}
      {!collapsed && (
        <>
          <span className="truncate">{label}</span>
          <span className="ml-auto text-[11px] bg-muted/60 text-tenue px-1.5 py-0.5 rounded">Próximamente</span>
        </>
      )}
    </div>
  );
}

// Mapa de nombres Phosphor → componente, para externalPanels (CRM-155).
const EXTERNAL_ICONS = {
  Globe, CreditCard, ChartLineUp, ShoppingBag, ChatCircleText, Envelope, Headset,
  PlugsConnected, Robot, Sparkle, Coins, Receipt, Calculator, BookOpen, FilePdf,
};

function externalIconFor(name) {
  return EXTERNAL_ICONS[name] || Globe;
}

function ExternalPanelItem({ panel, collapsed, onClick, movil = false }) {
  const Icon = externalIconFor(panel.icon);
  const opensInTab = panel.open_in === 'tab';

  if (opensInTab) {
    return (
      <a
        href={panel.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        title={collapsed ? panel.label : undefined}
        aria-label={collapsed ? panel.label : panel.label}
        className={movil ? FILA_MOVIL : cn(
          'relative flex items-center rounded-md text-sm transition-all text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
          collapsed ? 'justify-center h-9' : 'gap-2.5 px-2.5 h-8',
        )}
      >
        <Icon size={16} weight="regular" className={movil ? 'text-tenue' : undefined} />
        {!collapsed && (
          <>
            <span className="truncate">{panel.label}</span>
            <ArrowSquareOut size={11} className="ml-auto text-muted-foreground/60 flex-shrink-0" />
          </>
        )}
      </a>
    );
  }

  return (
    <NavLink
      to={`/external/${panel.id}`}
      onClick={onClick}
      title={collapsed ? panel.label : undefined}
      aria-label={collapsed ? panel.label : undefined}
      className={({ isActive }) => movil ? cn(FILA_MOVIL, isActive && 'bg-muted') :
        cn(
          'relative flex items-center rounded-md text-sm transition-all',
          collapsed ? 'justify-center h-9' : 'gap-2.5 px-2.5 h-8',
          isActive
            ? 'bg-primary/10 text-primary font-bold shadow-sm'
            : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && !collapsed && (
            <span aria-hidden="true" className="hidden" />
          )}
          <Icon size={16} weight="regular" className={isActive && !movil ? 'text-foreground' : 'text-tenue'} />
          {!collapsed && <span className="truncate">{panel.label}</span>}
        </>
      )}
    </NavLink>
  );
}

/**
 * Los subtitulos del menu, de momento solo en /testeo.
 *
 * Diego, 14/09: «cambiaste todo de las interfaces, eso se queda en testeo».
 * Tenia razon: el despliegue de hoy metio 13 subtitulos nuevos en produccion
 * sin que nadie los hubiera aprobado, y el menu es lo primero que ve todo el
 * equipo cada mañana. Un cambio asi se enseña antes, no se cuela dentro de un
 * despliegue que iba de facturacion.
 *
 * No se BORRAN --son de Fabian y estan bien--: se quedan visibles en testeo
 * hasta que Diego los vea y diga. Quitar la bandera es una linea.
 */
// Rediseño #1441: una línea por entrada, para que el menú se lea de un vistazo. El
// subtítulo sigue declarado en cada entrada (lo usa el buscador Ctrl K).
const MOSTRAR_SUBTITULOS = false;

// Móvil (#1441): las entradas del «Más» son filas de 44 px a todo el ancho, para
// el dedo; el nombre en letra normal y el icono apagado. La cuenta, en gris y sin
// pastilla, como un número más de la fila.
// PC (#1441): filas de 32 px, letra de 14 y peso 500; el icono, apagado. La elegida,
// en blanco con su borde, como una hoja encima del menú. La cuenta, un número azul.
const ITEM_PC = 'relative flex items-center rounded-md text-sm font-medium transition-colors';
const ITEM_PC_ABIERTO = 'gap-[9px] px-2 h-8';
const ITEM_PC_ON = 'bg-lienzo text-foreground shadow-sm ring-1 ring-border';
const ITEM_PC_OFF = 'text-muted-foreground hover:bg-lienzo/70 hover:text-foreground';
// La cuenta, tenue; en azul cuando pide hacer algo (Hoy, WhatsApp sin leer, consultas por contestar).
const CUENTA_PC = 'ml-auto text-xs font-semibold tabular-nums text-primary';
const CUENTA_PC_TENUE = 'ml-auto text-xs font-medium tabular-nums text-tenue';
const FILA_MOVIL = 'relative flex items-center gap-3 h-11 px-4 text-sm font-medium text-foreground transition-colors active:bg-muted';
const CUENTA_MOVIL = 'ml-auto text-sm font-normal tabular-nums text-tenue';

// Exportada para la prueba del menú (#226): una entrada marcada no puede ser un enlace.
export function NavItem({ to, href, icon: Icon, label, detail, badge, cuentaDeAccion = false, activa, labelOverrides, onClick, collapsed, featured, comingSoon: marcadaProximamente, movil = false, flecha = false }) {
  const displayLabel = applyLabel(label, labelOverrides);
  const location = useLocation();
  // La marca del propio menú (`comingSoon: true`) o la lista de la beta. Antes
  // solo contaba la beta, y Google Ads, marcada, seguía siendo un enlace (#226).
  const comingSoon = !href && (marcadaProximamente || !isBetaAllowed(to));
  if (comingSoon) {
    return <EntradaProximamente label={displayLabel} icon={Icon} collapsed={collapsed} movil={movil} />;
  }
  if (href) {
    const hrefPath = href.replace(/\/$/, '');
    const isActive = typeof window !== 'undefined'
      ? window.location.pathname === hrefPath
        || window.location.pathname.startsWith(`${hrefPath}/`)
        || (hrefPath === '/testeo2/prospectos' && (window.location.pathname === '/testeo2' || window.location.pathname === '/testeo2/'))
      : location.pathname === to;
    return (
      <a
        href={href}
        target={href.startsWith('http') ? '_blank' : undefined}
        rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
        onClick={onClick}
        title={collapsed ? displayLabel : undefined}
        aria-label={collapsed ? displayLabel : undefined}
        className={movil ? cn(FILA_MOVIL, isActive && 'bg-muted') : cn(
          ITEM_PC,
          collapsed
            ? 'justify-center h-9'
            : ITEM_PC_ABIERTO,
          isActive
            ? featured
              ? 'bg-primary text-primary-foreground font-bold shadow-sm'
              : ITEM_PC_ON
            : featured
              ? 'border border-primary/20 bg-primary/5 text-primary font-bold hover:bg-primary/10'
              : ITEM_PC_OFF
        )}
      >
        {isActive && !collapsed && (
          <span
            aria-hidden="true"
            className="hidden"
          />
        )}
        <span className="relative">
          <Icon size={16} weight="regular" className={isActive && !movil ? 'text-foreground' : 'text-tenue'} />
          {collapsed && badge && (
            <span className="absolute -top-1 -right-1.5 min-w-[14px] h-3.5 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
              {badge > 9 ? '9+' : badge}
            </span>
          )}
        </span>
        {!collapsed && (
          <span className="min-w-0 flex-1">
            <span className="block truncate">{displayLabel}</span>
            {/* Que hay dentro, en pequeño. Es lo que pide el diseño: el nombre
                de una pantalla no dice si es la que buscas —«Captacion» puede
                ser cuatro cosas—, y la segunda linea lo resuelve sin abrir. */}
            {MOSTRAR_SUBTITULOS && detail && (
              <span className="block truncate text-xs leading-tight opacity-70">{detail}</span>
            )}
          </span>
        )}
        {!collapsed && badge && (
          <span className={movil ? CUENTA_MOVIL : CUENTA_PC}>
            {badge}
          </span>
        )}
      </a>
    );
  }
  // Las entradas del menú corto (#1441) dicen ellas si están encendidas (`activa`):
  // una entrada recoge varias pantallas y el router solo sabe de una. Sin `activa`,
  // como siempre: la ruta exacta o lo que cuelga de ella (`hayRutaMasConcreta`).
  const pintar = (isActive) => (
    <>
      <span className="relative">
        <Icon size={16} weight="regular" className={isActive && !movil ? 'text-foreground' : 'text-tenue'} />
        {collapsed && badge && (
          <span className="absolute -top-1 -right-1.5 min-w-[14px] h-3.5 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </span>
      {!collapsed && (
        <span className="min-w-0 flex-1">
          <span className="block truncate">{displayLabel}</span>
          {/* Que hay dentro, en pequeño. Es lo que pide el diseño: el nombre
              de una pantalla no dice si es la que buscas —«Captacion» puede
              ser cuatro cosas—, y la segunda linea lo resuelve sin abrir. */}
          {MOSTRAR_SUBTITULOS && detail && (
            <span className="block truncate text-xs leading-tight opacity-70">{detail}</span>
          )}
        </span>
      )}
      {!collapsed && badge && (
        <span className={movil ? CUENTA_MOVIL : cuentaDeAccion ? CUENTA_PC : CUENTA_PC_TENUE}>
          {badge}
        </span>
      )}
      {/* En el «Más» (#1441): «›» si la entrada lleva pestañas dentro y no tiene cuenta. */}
      {movil && flecha && !badge && (
        <CaretRight size={16} weight="regular" aria-hidden="true" className="ml-auto flex-shrink-0 text-tenue" />
      )}
    </>
  );
  const clases = (isActive) => (movil ? cn(FILA_MOVIL, isActive && 'bg-muted') : cn(
    ITEM_PC,
    collapsed ? 'justify-center h-9' : ITEM_PC_ABIERTO,
    isActive
      ? featured ? 'bg-primary text-primary-foreground font-bold shadow-sm' : ITEM_PC_ON
      : featured ? 'border border-primary/20 bg-primary/5 text-primary font-bold hover:bg-primary/10' : ITEM_PC_OFF,
  ));
  if (activa !== undefined) {
    return (
      <Link
        to={to}
        aria-current={activa ? 'page' : undefined}
        onClick={onClick}
        title={collapsed ? displayLabel : undefined}
        aria-label={collapsed ? displayLabel : undefined}
        className={clases(activa)}
      >
        {pintar(activa)}
      </Link>
    );
  }
  return (
    <NavLink
      to={to}
      // Exacta solo cuando otra entrada del menú cubre esta ruta mejor. Ver
      // `hayRutaMasConcreta`: es lo que impedía que Conectores se encendiera.
      end={to === '/' || hayRutaMasConcreta(location.pathname, to)}
      onClick={onClick}
      title={collapsed ? displayLabel : undefined}
      aria-label={collapsed ? displayLabel : undefined}
      className={({ isActive }) => clases(isActive)}
    >
      {({ isActive }) => pintar(isActive)}
    </NavLink>
  );
}


export default function Sidebar({ onNavigate, collapsed = false, onToggleCollapsed, movil = false }) {
  const navigate = useNavigate();
  const { user, logout, view } = useAuth();
  // El valor real del servidor (#1278): esto sí es lo que se pinta.
  const certifexPanel = useCertifexPanel();
  // Lo que se ha quitado del menú en «Mi vista» y lo que quita el rol (#1420).
  const escondidas = view?.rutas_escondidas;
  const { activeProject, switchProject, projects, activeIssuer, switchIssuer } = useProjectContext();
  const { theme, toggleTheme } = useTheme();
  const [configOpen, setConfigOpen] = useState(false);
  // «Ayuda y manual» en el «Más» del móvil (#1441): cerrada al abrir el «Más».
  const [ayudaAbierta, setAyudaAbierta] = useState(false);
  const [cuentaAbierta, setCuentaAbierta] = useState(false);
  // Los atajos del proyecto (CRM#1441, QA ronda 5): en el PC, el rayo del pie; en el
  // «Más» del móvil, una fila que los despliega. Ya no flotan sobre la pantalla.
  const { atajos, ejecutar: ejecutarAtajo } = useAtajos();
  const [atajosAbiertos, setAtajosAbiertos] = useState(false);
  const cuentaAvisos = useCuentaDelMenu('avisos') || 0;
  // El recorrido del menú (#928), solo en el menú que se ve: en el PC, el fijo;
  // en el móvil, el del cajón (`onNavigate`). El fijo sigue montado (oculto)
  // en el móvil, y su recorrido se abriría sobre nada.
  const esPC = useEsPC();
  const conRecorrido = !collapsed && (onNavigate ? !esPC : esPC);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [userMenuPos, setUserMenuPos] = useState(null);
  const [userMenuView, setUserMenuView] = useState('main'); // 'main' | 'hide-dock'
  const [dockHidden, setDockHidden] = useState(() => isFloatingDockHidden());
  const [newLeadsBadge, setNewLeadsBadge] = useState(0);
  // Los campus de «Todos» o de la empresa de arriba, para el contador (#218).
  const idsDelAmbito = useIdsDelAmbito();
  const idsDelAmbitoCsv = idsDelAmbito.join(',');
  const [spamReportsBadge, setSpamReportsBadge] = useState(0);
  const [msgUnreadBadge, setMsgUnreadBadge] = useState(0);
  const { can } = usePermission();
  // Para los contadores: un sí o un no, no la función `can`, que es nueva en
  // cada render y, en las dependencias de un efecto, lo relanzaría sin parar.
  const veProspectosNuevos = can('leads.view');
  const veReportesDeSpam = can('leads.spam');
  const usaMensajes = can('mensajes.usar');
  // Consultas de alumnos por contestar (Diego, 24/11: «si alguien escribe, que salga
  // el aviso donde dice Consultas, no solo en la campana»). La tutora, las suyas;
  // administración, las de sus campus.
  const atiendeConsultas = can('consultas.atender');
  const veConsultas = can('consultas.view');
  const [consultasBadge, setConsultasBadge] = useState(0);

  // Las entradas que ve esta persona y cuál está encendida (#1441). Una entrada
  // recoge varias pantallas: se enciende en cualquiera de ellas.
  const location = useLocation();
  const soloColab = esSoloColaboraciones(user);
  const ctxMenu = { user, can, modules: activeProject?.modules, projectType: tipoDelMenu(activeProject?.type), soloColab, escondidas };
  // El menú con el valor real del servidor (#1278): esto sí es lo que se pinta.
  const navSections = useMemo(() => construirNavSections(certifexPanel), [certifexPanel]);
  const entradasMenu = entradasDelMenu(ctxMenu, navSections);
  const entradaEncendida = entradaDeLaRuta(location.pathname, entradasMenu);
  const bloqueEncendido = entradaEncendida?.seccion.label;
  // Con pocas pantallas (los tutores redactores), el menú las enseña todas ya abiertas.
  const todoALaVista = entradasMenu.reduce((t, e) => t + e.paginas.length, 0) <= PANTALLAS_A_LA_VISTA;
  const { fijadas, alternar: alternarFijada } = useMenuFijado();

  // Qué bloques están abiertos. Persistido en localStorage. Por defecto, todos
  // menos los que arrancan plegados (Captación, Más, Testeo); el de la ruta
  // activa, siempre abierto.
  const SECTIONS_KEY = 'crm-sidebar-sections-v2';
  const [openSections, setOpenSections] = useState(() => {
    const out = {};
    for (const s of navSections) out[s.label] = !BLOQUES_PLEGADOS.includes(s.label) || s.label === bloqueEncendido;
    try {
      const stored = localStorage.getItem(SECTIONS_KEY);
      if (stored) return { ...out, ...JSON.parse(stored), ...(bloqueEncendido ? { [bloqueEncendido]: true } : {}) };
    } catch { /* ignore */ }
    return out;
  });
  // Al navegar, abrir el bloque de la nueva ruta si estaba plegado.
  useEffect(() => {
    if (!bloqueEncendido) return;
    setOpenSections((prev) => (prev[bloqueEncendido] ? prev : { ...prev, [bloqueEncendido]: true }));
  }, [bloqueEncendido]);
  function toggleSection(label) {
    setOpenSections((prev) => {
      const next = { ...prev, [label]: !prev[label] };
      try { localStorage.setItem(SECTIONS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }

  // Reset al cerrar el menu
  useEffect(() => { if (!userMenuOpen) setUserMenuView('main'); }, [userMenuOpen]);

  function showDock() {
    setFloatingDockHidden(false);
    setDockHidden(false);
    setUserMenuOpen(false);
    toast({ title: 'Herramientas restauradas' });
  }
  function hideDockSession() {
    setFloatingDockHidden(true, 'session');
    setDockHidden(true);
    setUserMenuOpen(false);
    toast({
      title: 'Herramientas ocultas',
      description: 'Volverán a aparecer al recargar. Puedes restaurarlas desde el icono de la esquina o tu menú de avatar.',
      duration: 6000,
    });
  }
  function hideDockPersist() {
    setFloatingDockHidden(true, 'persist');
    setDockHidden(true);
    setUserMenuOpen(false);
    toast({
      title: 'Herramientas ocultas',
      description: 'Quedarán ocultas hasta que las restaures desde el icono de la esquina o tu menú de avatar.',
      duration: 6000,
    });
  }
  const userBtnRef = useRef(null);
  const userMenuRef = useRef(null);


  // User menu: posicionamiento + click fuera
  useEffect(() => {
    if (!userMenuOpen || !userBtnRef.current) return;
    function compute() {
      const rect = userBtnRef.current.getBoundingClientRect();
      // Anclado al boton del avatar; el ancho lo decide el contenido (w-max)
      // pero garantizamos un minimo del ancho del trigger.
      setUserMenuPos({
        bottom: window.innerHeight - rect.top + 8,
        left: rect.left,
        minWidth: rect.width,
      });
    }
    compute();
    function onDocClick(e) {
      if (userBtnRef.current?.contains(e.target)) return;
      if (userMenuRef.current?.contains(e.target)) return;
      setUserMenuOpen(false);
    }
    function onKey(e) { if (e.key === 'Escape') setUserMenuOpen(false); }
    window.addEventListener('resize', compute);
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', compute);
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [userMenuOpen]);

  // Cerrar el menu al cambiar de ruta (reusa `location` declarado más arriba).
  useEffect(() => { setUserMenuOpen(false); }, [location.pathname]);

  useEffect(() => {
    // El tutor tampoco: no ve prospectos y el servidor se los niega (#187). Y quien
    // no tiene «Ver prospectos», tampoco: el servidor se lo niega (#631).
    if (!activeProject?.id || !veProspectosNuevos || soloEsColaborador(user) || soloEsTutor(user)) return;
    let cancelled = false;
    let interval = null;

    async function fetchBadge() {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        // -1 = «Todos» o una empresa: cuenta los nuevos de sus campus. Sin
        // campus el servidor lo rechaza (`projectId o projectIds requerido`),
        // y así fallaba con 400 cada 5 minutos (#218, /testeo 05/11).
        const ambito = activeProject.id > 0
          ? `projectId=${activeProject.id}&`
          : (idsDelAmbitoCsv ? `projectIds=${idsDelAmbitoCsv}&` : null);
        if (ambito === null) return;
        const res = await client.get(`/leads?${ambito}status=nuevo&limit=1`);
        if (!cancelled && res.success) setNewLeadsBadge(res.pagination?.total || 0);
      } catch {}
    }
    function start() {
      stop();
      fetchBadge();
      // 5 min: badge no requiere precision tiempo-real; al volver a la pestaña refrescamos via visibilitychange.
      interval = setInterval(fetchBadge, 5 * 60 * 1000);
    }
    function stop() {
      if (interval) { clearInterval(interval); interval = null; }
    }
    function onVisibilityChange() {
      if (document.hidden) stop();
      else start();
    }

    if (typeof document === 'undefined' || !document.hidden) start();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    return () => {
      cancelled = true;
      stop();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [activeProject?.id, user, veProspectosNuevos, idsDelAmbitoCsv]);

  // Contador de Consultas: las pendientes (esperan respuesta). Cada 2 minutos y al
  // volver a la pestaña, como el de prospectos nuevos.
  useEffect(() => {
    if (!user || (!atiendeConsultas && !veConsultas)) { setConsultasBadge(0); return undefined; }
    let cancelled = false;
    let interval = null;
    async function contar() {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        let url = '/consultas/mias?estado=pendientes';
        if (!atiendeConsultas) {
          const p = new URLSearchParams({ estado: 'pendientes' });
          if (activeProject?.id > 0) p.set('projectId', String(activeProject.id));
          url = `/consultas?${p.toString()}`;
        }
        const res = await client.get(url);
        const d = res?.data;
        if (!cancelled && res?.success) setConsultasBadge(Number(d?.total ?? d?.consultas?.length ?? 0) || 0);
      } catch { /* sin contador, el menú sigue */ }
    }
    function start() { stop(); contar(); interval = setInterval(contar, 2 * 60 * 1000); }
    function stop() { if (interval) { clearInterval(interval); interval = null; } }
    function alVolver() { if (document.hidden) stop(); else start(); }
    if (typeof document === 'undefined' || !document.hidden) start();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', alVolver);
    return () => {
      cancelled = true;
      stop();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', alVolver);
    };
  }, [user, atiendeConsultas, veConsultas, activeProject?.id]);

  // Badge de reportes de spam pendientes: quien puede verlos (`leads.spam`), por
  // permiso y no por rol (#423, #631).
  useEffect(() => {
    if (!veReportesDeSpam) return;
    let cancelled = false;
    async function fetchSpamCount() {
      try {
        const res = await client.get('/leads/spam-reports/count');
        if (!cancelled && res.success) setSpamReportsBadge(res.data?.count || 0);
      } catch {}
    }
    fetchSpamCount();
    const interval = setInterval(fetchSpamCount, 60000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [veReportesDeSpam]);

  // Badge de mensajes no leidos: solo a quien puede usar Mensajes. A quien se lo
  // han quitado (la tutora de prueba de /testeo) el servidor le daba un 403 en
  // cada página (#188).
  useEffect(() => {
    if (soloEsColaborador(user) || !usaMensajes) return;
    let cancelled = false;
    async function fetchMsgCount() {
      try {
        const res = await client.get('/mensajes/conversations/unread-count');
        if (!cancelled && res.success) setMsgUnreadBadge(res.data?.count || 0);
      } catch {}
    }
    fetchMsgCount();
    const interval = setInterval(fetchMsgCount, 30000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [user, usaMensajes]);

  // Las cuentas de arriba (#1441), las mismas que en la barra de abajo del móvil
  // (`cuentasDelMenu`). Hoy: lo que queda en «Todo», que publica la propia cola al
  // cargarse (no se pide otra vez). WhatsApp: los chats por contestar (sin leer y
  // con lo último del cliente); los cuenta el menú del PC, que siempre está montado
  // (también en el móvil, escondido), y solo si esa persona tiene el chat.
  const hoyBadge = useCuentaDelMenu('hoy') || 0;
  const waBadge = useCuentaDelMenu('whatsapp') || 0;
  const veChats = entradasMenu.some((e) => e.paginas.some((p) => p.to === '/whatsapp/chat'));
  const idProyecto = activeProject?.id;
  useEffect(() => {
    if (movil) return undefined;
    if (!veChats) { publicarCuenta('whatsapp', null); return undefined; }
    let cancelled = false;
    let interval = null;
    async function contar() {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await client.get(`/whatsapp/chats${idProyecto > 0 ? `?projectId=${idProyecto}` : ''}`);
        if (!cancelled && res?.success && Array.isArray(res.data)) {
          publicarCuenta('whatsapp', res.data.filter((c) => Number(c?.no_leidos) > 0 && c?.ultimo_direccion !== 'saliente').length);
        }
      } catch { /* sin cuenta, el menú sigue */ }
    }
    function start() { stop(); contar(); interval = setInterval(contar, 2 * 60 * 1000); }
    function stop() { if (interval) { clearInterval(interval); interval = null; } }
    function alVolver() { if (document.hidden) stop(); else start(); }
    if (typeof document === 'undefined' || !document.hidden) start();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', alVolver);
    return () => {
      cancelled = true;
      stop();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', alVolver);
    };
  }, [movil, veChats, idProyecto]);

  // La rueda del pie (#1441): los Ajustes que ve esa persona, en una lista que se
  // abre hacia arriba. En el «Más» del móvil son un bloque más.
  const entradasDeAjustes = entradasMenu.filter((e) => e.seccion.label === BLOQUE_EN_LA_RUEDA);
  const [ajustesOpen, setAjustesOpen] = useState(false);
  const [ajustesPos, setAjustesPos] = useState(null);
  const ajustesBtnRef = useRef(null);
  const ajustesMenuRef = useRef(null);
  useEffect(() => {
    if (!ajustesOpen || !ajustesBtnRef.current) return undefined;
    const rect = ajustesBtnRef.current.getBoundingClientRect();
    setAjustesPos({ bottom: window.innerHeight - rect.top + 8, left: Math.max(8, rect.left - 180) });
    function fuera(e) {
      if (ajustesBtnRef.current?.contains(e.target) || ajustesMenuRef.current?.contains(e.target)) return;
      setAjustesOpen(false);
    }
    function tecla(e) { if (e.key === 'Escape') setAjustesOpen(false); }
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [ajustesOpen]);
  useEffect(() => { setAjustesOpen(false); }, [location.pathname]);

  const initials =user?.nombre?.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2) || '??';

  // Quien lleva las colaboraciones no es una gestora: se la llama por su trabajo,
  // que es dar de alta profesores y ajustarles el porcentaje.
  const rolLabel = user?.gestor_colaboraciones
    ? 'Colaboraciones'
    : ({ superadmin: 'Superadmin', admin: 'Admin', gestor: 'Gestor', lider_equipo: 'Líder de equipo', soporte: 'Soporte', tutor: 'Tutor', colaborador: 'Colaborador', tutor_redactor: 'Tutor redactor' }[user?.role] || '');

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  // Las secciones y sus entradas, ya filtradas por permisos: las mismas en el menú
  // del PC y en el «Más» del móvil, para que nadie vea en uno lo que no puede abrir.
  // Cada entrada es UNA fila (#1441): lo que recoge son pestañas dentro de su
  // página (`pestanasDeLaRuta`), no hijas que se despliegan en el menú.
  const cuentaDeLaEntrada = ({ item, paginas }) => {
    const rutas = paginas.map((p) => p.to);
    if (item.label === 'Hoy' && rutas.includes('/')) return { n: hoyBadge, accion: true };
    if (item.sinPestanas && rutas.some((r) => r?.startsWith('/whatsapp'))) return { n: waBadge, accion: true };
    if (rutas.includes('/prospectos')) return { n: newLeadsBadge, accion: false };
    if (rutas.includes('/consultas')) return { n: consultasBadge, accion: true };
    const avisos = (rutas.includes('/notificaciones') ? spamReportsBadge : 0) + (rutas.includes('/mensajes') ? msgUnreadBadge : 0);
    if (avisos) return { n: avisos, accion: false };
    return { n: 0, accion: false };
  };
  const pintarEntrada = (e, { flecha = false, cuenta } = {}) => {
    const { n, accion } = cuenta !== undefined ? { n: cuenta, accion: false } : cuentaDeLaEntrada(e);
    const destino = destinoDeLaEntrada(e.paginas);
    // Una entrada de una sola pantalla que lleva a otra compilación (Testeo).
    const unica = !e.item.children ? e.item : null;
    const fila = (
      <NavItem
        key={`${e.seccion.label}›${e.item.label}`}
        to={destino}
        href={unica?.href}
        icon={e.item.icon || e.paginas[0]?.icon}
        label={nombreDeLaEntrada(e)}
        detail={unica?.detail}
        featured={unica?.featured}
        comingSoon={unica?.comingSoon}
        badge={n > 0 ? n : undefined}
        cuentaDeAccion={accion}
        activa={unica?.href ? undefined : entradaEncendida === e}
        labelOverrides={activeProject?.sidebar_labels}
        onClick={onNavigate}
        collapsed={collapsed}
        movil={movil}
        flecha={flecha}
      />
    );
    // En el PC, abierto: la flecha con sus pantallas o la chincheta (MenuFijado.jsx).
    if (movil || collapsed) return fila;
    return (
      <FilaDelMenu
        key={`${e.seccion.label}›${e.item.label}`}
        entrada={e}
        pathname={location.pathname}
        fijadas={fijadas}
        alternar={alternarFijada}
        abiertaDeSerie={todoALaVista}
        onNavigate={onNavigate}
      >
        {fila}
      </FilaDelMenu>
    );
  };

  // Los bloques que se pintan, cada uno con sus entradas. En el PC, Ajustes va en la
  // rueda del pie y Avisos y ayuda son la campana y el «?»; plegado el menú, la
  // campana y el «?» no están, así que Avisos y ayuda sigue en la lista.
  const bloquesAPintar = navSections
    .map((section) => ({ section, entradas: entradasMenu.filter((e) => e.seccion === section) }))
    .filter(({ section, entradas }) => entradas.length > 0
      && (movil || section.label !== BLOQUE_EN_LA_RUEDA)
      && (movil || collapsed || section.label !== BLOQUE_FUERA_DEL_PC));
  // Con pocas entradas (la gestora: Prospectos, Ventas, Clientes y Cobros), los
  // bloques sobran: van juntas bajo «Registros». Es por número, no por rol.
  const FIJOS = [BLOQUE_SIN_ROTULO, BLOQUE_EN_LA_RUEDA, BLOQUE_FUERA_DEL_PC];
  const registrables = bloquesAPintar.filter((b) => !FIJOS.includes(b.section.label));
  const enRegistros = registrables.length > 1
    && registrables.reduce((t, b) => t + b.entradas.length, 0) <= MAXIMO_PARA_REGISTROS;

  // Cada bloque conserva su anclaje del recorrido (#928, CRM#1012), también dentro
  // de «Registros». Los que señala el recorrido del menú van escritos tal cual en el
  // `data-recorrido` (la prueba de anclajes los busca en el código); el resto, con la
  // misma regla (`anclaDelBloque`).

  const pintarBloque = ({ section, entradas }, sIdx, { sinRotulo = false, nombre } = {}) => {
    const sectionLabel = nombre || applyLabel(nombreDeSeccion(section, user), activeProject?.sidebar_labels);
    // Móvil: cada bloque, un grupo con su nombre y todas sus entradas a la vista
    // (no se pliega: en el dedo, abrir y cerrar bloques es un paso de más).
    if (movil) {
      return (
        <div key={section.label} className="border-b border-border py-2" data-recorrido={anclaDelBloque(section.label)}>
          <p className="px-4 pb-0.5 pt-2 text-xs font-medium leading-[1.45] text-tenue">{sectionLabel}</p>
          {entradas.map(pintarEntrada)}
        </div>
      );
    }
    // Modo colapsado (sidebar mini): solo iconos, separados por una raya y el
    // icono del bloque, que al pasar por encima da su nombre.
    if (collapsed) {
      const SectionIcon = section.icon;
      return (
        // Plegado también lleva su anclaje: el recorrido general (CRM#1012) lo señala.
        <div key={section.label} className="space-y-1" data-recorrido={anclaDelBloque(section.label)}>
          {sIdx > 0 && <div className="mx-2 mt-2 border-t border-border" aria-hidden="true" />}
          {SectionIcon && sIdx > 0 && (
            <div className="flex h-6 items-center justify-center text-muted-foreground/50" title={sectionLabel}>
              <SectionIcon size={16} weight="regular" />
            </div>
          )}
          {entradas.map(pintarEntrada)}
        </div>
      );
    }
    if (sinRotulo) {
      return (
        <div key={section.label} className="space-y-0.5" data-recorrido={section.label === 'Hoy' ? 'menu-hoy' : anclaDelBloque(section.label)}>
          {entradas.map(pintarEntrada)}
        </div>
      );
    }
    const isOpen = !!openSections[section.label];
    return (
      <div
        key={section.label}
        className="space-y-0.5"
        data-recorrido={section.label === 'Comercial' ? 'menu-comercial'
          : section.label === 'Alumnos y campus' ? 'menu-alumnos-y-campus'
            : section.label === 'Dinero' ? 'menu-dinero'
              : section.label === 'Más' ? 'menu-mas'
                : anclaDelBloque(section.label)}
      >
        <button
          type="button"
          onClick={() => toggleSection(section.label)}
          aria-expanded={isOpen}
          className="group flex w-full select-none items-center gap-1.5 rounded-md px-2 pb-1 pt-3.5 text-xs font-medium text-tenue transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CaretDown size={16} className={cn('shrink-0 transition-transform duration-150', !isOpen && '-rotate-90')} />
          <span className="truncate">{sectionLabel}</span>
          {/* Plegado, cuántas entradas guarda: se sabe qué hay sin abrirlo. */}
          {!isOpen && <span className="ml-auto tabular-nums">{entradas.length}</span>}
        </button>
        {isOpen && entradas.map(pintarEntrada)}
      </div>
    );
  };

  // El «Más» del móvil (#1441), como en la propuesta: no repite lo que está en la
  // barra de abajo (Hoy, WhatsApp, Prospectos; Buscar es un botón), abre con «Mi
  // trabajo» —lo de cada día que queda y los registros que esa persona ve— y
  // detrás van los demás bloques, con su nombre, para quien los tenga. «Avisos y
  // ayuda» y la «Mi cuenta» de Ajustes pasan a «Cuenta». Ninguna entrada se pierde:
  // lo que no está aquí está en la barra.
  const enLaBarra = (e) => {
    const destino = destinoDeLaEntrada(e.paginas);
    return destino === '/' || destino === '/prospectos'
      || (!!e.item.sinPestanas && e.paginas.some((p) => p.to === '/whatsapp/chat'));
  };
  // «›»: la entrada lleva pestañas dentro (más de una pantalla que se abre).
  const tienePestanasDentro = (e) => !!e.item.children && !e.item.sinPestanas
    && e.paginas.filter((p) => p.to && !p.href && !p.comingSoon).length > 1;
  const filaDelMas = (e) => pintarEntrada(e, { flecha: tienePestanasDentro(e) });
  const entradaMiCuenta = entradasMenu.find((e) => e.seccion.label === BLOQUE_EN_LA_RUEDA && e.item.label === 'Mi cuenta');
  const entradaAvisos = entradasMenu.find((e) => e.seccion.label === BLOQUE_FUERA_DEL_PC && e.item.label === 'Avisos');
  const deLaRueda = entradasMenu.filter((e) => e.seccion.label === BLOQUE_EN_LA_RUEDA && e !== entradaMiCuenta && !enLaBarra(e));
  const GRUPO_MAS = 'border-b border-border py-2';
  const ROTULO_MAS = 'px-4 pb-0.5 pt-2 text-xs font-medium leading-[1.45] text-tenue';
  const gruposDelMas = () => {
    const delBloque = (b) => b.entradas.filter((e) => !enLaBarra(e) && e !== entradaMiCuenta);
    const hoy = bloquesAPintar.find((b) => b.section.label === BLOQUE_SIN_ROTULO);
    // Con «Registros» (pocas entradas) van todas a «Mi trabajo»; si no, solo Comercial.
    // Como en la propuesta: Ventas y Clientes (Comercial) y Cobros (Dinero) primero; el resto, detrás.
    const PRIMERO = ['Comercial', 'Dinero'];
    const deTrabajo = enRegistros
      ? [...registrables.filter((b) => PRIMERO.includes(b.section.label)), ...registrables.filter((b) => !PRIMERO.includes(b.section.label))]
      : registrables.filter((b) => b.section.label === 'Comercial');
    // Ajustes (lo de la rueda del PC) va dentro de «Mi cuenta y preferencias», en «Cuenta».
    const resto = bloquesAPintar.filter((b) => b !== hoy && !deTrabajo.includes(b)
      && b.section.label !== BLOQUE_FUERA_DEL_PC && b.section.label !== BLOQUE_EN_LA_RUEDA);
    // Cada bloque, en su caja con su anclaje: el recorrido del menú (#928) y el
    // general (CRM#1012) siguen encontrando «Hoy», «Comercial» o «Dinero».
    const cajas = [hoy, ...deTrabajo].filter(Boolean)
      .map((b) => ({ b, entradas: delBloque(b) }))
      .filter(({ entradas }) => entradas.length > 0);
    return (
      <>
        {cajas.length > 0 && (
          <div className={GRUPO_MAS} role="group" aria-labelledby="mas-mi-trabajo">
            <p id="mas-mi-trabajo" className={ROTULO_MAS}>Mi trabajo</p>
            {cajas.map(({ b, entradas }) => (
              <div key={b.section.label} data-recorrido={b === hoy ? 'menu-hoy' : anclaDelBloque(b.section.label)}>
                {entradas.map(filaDelMas)}
              </div>
            ))}
          </div>
        )}
        {resto.map((b) => {
          const entradas = delBloque(b);
          if (entradas.length === 0) return null;
          return (
            <div key={b.section.label} className={GRUPO_MAS} data-recorrido={anclaDelBloque(b.section.label)}>
              <p className={ROTULO_MAS}>{applyLabel(nombreDeSeccion(b.section, user), activeProject?.sidebar_labels)}</p>
              {entradas.map(filaDelMas)}
            </div>
          );
        })}
      </>
    );
  };

  // Lo que esta persona ha fijado (Diego, 30/12): lo primero del menú, sin quitarlo de su sitio.
  const loFijado = resolverFijadas(fijadas, entradasMenu);
  const bloqueFijado = loFijado.length > 0 && (
    <div key="fijado" className={movil ? 'border-b border-border py-2' : 'space-y-0.5'} data-testid="menu-fijado">
      {!collapsed && (
        <p className={movil ? 'px-4 pb-0.5 pt-2 text-xs font-medium leading-[1.45] text-tenue' : 'px-2 pb-1 text-xs font-medium text-tenue'}>Fijado</p>
      )}
      {loFijado.map((f) => {
        const nombre = applyLabel(nombreFijada(f), activeProject?.sidebar_labels);
        const fila = (
          <NavItem
            key={f.pagina.to}
            to={f.pagina.irA || f.pagina.to}
            icon={f.pagina.icon || f.entrada.item.icon}
            label={nombre}
            activa={location.pathname === f.pagina.to || location.pathname === f.pagina.irA}
            onClick={onNavigate}
            collapsed={collapsed}
            movil={movil}
          />
        );
        if (collapsed || movil) return fila;
        return (
          <div key={f.pagina.to} className="group/fila relative [&>a]:pr-9">
            {fila}
            <span className="absolute right-1.5 top-1">
              <BotonFijar nombre={nombre} fijada onClick={() => alternarFijada(f.pagina.to)} />
            </span>
          </div>
        );
      })}
    </div>
  );

  const contenidoDelMenu = (
    <>
      {bloqueFijado}
      {(() => {
        if (movil) return gruposDelMas();
        if (!enRegistros) {
          return bloquesAPintar.map((b, i) => pintarBloque(b, i, { sinRotulo: !movil && b.section.label === BLOQUE_SIN_ROTULO }));
        }
        const fijosArriba = bloquesAPintar.filter((b) => b.section.label === BLOQUE_SIN_ROTULO);
        const fijosAbajo = bloquesAPintar.filter((b) => FIJOS.includes(b.section.label) && b.section.label !== BLOQUE_SIN_ROTULO);
        const isOpen = openSections.Registros !== false;
        const todas = registrables.flatMap((b) => b.entradas);
        // Cada bloque de antes, en su caja sin rótulo: así el recorrido sigue
        // encontrando «Comercial» o «Dinero» aunque se lean juntos.
        const cajas = registrables.map((b) => (
          <div key={b.section.label} className={movil ? undefined : 'space-y-0.5'} data-recorrido={anclaDelBloque(b.section.label)}>
            {b.entradas.map(pintarEntrada)}
          </div>
        ));
        return (
          <>
            {fijosArriba.map((b, i) => pintarBloque(b, i, { sinRotulo: !movil }))}
            {movil ? (
              <div className="border-b border-border py-2">
                <p className="px-4 pb-0.5 pt-2 text-xs font-medium leading-[1.45] text-tenue">Registros</p>
                {cajas}
              </div>
            ) : collapsed ? (
              <div className="space-y-1">
                <div className="mx-2 mt-2 border-t border-border" aria-hidden="true" />
                {cajas}
              </div>
            ) : (
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => setOpenSections((prev) => {
                    const next = { ...prev, Registros: !isOpen };
                    try { localStorage.setItem(SECTIONS_KEY, JSON.stringify(next)); } catch { /* ignore */ }
                    return next;
                  })}
                  aria-expanded={isOpen}
                  className="group flex w-full select-none items-center gap-1.5 rounded-md px-2 pb-1 pt-3.5 text-xs font-medium text-tenue transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <CaretDown size={16} className={cn('shrink-0 transition-transform duration-150', !isOpen && '-rotate-90')} />
                  <span className="truncate">Registros</span>
                  {!isOpen && <span className="ml-auto tabular-nums">{todas.length}</span>}
                </button>
                {isOpen && cajas}
              </div>
            )}
            {fijosAbajo.map((b, i) => pintarBloque(b, i + 2))}
          </>
        );
      })()}

      {/* Paneles externos por proyecto (CRM-155) */}
      {Array.isArray(activeProject?.external_panels) && activeProject.external_panels.length > 0 && (
        <div className={movil ? 'border-b border-border py-2' : cn(collapsed ? 'space-y-1' : 'space-y-0.5')}>
          {movil ? (
            <p className="px-4 pb-0.5 pt-2 text-xs font-medium leading-[1.45] text-tenue">Externos</p>
          ) : !collapsed ? (
            <p className="px-2 pb-1 pt-3.5 text-xs font-medium text-tenue">
              Externos
            </p>
          ) : (
            <div className="mx-2 my-1.5 border-t border-border" aria-hidden="true" />
          )}
          {activeProject.external_panels.map((panel) => (
            <ExternalPanelItem
              key={panel.id}
              panel={panel}
              collapsed={collapsed}
              onClick={onNavigate}
              movil={movil}
            />
          ))}
        </div>
      )}
    </>
  );

  // Móvil (#1441): el «Más», a pantalla completa sobre el contenido y con la barra
  // de abajo a la vista. Lleva el selector de proyecto (en el móvil no cabe arriba)
  // y, en «Cuenta», lo que en el PC está en el menú del avatar.
  if (movil) {
    const cerrarY = (hacer) => () => { hacer(); onNavigate?.(); };
    return (
      <aside
        id="menu-mas"
        role="navigation"
        aria-label="Menu principal"
        className="fixed inset-x-0 top-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 flex flex-col bg-card lg:hidden"
      >
        <div className="flex h-14 flex-none items-center gap-2.5 border-b border-border px-4">
          <h2 className="text-base font-semibold">Más</h2>
          <span className="flex-1" />
          <SelectorProyecto chip className="min-w-0 flex-shrink" />
        </div>
        {configOpen && activeProject && (
          <Suspense fallback={null}>
            <ProjectSettingsDialog project={activeProject} onClose={() => setConfigOpen(false)} />
          </Suspense>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {/* En el PC va sobre el menú; aquí, la primera fila: sin ella no se podía llamar desde el móvil. */}
          <Suspense fallback={null}>
            <BotonTelefono claseFila={FILA_MOVIL} onAbrir={onNavigate} />
          </Suspense>
          {contenidoDelMenu}
          <div className="py-2" role="group" aria-labelledby="mas-cuenta">
            <p id="mas-cuenta" className="px-4 pb-0.5 pt-2 text-xs font-medium leading-[1.45] text-tenue">Cuenta</p>
            {/* Avisos (#1441): la entrada de la campana, con lo que hay sin leer. */}
            {entradaAvisos && pintarEntrada(entradaAvisos, { cuenta: cuentaAvisos })}
            {/* «Atajos» (CRM#1441, QA ronda 5): el rayo, que flotaba abajo a la derecha y
                quedaba detrás de la barra de abajo. Lo mismo que en el pie del PC. */}
            {atajos.length > 0 && (
              <>
                <FilaQueDespliega icon={Lightning} label="Atajos" abierta={atajosAbiertos} id="mas-atajos" onClick={() => setAtajosAbiertos((v) => !v)} />
                {atajosAbiertos && (
                  <div id="mas-atajos" role="group" aria-label="Atajos" className="ml-6 border-l border-border">
                    {atajos.map((s) => (
                      <FilaCuenta key={s.id} icon={iconoDelAtajo(s.icon)} label={s.label} onClick={cerrarY(() => ejecutarAtajo(s))} />
                    ))}
                  </div>
                )}
              </>
            )}
            {/* «Ayuda y manual»: los recorridos —antes, la brújula de la cabecera del
                móvil—, el manual, soporte y pedir acceso. */}
            <FilaQueDespliega icon={Question} label="Ayuda y manual" abierta={ayudaAbierta} id="mas-ayuda" onClick={() => setAyudaAbierta((v) => !v)} />
            {ayudaAbierta && (
              <div id="mas-ayuda" className="ml-6 border-l border-border">
                <BotonRecorrido
                  enFilas
                  claseFila={FILA_MOVIL}
                  alElegirDePantalla={() => onNavigate?.()}
                  extraGeneral={conRecorrido ? <VerRecorrido id="menu-bloques" claseFila={FILA_MOVIL} /> : null}
                />
                <FilaCuenta icon={BookOpen} label="Manual del CRM" onClick={cerrarY(() => navigate('/manual'))} />
                <FilaCuenta icon={Headset} label="Soporte" onClick={cerrarY(() => navigate('/soporte'))} />
                <FilaCuenta icon={Key} label="Pedir acceso o permiso" onClick={cerrarY(() => abrirPedirAcceso())} />
              </div>
            )}
            {/* «Mi cuenta y preferencias»: lo del menú del avatar del PC y la «Mi
                cuenta» de Ajustes. */}
            {/* Con el anclaje del bloque Ajustes: sus entradas (Sistema, Conexiones…) van dentro. */}
            <div data-recorrido={anclaDelBloque(BLOQUE_EN_LA_RUEDA)}>
            <FilaQueDespliega icon={GearSix} label="Mi cuenta y preferencias" abierta={cuentaAbierta} id="mas-mi-cuenta" onClick={() => setCuentaAbierta((v) => !v)} />
            {cuentaAbierta && (
              <div id="mas-mi-cuenta" className="ml-6 border-l border-border">
                <FilaCuenta icon={UserCircle} label="Mi cuenta" onClick={cerrarY(() => navigate('/perfil'))} />
                {entradaMiCuenta?.paginas.filter((p) => p.to && p.to !== '/perfil').map((p) => (
                  <NavItem key={p.to} to={p.to} icon={p.icon || Sliders} label={p.label} onClick={onNavigate} movil />
                ))}
                {deLaRueda.map((e) => pintarEntrada(e))}
                {(user?.role === 'admin' || user?.role === 'superadmin' || rolesDe(user).includes('project_manager')) && (
                  <FilaCuenta icon={Gear} label="Configuración del CRM" onClick={cerrarY(() => navigate('/configuracion'))} />
                )}
                {(user?.role === 'admin' || user?.role === 'superadmin') && activeProject && !activeProject.isAll && (
                  <FilaCuenta icon={SlidersHorizontal} label={`Configurar ${activeProject.nombre}`} onClick={() => setConfigOpen(true)} />
                )}
                <FilaCuenta icon={theme === 'dark' ? Sun : Moon} label={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'} onClick={() => toggleTheme()} />
                {location.pathname.startsWith('/manual') && (dockHidden ? (
                  <FilaCuenta icon={Wrench} label="Mostrar flotantes" onClick={showDock} />
                ) : (
                  <>
                    <FilaCuenta icon={Clock} label="Ocultar flotantes esta sesión" onClick={hideDockSession} />
                    <FilaCuenta icon={EyeSlash} label="Ocultar flotantes siempre" onClick={hideDockPersist} />
                  </>
                ))}
                <FilaCuenta icon={SignOut} label="Cerrar sesión" peligro onClick={() => handleLogout()} />
              </div>
            )}
            </div>
            <div className={cn(FILA_MOVIL, 'text-muted-foreground active:bg-transparent')}>
              <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-[11px] font-semibold text-muted-foreground">
                {user?.avatar_url ? (
                  <img src={`${(import.meta.env.BASE_URL || '/crm/').replace(/\/$/, '')}/api/users/${user.id}/avatar`} alt="" width={24} height={24} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                ) : initials}
              </span>
              <span className="truncate">{user?.nombre}{rolLabel ? ` · ${rolLabel}` : ''}</span>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // La rueda (#1441): Conexiones, Reparto de prospectos, Sistema y Mi cuenta. Lleva
  // el anclaje del recorrido del menú (#928) que antes tenía el bloque Configuración.
  const botonAjustes = entradasDeAjustes.length > 0 ? (
    <button
      ref={ajustesBtnRef}
      type="button"
      data-recorrido="menu-ajustes"
      onClick={() => setAjustesOpen((v) => !v)}
      aria-haspopup="menu"
      aria-expanded={ajustesOpen}
      aria-label="Ajustes"
      title="Ajustes"
      className={cn(
        'grid h-6 w-6 place-items-center rounded-md text-tenue transition-colors hover:bg-lienzo hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        (ajustesOpen || entradaEncendida?.seccion.label === BLOQUE_EN_LA_RUEDA) && 'bg-lienzo text-foreground',
      )}
    >
      <Gear size={16} weight="regular" />
    </button>
  ) : null;

  return (
    <aside
      role="navigation"
      aria-label="Menu principal"
      className={cn(
        'bg-lateral h-screen fixed left-0 top-0 flex flex-col z-40 transition-[width] duration-200',
        collapsed ? 'w-16 p-2' : 'w-[248px] px-2.5 py-3'
      )}
    >
      {/* La cabecera (#1441): el proyecto en el que estás, y pulsándolo se cambia; a la
          derecha, plegar el menú. El selector vivía en la barra de arriba y le quitaba
          sitio al título; aquí está siempre en el mismo lugar. «Configurar» el proyecto
          y la versión pasan al menú de tu nombre, abajo. */}
      <div className={cn(collapsed ? 'mb-3 flex flex-col items-center gap-2' : 'flex h-9 items-center gap-1')}>
        {collapsed ? (
          activeIssuer ? (
            <EmpresaAvatar empresa={activeIssuer} size="sm" />
          ) : activeProject && activeProject.id !== -1 ? (
            <ProjectAvatar project={activeProject} size="sm" />
          ) : (
            <div className="w-7 h-7 rounded-md bg-foreground flex items-center justify-center text-background flex-shrink-0">
              <Package size={16} />
            </div>
          )
        ) : (
          <SelectorProyecto lateral className="flex-1" />
        )}
        {onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
            title={collapsed ? 'Expandir (Ctrl+B)' : 'Contraer (Ctrl+B)'}
            className="hidden lg:flex w-7 h-7 rounded-md items-center justify-center text-tenue hover:bg-lienzo hover:text-foreground transition-colors flex-shrink-0"
          >
            {collapsed ? <CaretRight size={16} /> : <SidebarSimple size={16} weight="regular" />}
          </button>
        )}
      </div>

      {/* Buscador (oculto en collapsed; sigue accesible via Ctrl+K). A su lado, la
          campana (#1441): en el PC vive aquí; en el móvil, en la barra de arriba. */}
      {!collapsed && (
        <div className="mb-2.5 mt-1.5 flex items-center gap-1.5">
          <button
            type="button"
            data-recorrido="menu-buscar"
            onClick={() => window.dispatchEvent(new Event('crm:open-palette'))}
            className="min-w-0 flex-1 h-8 px-[9px] rounded-md border border-border bg-lienzo text-tenue hover:text-foreground transition-colors group flex items-center gap-2 text-sm"
            aria-label="Abrir buscador (Cmd+K)"
          >
            <MagnifyingGlass size={16} weight="regular" className="flex-shrink-0" />
            <span className="flex-1 text-left truncate">Buscar</span>
            <kbd className="flex-shrink-0 rounded border border-border bg-lienzo px-1 font-sans text-[11px] leading-[18px] text-tenue">
              {typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'} K
            </kbd>
          </button>
          {esPC && !onNavigate && (
            <Suspense fallback={null}>
              <NotificationsBell enLateral />
            </Suspense>
          )}
        </div>
      )}

      {/* Llamar desde el CRM (Zadarma): solo lo ve quien tiene extensión. */}
      <Suspense fallback={null}>
        <BotonTelefono enMenu plegado={collapsed} onAbrir={onNavigate} />
      </Suspense>

      {configOpen && activeProject && (
        <Suspense fallback={null}>
          <ProjectSettingsDialog
            project={activeProject}
            onClose={() => setConfigOpen(false)}
          />
        </Suspense>
      )}

      {/* Navigation */}
      <nav className={cn(
        'flex-1 overflow-y-auto min-h-0 sidebar-scroll',
        collapsed ? 'space-y-1.5 -mr-1 pr-1' : 'space-y-3 -mr-2 pr-2'
      )}>
        {contenidoDelMenu}
      </nav>

      {/* El pie (#1441): tú, y a la derecha los recorridos y la ayuda. Pulsando tu
          nombre, lo de siempre: tu cuenta, la configuración, el modo oscuro, salir. */}
      <div className={cn(
        'mt-auto border-t border-border',
        collapsed ? 'pt-3 flex flex-col items-center gap-1.5' : 'flex items-center gap-[9px] p-2 pr-1'
      )}>
        <button
          ref={userBtnRef}
          type="button"
          onClick={() => setUserMenuOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={userMenuOpen}
          aria-label="Menu de usuario"
          title={collapsed ? `${user?.nombre || ''} · ${rolLabel}` : 'Tu cuenta, ajustes y salir'}
          className={cn(
            'rounded-md transition-colors flex items-center',
            collapsed
              ? 'w-10 h-10 justify-center'
              : 'flex-1 min-w-0 gap-[9px] -m-1 p-1',
            userMenuOpen ? 'bg-lienzo' : 'hover:bg-lienzo/70'
          )}
        >
          <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-muted-foreground font-semibold text-[11px] flex-shrink-0 overflow-hidden">
            {user?.avatar_url ? (
              <img src={`${(import.meta.env.BASE_URL || '/crm/').replace(/\/$/, '')}/api/users/${user.id}/avatar`} alt="" width={28} height={28} loading="lazy" decoding="async" className="w-full h-full object-cover" />
            ) : initials}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0 text-left">
              <p className="text-sm text-foreground truncate">{user?.nombre}</p>
              <p className="text-xs text-tenue truncate">{rolLabel}</p>
            </div>
          )}
        </button>
        {collapsed && botonAjustes}
        {/* Los atajos (CRM#1441, QA ronda 5): antes, un botón fijo abajo a la derecha
            que tapaba la esquina de cada pantalla. Plegado el menú, debajo de la rueda. */}
        {collapsed && esPC && !onNavigate && <BotonAtajos />}
        {!collapsed && (
          <span className="flex flex-shrink-0 items-center text-tenue">
            {esPC && !onNavigate && <BotonAtajos />}
            {botonAjustes}
            {/* La ayuda, al final (pasada 1). En el PC, un solo «?» con los recorridos
                (CRM#1012) y el manual, como «Ayuda y manual» en el «Más» del móvil:
                con cuatro iconos, el nombre de quien entra se cortaba. */}
            {esPC && !onNavigate ? (
              <BotonRecorrido
                lateral
                extraGeneral={conRecorrido ? <VerRecorrido id="menu-bloques" comoOpcion /> : null}
                alManual={() => navigate('/manual')}
              />
            ) : (
              <button
                type="button"
                onClick={() => { navigate('/manual'); onNavigate?.(); }}
                aria-label="Ayuda: el manual del CRM"
                title="Ayuda: el manual del CRM"
                className="grid h-6 w-6 place-items-center rounded-md text-tenue transition-colors hover:bg-lienzo hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Question size={16} weight="regular" />
              </button>
            )}
          </span>
        )}
      </div>

      {ajustesOpen && ajustesPos && (
        <Portal>
          <div
            ref={ajustesMenuRef}
            role="menu"
            aria-label="Ajustes"
            style={{ position: 'fixed', bottom: ajustesPos.bottom, left: ajustesPos.left }}
            className="w-56 space-y-0.5 rounded-lg border border-border bg-card p-1.5 shadow-dialog ring-1 ring-black/5 dark:ring-white/5 z-[60] animate-in fade-in zoom-in-95 slide-in-from-bottom-1 duration-150"
          >
            <p className="px-2 pb-1 pt-1 text-xs font-medium text-tenue">Ajustes</p>
            {entradasDeAjustes.map((e) => (
              <NavItem
                key={e.item.label}
                to={destinoDeLaEntrada(e.paginas)}
                icon={e.item.icon || e.paginas[0]?.icon}
                label={e.item.label}
                activa={entradaEncendida === e}
                labelOverrides={activeProject?.sidebar_labels}
                onClick={() => { setAjustesOpen(false); onNavigate?.(); }}
              />
            ))}
          </div>
        </Portal>
      )}

      {/* User menu (Portal — escapa del sidebar) */}
      {userMenuOpen && userMenuPos && (
        <Portal>
          <div
            ref={userMenuRef}
            role="menu"
            aria-label="Acciones de usuario"
            style={{ position: 'fixed', bottom: userMenuPos.bottom, left: userMenuPos.left, minWidth: userMenuPos.minWidth }}
            className="w-max max-w-[90vw] bg-card border border-border rounded-lg shadow-dialog ring-1 ring-black/5 dark:ring-white/5 z-[60] overflow-hidden animate-in fade-in zoom-in-95 slide-in-from-bottom-1 duration-150"
          >
            {userMenuView === 'main' ? (
              <div className="py-1.5">
                <UserMenuItem
                  icon={UserCircle}
                  label="Mi cuenta"
                  onClick={() => { setUserMenuOpen(false); navigate('/perfil'); onNavigate?.(); }}
                />
                {/* Y el project manager, que ve todo (Diego, 04/11): Usuarios y Roles, en solo lectura. */}
                {(user?.role === 'admin' || user?.role === 'superadmin' || rolesDe(user).includes('project_manager')) && (
                  // «del CRM»: desde el menú personal se esperaba llegar a lo
                  // suyo, y esto son los proyectos, usuarios y APIs de todo el
                  // CRM (#208). Lo personal es «Mi cuenta», justo encima.
                  <UserMenuItem
                    icon={Gear}
                    label="Configuración del CRM"
                    onClick={() => { setUserMenuOpen(false); navigate('/configuracion'); onNavigate?.(); }}
                  />
                )}
                {/* El Manual y Soporte, como en CRM-ISEIE (03/12/2026): el menú de usuario,
                    el mismo en los dos CRM. */}
                <UserMenuItem
                  icon={BookOpen}
                  label="Manual del CRM"
                  onClick={() => { setUserMenuOpen(false); navigate('/manual'); onNavigate?.(); }}
                />
                <UserMenuItem
                  icon={Headset}
                  label="Soporte"
                  onClick={() => { setUserMenuOpen(false); navigate('/soporte'); onNavigate?.(); }}
                />
                {/* CRM#820: un alta, un permiso, un campus o Claude, a soporte como ticket. Para todos. */}
                <UserMenuItem
                  icon={Key}
                  label="Pedir acceso o permiso"
                  onClick={() => { setUserMenuOpen(false); abrirPedirAcceso(); onNavigate?.(); }}
                />
                <UserMenuItem
                  icon={theme === 'dark' ? Sun : Moon}
                  label={theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
                  onClick={() => { toggleTheme(); }}
                />
                {location.pathname.startsWith('/manual') && (
                  <UserMenuItem
                    icon={Wrench}
                    label={dockHidden ? 'Mostrar flotantes' : 'Ocultar flotantes'}
                    onClick={() => { dockHidden ? showDock() : setUserMenuView('hide-dock'); }}
                  />
                )}
                {(user?.role === 'admin' || user?.role === 'superadmin') && activeProject && !activeProject.isAll && activeProject.id !== -1 && (
                  <UserMenuItem
                    icon={SlidersHorizontal}
                    label={`Configurar ${activeProject.nombre}`}
                    onClick={() => { setUserMenuOpen(false); setConfigOpen(true); }}
                  />
                )}
                <div className="mx-2 my-1 border-t border-border" />
                <UserMenuItem
                  icon={SignOut}
                  label="Cerrar sesión"
                  tone="danger"
                  onClick={() => { setUserMenuOpen(false); handleLogout(); }}
                />
                {/* La versión, la de Novedades: estaba junto al nombre del proyecto. */}
                {ETIQUETA_VERSION && (
                  <p className="px-3 pb-1 pt-1.5 text-xs tabular-nums text-tenue" title={`Versión ${VERSION_APP}`}>{MARCA} · {ETIQUETA_VERSION}</p>
                )}
              </div>
            ) : (
              <div className="py-1">
                <button
                  type="button"
                  onClick={() => setUserMenuView('main')}
                  className="w-full flex items-center gap-2 px-4 py-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                >
                  <CaretLeft size={16} /> Volver
                </button>
                <p className="px-4 pb-2 text-xs text-muted-foreground leading-relaxed">
                  Elige cuánto tiempo quedarán ocultas. Puedes recuperarlas desde aquí o desde el icono que aparecerá en la esquina.
                </p>
                <button
                  type="button"
                  onClick={hideDockSession}
                  className="w-full flex items-start gap-3 px-4 py-2.5 text-left hover:bg-secondary transition-colors"
                >
                  <Clock size={16} weight="regular" className="flex-shrink-0 mt-0.5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Solo esta sesión</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">Volverán a aparecer al recargar la página.</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={hideDockPersist}
                  className="w-full flex items-start gap-3 px-4 py-2.5 text-left hover:bg-secondary transition-colors"
                >
                  <EyeSlash size={16} weight="regular" className="flex-shrink-0 mt-0.5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Ocultar permanentemente</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">Hasta que las restaures manualmente.</p>
                  </div>
                </button>
              </div>
            )}
          </div>
        </Portal>
      )}
    </aside>
  );
}

/** Una fila del «Más» que despliega lo suyo debajo (#1441): «›» cerrada, «⌄» abierta. */
function FilaQueDespliega({ icon: Icon, label, abierta, id, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={abierta} aria-controls={abierta ? id : undefined} className={cn(FILA_MOVIL, 'w-full text-left')}>
      <Icon size={16} weight="regular" className="text-tenue" />
      <span className="flex-1 truncate">{label}</span>
      {abierta
        ? <CaretDown size={16} weight="regular" aria-hidden="true" className="text-tenue" />
        : <CaretRight size={16} weight="regular" aria-hidden="true" className="text-tenue" />}
    </button>
  );
}

/** Una fila de «Cuenta» en el «Más» del móvil: lo del menú del avatar, en grande. */
function FilaCuenta({ icon: Icon, label, onClick, peligro = false }) {
  return (
    <button type="button" onClick={onClick} className={cn(FILA_MOVIL, 'w-full text-left', peligro && 'text-destructive')}>
      <Icon size={16} weight="regular" className={peligro ? 'text-destructive' : 'text-tenue'} />
      <span className="truncate">{label}</span>
    </button>
  );
}

function UserMenuItem({ icon: Icon, label, onClick, tone = 'default' }) {
  const toneClasses = tone === 'danger'
    ? 'text-destructive hover:bg-destructive-soft'
    : 'text-foreground hover:bg-muted';
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        'w-full flex items-center gap-2.5 px-2.5 mx-1 rounded-md py-1.5 text-sm font-medium transition-colors whitespace-nowrap',
        toneClasses
      )}
      style={{ width: 'calc(100% - 8px)' }}
    >
      <Icon size={16} weight="regular" className="flex-shrink-0 text-muted-foreground" />
      <span>{label}</span>
    </button>
  );
}
