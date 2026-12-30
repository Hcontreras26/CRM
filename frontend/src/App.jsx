import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import RedirigirAWebhooks from './modules/webhooks/components/RedirigirAWebhooks';
import { Suspense, useEffect } from 'react';
// `lazy` que recarga UNA vez si la pieza ya no existe tras un despliegue (23/11).
import { lazyConRecarga as lazy } from '@/shared/lib/piezaNueva';
import { useProjectContext } from './contexts/ProjectContext';
import { tituloDeRuta } from './shared/lib/rutasTitulos';


import { SOLO_EN_PRUEBAS } from './shared/lib/soloEnPruebas';
import { PANTALLAS_IA } from './shared/lib/pantallasIA';
import ConPermiso from './shared/components/layout/ConPermiso';
import RedirigeA from './shared/components/RedirigeA';
import { MARCA } from '@/shared/config/marca';
import { EsqueletoDeLaApp } from '@/shared/components/ui/EsqueletoDePantalla';
const APP_BASE_URL = import.meta.env.BASE_URL || '';
const IS_TESTEO_PREVIEW_BASE = APP_BASE_URL.startsWith('/testeo/');
const IS_TESTEO2_BASE = APP_BASE_URL.startsWith('/testeo2/');
const UI_PREVIEW_ENABLED = import.meta.env.DEV || IS_TESTEO_PREVIEW_BASE;

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function DocumentTitle() {
  const { pathname } = useLocation();
  const { activeProject: project, activeIssuer } = useProjectContext();
  useEffect(() => {
    const base = MARCA;
    // El nombre sale del mismo sitio que usa la cabecera: una pantalla no
    // puede llamarse de una forma en la pestaña y de otra encima del contenido.
    const route = tituloDeRuta(pathname);
    // «Sin proyecto» es el hueco de cuando no hay ninguno (la página del enlace
    // del colaborador, sin sesión): no es un nombre que poner en la pestaña.
    //
    // CON UNA EMPRESA ELEGIDA manda la empresa (#224). El proyecto activo es
    // entonces el pseudo-proyecto -1, que se llama «Todos los proyectos», y la
    // pestaña decía eso con CEDIA puesta. La cabecera del Dashboard ya ponía
    // la empresa: la pestaña dice lo mismo que la cabecera.
    // Con su nombre corto («CEDIA»), el mismo que el menú (11/11).
    const proj = activeIssuer?.nombreCorto || activeIssuer?.nombre
      || (project?.id ? project.nombre : null);
    // Formato: "Prospectos · Psiko Aprende — MultiCRM"
    if (route && proj) document.title = `${route} · ${proj} — ${base}`;
    else if (route) document.title = `${route} — ${base}`;
    else if (proj) document.title = `${proj} — ${base}`;
    else document.title = base;
  }, [pathname, project?.id, project?.nombre, activeIssuer?.nombre, activeIssuer?.nombreCorto]);
  return null;
}

// Layout
const AppLayout = lazy(() => import('./shared/components/layout/AppLayout'));
const ProtectedRoute = lazy(() => import('./shared/components/layout/ProtectedRoute'));

// Auth (sin layout, sin proteccion)
const LoginPage = lazy(() => import('./shared/pages/LoginPage'));
const SetPasswordPage = lazy(() => import('./shared/pages/SetPasswordPage'));

// Shared
const DashboardPage = lazy(() => import('./shared/pages/DashboardPage'));
const ProfilePage = lazy(() => import('./shared/pages/ProfilePage'));
const NotFoundPage = lazy(() => import('./shared/pages/NotFoundPage'));

// Layouts con SubNav (tabs)
const ProspectosLayout = lazy(() => import('./modules/leads/pages/ProspectosLayout'));
const CaptacionLayout = lazy(() => import('./modules/forms/pages/CaptacionLayout'));
const CampanasLayout = lazy(() => import('./modules/campaigns/pages/CampanasLayout'));
const ClientesLayout = lazy(() => import('./modules/clients/pages/ClientesLayout'));
const ProductosLayout = lazy(() => import('./modules/products/pages/ProductosLayout'));
const FinanzasLayout = lazy(() => import('./modules/accounting/pages/FinanzasLayout'));

// Modules
const LeadsPage = lazy(() => import('./modules/leads/pages/LeadsPage'));
const LeadsPipelinePage = lazy(() => import('./modules/leads/pages/LeadsPipelinePage'));
const AudienceExportPage = lazy(() => import('./modules/leads/pages/AudienceExportPage'));
const LeadDetailPage = lazy(() => import('./modules/leads/pages/LeadDetailPage'));
const ProductsPage = lazy(() => import('./modules/products/pages/ProductsPage'));
const ProductsTreePage = lazy(() => import('./modules/products/pages/ProductsTreePage'));
const ProductDetailPage = lazy(() => import('./modules/products/pages/ProductDetailPage'));
const CoursesPendingPage = lazy(() => import('./modules/products/pages/CoursesPendingPage'));
const IADashboardPage = lazy(() => import('./modules/ia-dashboard/pages/IADashboardPage'));
const RevenuePage = lazy(() => import('./modules/revenue/pages/RevenuePage'));
const SoportePage = lazy(() => import('./modules/soporte/pages/SoportePage'));
// La ficha de un ticket (CRM#1307): adonde lleva el aviso de «han respondido a tu ticket».
const TicketPage = lazy(() => import('./modules/soporte/pages/TicketPage'));
const IncidenciasPage = lazy(() => import('./modules/incidencias/pages/IncidenciasPage'));
const StatusPage = lazy(() => import('./modules/status/pages/StatusPage'));
const RegistroPage = lazy(() => import('./modules/registro/pages/RegistroPage'));
const NovedadesPage = lazy(() => import('./modules/novedades/pages/NovedadesPage'));
const CorreosPage = lazy(() => import('./modules/correos/pages/CorreosPage'));
const NotificacionesPage = lazy(() => import('./modules/notificaciones/pages/NotificacionesPage'));
const ReportsPage = lazy(() => import('./modules/reports/pages/ReportsPage'));
const ReportsIAPage = lazy(() => import('./modules/reports-ia/pages/ReportsIAPage'));
// Preguntarle a los datos en lenguaje natural (#30). Solo en pruebas hasta que Diego
// ponga la clave y el tope de gasto (#22).
const PreguntarPage = lazy(() => import('./modules/ia-analisis/pages/PreguntarPage'));
// El feedback de «¿por que has desistido?» (#169, #170): la encuesta es PUBLICA.
const FeedbackEncuestaPage = lazy(() => import('./modules/feedback/pages/FeedbackEncuestaPage'));
// El formulario de datos fiscales de la factura automática (#764): sin sesión, desde el correo.
const DatosFiscalesPage = lazy(() => import('./modules/factura-automatica/pages/DatosFiscalesPage'));
// Facturas › Facturación automática (#764, 24/11): formularios, facturas solas y la auditoría.
const FacturacionAutomaticaPage = lazy(() => import('./modules/factura-automatica/pages/FacturacionAutomaticaPage'));
// La confirmación de los datos del diploma (#768): sin sesión, desde el correo.
const ConfirmarDiplomaPage = lazy(() => import('./modules/diploma-confirmacion/pages/ConfirmarDiplomaPage'));
const FeedbackPanelPage = lazy(() => import('./modules/feedback/pages/FeedbackPanelPage'));
const AIChatPage = lazy(() => import('./modules/ai-chat/pages/AIChatPage'));
const SettingsPage = lazy(() => import('./modules/settings/pages/SettingsPage'));
const AccountingDashboardPage = lazy(() => import('./modules/accounting/pages/AccountingDashboardPage'));
// Egresos: su propio módulo, la misma pantalla que en CRM-ISEIE (#227).
const ExpensesPage = lazy(() => import('./modules/expenses/pages/ExpensesPage'));
const IncomePage = lazy(() => import('./modules/accounting/pages/IncomePage'));
const IntegrationsPage = lazy(() => import('./modules/accounting/pages/IntegrationsPage'));
const PendienteFacturarPage = lazy(() => import('./modules/accounting/pages/PendienteFacturarPage'));
const StripePaymentsPage = lazy(() => import('./modules/accounting/pages/StripePaymentsPage'));
// Cobros de PayPal y extractos del banco (#766).
const CobrosExternosPage = lazy(() => import('./modules/accounting/pages/CobrosExternosPage'));
// Impagos y suspensiones (CRM#1439): aviso del vencimiento, suspensión en Moodle y reactivación.
const ImpagosPage = lazy(() => import('./modules/impagos/pages/ImpagosPage'));
// Equipo › Actividad (#236): lo que registra Monitask y el cotejo con las facturas.
const MonitaskActividadPage = lazy(() => import('./modules/monitask/pages/MonitaskActividadPage'));
// Horas (#1712): el control de horas propio.
const HorasPage = lazy(() => import('./modules/horas/pages/HorasPage'));
const DisputasStripePage = lazy(() => import('./modules/accounting/pages/DisputasStripePage'));
// Finanzas › Conciliación (#905): el contenedor con sus pestañas y «Facturas y cobros».
const ConciliacionLayout = lazy(() => import('./modules/accounting/pages/ConciliacionLayout'));
const ConciliacionInicio = lazy(() => import('./modules/accounting/pages/ConciliacionLayout').then((m) => ({ default: m.ConciliacionInicio })));
const ConciliacionFacturasPage = lazy(() => import('./modules/accounting/pages/ConciliacionFacturasPage'));
// Conciliación › Cargos de Stripe (#906): los cobrados en Stripe sin cobro en el CRM.
const ConciliacionCargosStripePage = lazy(() => import('./modules/accounting/pages/conciliacion/CargosStripePestana'));
const WhatsappWidgetPage = lazy(() => import('./modules/widget/pages/WhatsappWidgetPage'));
// Todo WhatsApp pasa por aqui: el chat, con quien enlaza su numero y sus
// plantillas. La pantalla del equipo y «Mi WhatsApp» eran del metodo viejo —el
// navegador remoto— y se han retirado con el.
const ChatWhatsappPage = lazy(() => import('./modules/whatsapp/pages/ChatPage'));
const ConexionWhatsappPage = lazy(() => import('./modules/whatsapp/pages/ConexionPage'));
const PlantillasWhatsappPage = lazy(() => import('./modules/whatsapp/pages/PlantillasPage'));
const BancoWhatsappPage = lazy(() => import('./modules/whatsapp/pages/BancoPage'));
const ActividadWhatsappPage = lazy(() => import('./modules/whatsapp/pages/ActividadWhatsappPage'));
// La app de escritorio con la que cada comercial conecta su WhatsApp (CRM#1572).
const AppEscritorioWhatsappPage = lazy(() => import('./modules/whatsapp/pages/AppEscritorioPage'));
// La guia para quien usa el chat. docs/10-whatsapp.md esta bien para nosotros,
// pero una gestora no entra al repositorio: lo necesita donde trabaja.
const AyudaWhatsappPage = lazy(() => import('./modules/whatsapp/pages/AyudaPage'));
const TutoresPage = lazy(() => import('./modules/tutores/pages/TutoresPage'));
const ComisionesTutoresPage = lazy(() => import('./modules/tutores/pages/ComisionesTutoresPage'));
const FormacionesSinTutorPage = lazy(() => import('./modules/tutores/pages/FormacionesSinTutorPage'));
const MiCampusPage = lazy(() => import('./modules/tutores/pages/MiCampusPage'));
const CorregirTareaPage = lazy(() => import('./modules/tutores/pages/CorregirTareaPage'));
const CursoCompletoPage = lazy(() => import('./modules/tutores/pages/CursoCompletoPage'));
// Consultas de alumnos (#188): la bandeja del tutor y el panel de administración.
const ConsultasPage = lazy(() => import('./modules/consultas/pages/ConsultasPage'));
const ConsultaPage = lazy(() => import('./modules/consultas/pages/ConsultaPage'));
// Fase 3 (#189): alumnos sin mensajes, carga de trabajo, panel de tutores y métricas.
const AlumnosSinMensajesPage = lazy(() => import('./modules/consultas/pages/AlumnosSinMensajesPage'));
const MiCargaPage = lazy(() => import('./modules/consultas/pages/MiCargaPage'));
const TutoresConsultasPage = lazy(() => import('./modules/consultas/pages/TutoresConsultasPage'));
const MetricasConsultasPage = lazy(() => import('./modules/consultas/pages/MetricasConsultasPage'));
const RespuestasCampusPage = lazy(() => import('./modules/consultas/pages/RespuestasCampusPage'));
const InvoicesPage = lazy(() => import('./modules/invoices/pages/InvoicesPage'));
const InvoicingConfigPage = lazy(() => import('./modules/invoices/pages/InvoicingConfigPage'));
const InvoiceTemplateEditorPage = lazy(() => import('./modules/invoices/pages/InvoiceTemplateEditorPage'));
const InvoiceCreatePage = lazy(() => import('./modules/invoices/pages/InvoiceCreatePage'));
const ReceivablePage = lazy(() => import('./modules/accounting/pages/ReceivablePage'));
const AccountsPayablePage = lazy(() => import('./modules/accounting/pages/AccountsPayablePage'));
const ClientsPage = lazy(() => import('./modules/clients/pages/ClientsPage'));
const ClientDetailPage = lazy(() => import('./modules/clients/pages/ClientDetailPage'));
const CommissionsPage = lazy(() => import('./modules/commissions/pages/CommissionsPage'));
const MatriculasPage = lazy(() => import('./modules/matriculas/pages/MatriculasPage'));
// Clientes › Apostillas de La Haya (CRM#1130).
const ApostillasPage = lazy(() => import('./modules/apostillas/pages/ApostillasPage'));
const SalesAnalysisPage = lazy(() => import('./modules/sales/pages/SalesAnalysisPage'));
const VentasSinFormacionPage = lazy(() => import('./modules/sales/pages/VentasSinFormacionPage'));
const SaleDetailPage = lazy(() => import('./modules/sales/pages/SaleDetailPage'));
const SalesPage = lazy(() => import('./modules/sales/pages/SalesPage'));
// Comercial › Links de pago (#680; Diego, 19/11).
const LinksDePagoPage = lazy(() => import('./modules/links-pago/pages/LinksDePagoPage'));
const MetaAdsPage = lazy(() => import('./modules/meta-ads/pages/MetaAdsPage'));
// Google Analytics 4 (CRM#55): lo que pasa antes del lead.
const GoogleAnalyticsPage = lazy(() => import('./modules/google-analytics/pages/GoogleAnalyticsPage'));
const SeoPage = lazy(() => import('./modules/seo/pages/SeoPage'));
// Google Ads (CRM#54): campañas y gasto, con el coste por venta.
const GoogleAdsPage = lazy(() => import('./modules/google-ads/pages/GoogleAdsPage'));
const ChangeRequestsPage = lazy(() => import('./modules/change-requests/pages/ChangeRequestsPage'));
const ChangeRequestDetailPage = lazy(() => import('./modules/change-requests/pages/ChangeRequestDetailPage'));
const DupReviewQueuePage = lazy(() => import('./modules/leads/pages/DupReviewQueuePage'));
const DuplicatesPage = lazy(() => import('./modules/leads/pages/DuplicatesPage'));
const ColaDelDiaPage = lazy(() => import('./modules/proceso/pages/ColaDelDiaPage'));
// El repaso de fin de mes: toda la base que no compro. No es la cola del dia.
const SeguimientoPage = lazy(() => import('./modules/proceso/pages/SeguimientoPage'));
const ProcesoPage = lazy(() => import('./modules/proceso/pages/ProcesoPage'));
const ConvocatoriasPage = lazy(() => import('./modules/convocatorias/pages/ConvocatoriasPage'));
const EmailSequencesPage = lazy(() => import('./modules/email-sequences/pages/EmailSequencesPage'));
const FormsPage = lazy(() => import('./modules/forms/pages/FormsPage'));
const WebhooksPage = lazy(() => import('./modules/webhooks/pages/WebhooksPage'));
const WebhookDetailPage = lazy(() => import('./modules/webhooks/pages/WebhookDetailPage'));
const MakeWebhooksPage = lazy(() => import('./modules/make-webhooks/pages/MakeWebhooksPage'));
const MakeWebhookDetailPage = lazy(() => import('./modules/make-webhooks/pages/MakeWebhookDetailPage'));
// Conexión → Webhooks (#690): todos juntos, señalados por su función.
const WebhooksLayout = lazy(() => import('./modules/webhooks/pages/WebhooksLayout'));
const WebhooksResumenPage = lazy(() => import('./modules/webhooks/pages/WebhooksResumenPage'));
const FieldDefinitionsPage = lazy(() => import('./modules/field-definitions/pages/FieldDefinitionsPage'));
const ClavesPage = lazy(() => import('./modules/settings/pages/ClavesPage'));
const TareasProgramadasPage = lazy(() => import('./modules/tareas-programadas/pages/TareasProgramadasPage'));
const LecturaMensajesPage = lazy(() => import('./modules/lectura-mensajes/pages/LecturaMensajesPage'));
const McpPage = lazy(() => import('./modules/mcp/pages/McpPage'));
const MoodlePage = lazy(() => import('./modules/moodle/pages/MoodlePage'));
const MoodleCampusPage = lazy(() => import('./modules/moodle/pages/MoodleCampusPage'));
// CRM#957: qué curso de Moodle es cada producto (lo lee la matrícula automática).
const CursosDeProductosPage = lazy(() => import('./modules/moodle/pages/CursosDeProductosPage'));
// Subir al campus (tutoras redactoras; Diego, 11/12): archivos, vídeos, tareas… a cada módulo.
const SubirContenidoPage = lazy(() => import('./modules/moodle/pages/SubirContenidoPage'));
// CRM#1113: crear y editar una formación con sus módulos (Productos › Formaciones).
const FormacionesPage = lazy(() => import('./modules/products/pages/FormacionesPage'));
const FormacionEditorPage = lazy(() => import('./modules/products/pages/FormacionEditorPage'));
const RolesPage = lazy(() => import('./modules/permissions/pages/RolesPage'));
const CategoriesTreePage = lazy(() => import('./modules/product-categories/pages/CategoriesTreePage'));
const ChannelsConfigPage = lazy(() => import('./modules/settings/pages/ChannelsConfigPage'));
const ConnectorsPage = lazy(() => import('./modules/connectors/pages/ConnectorsPage'));
// Conexión → Webhook de transferencias (Diego, 15/10): avisa a fuera de los cobros por transferencia o depósito.
const WebhookTransferenciasPage = lazy(() => import('./modules/webhooks-salientes/pages/WebhookTransferenciasPage'));
// Conexión → Asignación de leads por actividad (CRM#513, 27/10/2026).
const AsignacionLeadsPage = lazy(() => import('./modules/asignacion/pages/AsignacionLeadsPage'));
const ShortcutsConfigPage = lazy(() => import('./modules/settings/pages/ShortcutsConfigPage'));
const EmailTemplatesPage = lazy(() => import('./modules/email-templates/pages/EmailTemplatesPage'));
const PayrollPage = lazy(() => import('./modules/payroll/pages/PayrollPage'));
const WooCommercePage = lazy(() => import('./modules/woocommerce/pages/WooCommercePage'));
const MessagesPage = lazy(() => import('./modules/messages/pages/MessagesPage'));
const ManualPage = lazy(() => import('./modules/manual/pages/ManualPage'));
const DocumentsPage = lazy(() => import('./modules/documents/pages/DocumentsPage'));
const DocumentsConfigPage = lazy(() => import('./modules/documents/pages/DocumentsConfigPage'));
const PreferencesPage = lazy(() => import('./modules/preferences/pages/PreferencesPage'));
const TasksPage = lazy(() => import('./modules/tasks/pages/TasksPage'));
const TaskBoardConfigPage = lazy(() => import('./modules/tasks/pages/TaskBoardConfigPage'));
const TasksHistoryPage = lazy(() => import('./modules/tasks/pages/TasksHistoryPage'));
// Facturas de colaboradores (#202)
const FacturasColaboradoresPage = lazy(() => import('./modules/facturas-colaborador/pages/FacturasColaboradoresPage'));
const MiFacturaPage = lazy(() => import('./modules/facturas-colaborador/pages/MiFacturaPage'));
const FacturaEnlacePage = lazy(() => import('./modules/facturas-colaborador/pages/FacturaEnlacePage'));
// «He recibido el pago y lo confirmo» (Diego, 04/11): el botón del correo de «Factura pagada».
const FacturaPagoPage = lazy(() => import('./modules/facturas-colaborador/pages/FacturaPagoPage'));
const EmbedFormPage = lazy(() => import('./modules/forms/pages/EmbedFormPage'));
const ExternalPanelPage = lazy(() => import('./modules/external-panels/pages/ExternalPanelPage'));
const AunNoConectadoPage = lazy(() => import('./shared/pages/AunNoConectadoPage'));
const UiPreviewHomePage = UI_PREVIEW_ENABLED ? lazy(() => import('./modules/ui-preview/pages/UiPreviewHomePage')) : null;
const LeadsUiPreviewPage = UI_PREVIEW_ENABLED ? lazy(() => import('./modules/ui-preview/pages/LeadsUiPreviewPage')) : null;
const GenericUiPreviewPage = UI_PREVIEW_ENABLED ? lazy(() => import('./modules/ui-preview/pages/GenericUiPreviewPage')) : null;
const SuiteDashCrmPreviewPage = IS_TESTEO2_BASE ? lazy(() => import('./modules/suitedash-preview/pages/SuiteDashCrmPreviewPage')) : null;

// El muestrario de primitivas (#32): todas juntas, para verlas de una vez.
//
// Estaba detras de `import.meta.env.DEV`, asi que existia solo en el equipo de
// quien lo escribio: en /testeo no se montaba y por eso «no existia». Pasa a la
// misma puerta que las demas pantallas de previsualizacion —desarrollo y
// /testeo—, que es donde hay que poder mirarlo. En produccion sigue fuera, y
// Vite elimina la rama entera al construir.
//
// Y en /testeo2: el menú enseña «Las 22 primitivas» allí también (`previewOnly`
// mira /testeo2), y sin la ruta la entrada acababa en «Página no encontrada»
// (#226). Sigue sin entrar en producción.
const DevComponentsPage = (UI_PREVIEW_ENABLED || IS_TESTEO2_BASE)
  ? lazy(() => import('./modules/dev/pages/DevComponentsPage'))
  : null;

// Las direcciones de Finanzas de antes, sin el prefijo /finanzas (CRM#633).
const FINANZAS_SIN_PREFIJO = [
  'comisiones', 'facturas', 'pagos-stripe', 'por-cobrar', 'por-pagar', 'ingresos', 'egresos',
  'nominas', 'conversiones', 'integraciones', 'pendiente-facturar', 'facturas-colaboradores',
];

function App() {
  return (
    <Suspense fallback={<EsqueletoDeLaApp />}>
      <ScrollToTop />
      <DocumentTitle />
      <Routes>
        <Route path="/embed/form/:embedId" element={<EmbedFormPage />} />
        {/* Sin sesion: la abre desde el correo quien no compro. */}
        <Route path="/feedback/:token" element={<FeedbackEncuestaPage />} />
        {/* Sin sesion: el alumno da sus datos para la factura (#764). El enlace es la llave. */}
        <Route path="/datos-fiscales/:token" element={<DatosFiscalesPage />} />
        {/* Sin sesion: el alumno confirma o corrige los datos de su diploma (#768). El enlace es la llave. */}
        <Route path="/confirmar-diploma/:token" element={<ConfirmarDiplomaPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/set-password" element={<SetPasswordPage />} />
        {/* El enlace personal del colaborador (#202): sin usuario, el enlace es la llave. */}
        <Route path="/factura-colaborador/:token" element={<FacturaEnlacePage />} />
        {/* Y la confirmación del pago, desde el correo de «Factura pagada»: también sin usuario. */}
        <Route path="/factura-colaborador/pago/:token" element={<FacturaPagoPage />} />
        {IS_TESTEO2_BASE && SuiteDashCrmPreviewPage && (
          <Route path="/suite-dash" element={<ProtectedRoute><SuiteDashCrmPreviewPage /></ProtectedRoute>} />
        )}
        <Route path="/testeo2" element={<ProtectedRoute><Navigate to="/prospectos" replace /></ProtectedRoute>} />
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route path="/" element={IS_TESTEO2_BASE ? <Navigate to="/prospectos" replace /> : <DashboardPage />} />

          {/* Prospectos — tabs */}
          <Route path="/prospectos" element={<ProspectosLayout />}>
            <Route index element={<LeadsPage />} />
            <Route path="pipeline" element={<LeadsPipelinePage />} />
            <Route path="audiencias" element={<AudienceExportPage />} />
          </Route>
          {/* Antes que `:id`: React Router prioriza el tramo fijo, pero
              tenerlos juntos evita que alguien meta otra ruta en medio y
              «cola» o «proceso» acaben leyendose como el id de un prospecto. */}
          <Route path="/prospectos/cola" element={<ColaDelDiaPage />} />
          <Route path="/prospectos/seguimiento" element={<SeguimientoPage />} />
          <Route path="/prospectos/proceso" element={<ProcesoPage />} />
          <Route path="/prospectos/convocatorias" element={<ConvocatoriasPage />} />
          <Route path="/prospectos/:id" element={<LeadDetailPage />} />
          <Route path="/links-pago" element={<LinksDePagoPage />} />

          {/* Clientes — tabs */}
          <Route path="/clientes" element={<ClientesLayout />}>
            <Route index element={<ClientsPage />} />
            <Route path="matriculas" element={<MatriculasPage />} />
            {/* Certifex vive dentro de Matrículas (Diego, 30/09). */}
            <Route path="matriculas/certificaciones" element={<MatriculasPage />} />
            {/* Diplomas (#272): las solicitudes desde Moodle y los diplomas emitidos. */}
            <Route path="matriculas/diplomas" element={<MatriculasPage />} />
            {/* Apostillas de La Haya (CRM#1130): el trámite de cada apostilla vendida. */}
            <Route path="apostillas" element={<ConPermiso permiso="apostillas.view" a="/clientes"><ApostillasPage /></ConPermiso>} />
          </Route>
          <Route path="/ventas" element={<SalesPage />} />
          <Route path="/meta-ads" element={<MetaAdsPage />} />
          <Route path="/google-analytics" element={<GoogleAnalyticsPage />} />
          {/* CRM#36: Search Console de cada campus. */}
          <Route path="/trafico-organico" element={<SeoPage />} />
          <Route path="/google-ads" element={<GoogleAdsPage />} />
          <Route path="/prospectos/revision-duplicados" element={<DupReviewQueuePage />} />
          <Route path="/prospectos/duplicados" element={<DuplicatesPage />} />
          <Route path="/clientes/:id" element={<ClientDetailPage />} />

          <Route path="/whatsapp" element={<ChatWhatsappPage />} />
          <Route path="/whatsapp/chat" element={<ChatWhatsappPage />} />
          <Route path="/whatsapp/conexion" element={<ConexionWhatsappPage />} />
          <Route path="/whatsapp/ayuda" element={<AyudaWhatsappPage />} />
          <Route path="/whatsapp/plantillas" element={<PlantillasWhatsappPage />} />
          <Route path="/whatsapp/banco" element={<BancoWhatsappPage />} />
          <Route path="/whatsapp/actividad" element={<ActividadWhatsappPage />} />
          <Route path="/whatsapp/app-escritorio" element={<AppEscritorioWhatsappPage />} />
          <Route path="/tutores" element={<ConPermiso permiso="tutores.gestionar"><TutoresPage /></ConPermiso>} />
          <Route path="/tutores/comisiones" element={<ConPermiso permiso="tutores.gestionar"><ComisionesTutoresPage /></ConPermiso>} />
          {/* «Sin tutor» tras su permiso, como en el menú (QA de ISEIE#808 / CRM#1160): al
              entrar por la dirección, mientras llegan los permisos la pantalla se montaba y
              pedía /tutores/formaciones-sin-tutor, y el servidor daba 403. Así no se monta, y
              sin `tutores.gestionar` sale «No tienes acceso» (AppLayout). */}
          <Route path="/tutores/sin-tutor" element={<ConPermiso permiso="tutores.gestionar"><FormacionesSinTutorPage /></ConPermiso>} />
          {/* «Mis cursos» va dentro de «Mi campus» como pestaña (Diego, 11/11); los enlaces de los correos siguen sirviendo. */}
          <Route path="/mis-cursos" element={<Navigate to="/mis-cursos/campus?vista=cursos" replace />} />
          <Route path="/mis-cursos/campus" element={<MiCampusPage />} />
          <Route path="/mis-cursos/campus/tarea/:projectId/:cursoId/:tareaId" element={<CorregirTareaPage />} />
          <Route path="/mis-cursos/campus/curso/:projectId/:cursoId" element={<CursoCompletoPage />} />
          <Route path="/consultas" element={<ConsultasPage />} />
          <Route path="/consultas/alumnos" element={<AlumnosSinMensajesPage />} />
          <Route path="/consultas/carga" element={<MiCargaPage />} />
          <Route path="/consultas/tutores" element={<TutoresConsultasPage />} />
          <Route path="/consultas/metricas" element={<MetricasConsultasPage />} />
          <Route path="/consultas/respuestas" element={<RespuestasCampusPage />} />
          <Route path="/consultas/:id" element={<ConsultaPage />} />

          {/* Captación — tabs */}
          <Route path="/captacion" element={<CaptacionLayout />}>
            <Route index element={<FormsPage />} />
            <Route path="whatsapp" element={<WhatsappWidgetPage />} />
          </Route>
          {/* Webhooks y Make vivían aquí; desde la #690 están en Conexión › Webhooks. */}
          <Route path="/captacion/webhooks" element={<RedirigirAWebhooks a="/conexion/webhooks/prospectos" />} />
          <Route path="/captacion/webhooks/:id" element={<RedirigirAWebhooks a="/conexion/webhooks/prospectos" />} />
          <Route path="/captacion/make" element={<RedirigirAWebhooks a="/conexion/webhooks/make" />} />
          <Route path="/captacion/make/:id" element={<RedirigirAWebhooks a="/conexion/webhooks/make" />} />

          {/* Campañas — tabs */}
          {/* #216: Campañas y Tráfico orgánico enseñaban datos de ejemplo. Hasta
              que haya datos reales, «Aún no conectado»; Meta está en Publicidad. */}
          <Route path="/campanas" element={<CampanasLayout />}>
            <Route index element={<AunNoConectadoPage titulo="Campañas" />} />
            <Route path="meta" element={<Navigate to="/meta-ads" replace />} />
            <Route path="google" element={<Navigate to="/google-ads" replace />} />
            <Route path="seo" element={<Navigate to="/trafico-organico" replace />} />
          </Route>

          {/* Productos — tabs */}
          <Route path="/productos" element={<ProductosLayout />}>
            <Route index element={<ProductsPage />} />
            <Route path="arbol" element={<ProductsTreePage />} />
            {/* El árbol de categorías vivía en `/configuracion/categorias-arbol`
                y no tenía entrada en ningún menú: existía y no se podía llegar.
                Pasa aquí, con lo demás del catálogo, y con el nombre que lleva
                la propia pantalla. Mover la ruta no rompe enlaces guardados
                porque no había forma de llegar para guardarlos. */}
            <Route path="categorias" element={<CategoriesTreePage />} />
            <Route path="pendientes" element={<CoursesPendingPage />} />
            <Route path="woocommerce" element={<WooCommercePage />} />
            <Route path="cursos-moodle" element={<CursosDeProductosPage />} />
            <Route path="formaciones" element={<FormacionesPage />} />
            <Route path="formaciones/:id" element={<FormacionEditorPage />} />
          </Route>
          <Route path="/productos/:id" element={<ProductDetailPage />} />

          {/* Finanzas — tabs */}
          <Route path="/finanzas" element={<FinanzasLayout />}>
            <Route index element={<AccountingDashboardPage />} />
            <Route path="ventas-analisis" element={<SalesAnalysisPage />} />
            <Route path="ventas-sin-formacion" element={<VentasSinFormacionPage />} />
            <Route path="ventas/:id" element={<SaleDetailPage />} />
            <Route path="ventas" element={<IncomePage title="Ventas" subtitlePrefix="Todas las ventas registradas" />} />
            <Route path="ingresos" element={<IncomePage />} />
            <Route path="conversiones" element={<RevenuePage />} />
            <Route path="egresos" element={<ExpensesPage />} />
            <Route path="por-cobrar" element={<ReceivablePage />} />
            <Route path="impagos" element={<ImpagosPage />} />
            <Route path="por-pagar" element={<AccountsPayablePage />} />
            <Route path="comisiones" element={<CommissionsPage />} />
            <Route path="nominas" element={<PayrollPage />} />
            <Route path="integraciones" element={<IntegrationsPage />} />
            <Route path="pendiente-facturar" element={<PendienteFacturarPage />} />
            <Route path="pagos-stripe" element={<StripePaymentsPage />} />
            {/* «PayPal y banco» tras su permiso, como en el menú (QA de CRM#1168 / ISEIE#813): al
                entrar por la dirección, mientras llegan los permisos la pantalla se montaba y
                pedía /cobros-externos/estado, y el servidor daba 403. Así no se monta, y sin
                `cobros_externos.view` sale «No tienes acceso» (AppLayout). */}
            <Route path="cobros-externos" element={<ConPermiso permiso="cobros_externos.view"><CobrosExternosPage /></ConPermiso>} />
            {/* Disputas de Stripe (#396): solo lectura, por empresa y por campus. */}
            <Route path="disputas" element={<DisputasStripePage />} />
            {/* Conciliación (#905): lo cobrado y facturado sin enlazar, una pestaña por
                pantalla (Facturas y cobros; los cargos de Stripe, #906). Sus pestañas,
                en modules/accounting/lib/pestanasConciliacion.ts. */}
            <Route path="conciliacion" element={<ConciliacionLayout />}>
              <Route index element={<ConciliacionInicio />} />
              <Route path="facturas" element={<ConciliacionFacturasPage />} />
              <Route path="cargos-stripe" element={<ConciliacionCargosStripePage />} />
            </Route>
            <Route path="facturas" element={<InvoicesPage />} />
            <Route path="facturas/nueva" element={<InvoiceCreatePage />} />
            <Route path="facturas/automatica" element={<FacturacionAutomaticaPage />} />
            <Route path="facturas/configuracion" element={<InvoicingConfigPage />} />
            <Route path="facturas/plantillas" element={<InvoiceTemplateEditorPage />} />
            {/* #202: en evaluación, solo en /testeo y en local, como el tablero (#210). */}
            <Route path="facturas-colaboradores" element={<FacturasColaboradoresPage />} />
          </Route>

          <Route path="/secuencias-email" element={<EmailSequencesPage />} />
          <Route path="/stripe" element={<IADashboardPage />} />
          <Route path="/configuracion/campos" element={<FieldDefinitionsPage />} />
          {/* Claves y variables (#80). El recorte de rol lo hace el servidor con
              `soloRoles`; aqui solo se sirve la pantalla. */}
          <Route path="/configuracion/claves" element={<ClavesPage />} />
          {/* Módulos y tareas programadas (#1276): solo super admin; lo corta el servidor. */}
          <Route path="/configuracion/tareas-programadas" element={<TareasProgramadasPage />} />
          {/* Conexión → MCP. Quién puede usarlo lo decide el servidor; la página lo dice. */}
          <Route path="/conexion/mcp" element={<McpPage />} />
          {/* Conexión → Lectura de mensajes con IA: el Claude que lee los chats de una empresa cada mañana. */}
          <Route path="/conexion/lectura-mensajes" element={<LecturaMensajesPage />} />
          {/* Conexión → Moodle (#335): cursos, alumnos y recursos de cada campus. Solo super admin y admin: lo corta el servidor. */}
          <Route path="/conexion/moodle" element={<MoodlePage />} />
          <Route path="/conexion/moodle/:campusId" element={<MoodleCampusPage />} />
          {/* Moodle › Conexión del campus (apartado Moodle, Diego 25/11): la tarjeta Moodle de Integraciones. */}
          <Route path="/moodle/conexion" element={<Navigate to="/finanzas/integraciones?seccion=moodle" replace />} />
          {/* Subir al campus (plugin local_crm 1.19.0): quien tiene «Subir contenido a los módulos». */}
          <Route path="/moodle/subir" element={<ConPermiso permiso="moodle.subir_contenido"><SubirContenidoPage /></ConPermiso>} />
          {/* Conexión → Conectores (WordPress, tiendas, APIs). Estaba en Captación
              hasta el 29/09; la dirección vieja lleva a la nueva. */}
          <Route path="/conexion/conectores" element={<ConnectorsPage />} />
          {/* Conexión → Webhooks (#690): el resumen por función y, en pestañas, las
              pantallas que estaban sueltas. Cada una la corta el servidor por su permiso. */}
          <Route path="/conexion/webhooks" element={<WebhooksLayout />}>
            <Route index element={<WebhooksResumenPage />} />
            <Route path="prospectos" element={<WebhooksPage />} />
            <Route path="prospectos/:id" element={<WebhookDetailPage />} />
            <Route path="make" element={<MakeWebhooksPage />} />
            <Route path="make/:id" element={<MakeWebhookDetailPage />} />
            <Route path="transferencias" element={<WebhookTransferenciasPage />} />
          </Route>
          <Route path="/conexion/webhook-transferencias" element={<RedirigirAWebhooks a="/conexion/webhooks/transferencias" />} />
          {/* Conexión → Asignación de leads por actividad (CRM#513). Solo super admin y admin: lo corta el servidor. */}
          <Route path="/conexion/asignacion-leads" element={<AsignacionLeadsPage />} />
          <Route path="/configuracion/roles" element={<RolesPage />} />
          <Route path="/configuracion/canales" element={<ChannelsConfigPage />} />
          <Route path="/configuracion/proceso" element={<Navigate to="/prospectos/proceso" replace />} />
          <Route path="/captacion/conectores" element={<Navigate to="/conexion/conectores" replace />} />
          <Route path="/configuracion/atajos" element={<ShortcutsConfigPage />} />
          <Route path="/configuracion/documentos" element={<DocumentsConfigPage />} />
          <Route path="/configuracion/plantillas-email" element={<EmailTemplatesPage />} />
          <Route path="/informes" element={<ReportsPage />} />
          {/* «Cifras» (rediseño #1441, pasada 3): lo que iba plegado debajo de «Hoy». */}
          <Route path="/informes/cifras" element={<DashboardPage vista="cifras" />} />
          {/* Las pantallas de IA del CRM (#30) están apagadas (Diego, 10/11/2026:
              se usa Claude por el MCP). Quien entre por su dirección va al
              inicio, sin error. Se encienden con `PANTALLAS_IA`. */}
          <Route path="/informes/ia" element={PANTALLAS_IA ? <ReportsIAPage /> : <Navigate to="/" replace />} />
          <Route path="/informes/preguntar" element={PANTALLAS_IA && SOLO_EN_PRUEBAS ? <ConPermiso permiso="reports_ia.generar" a="/informes"><PreguntarPage /></ConPermiso> : <Navigate to={PANTALLAS_IA ? '/informes' : '/'} replace />} />
          <Route path="/informes/feedback" element={<FeedbackPanelPage />} />
          <Route path="/chat-ia" element={PANTALLAS_IA ? <AIChatPage /> : <Navigate to="/" replace />} />
          <Route path="/soporte" element={<SoportePage />} />
          <Route path="/soporte/:id" element={<TicketPage />} />
          {/* Incidencias (#253), al lado de Soporte. */}
          <Route path="/incidencias" element={<IncidenciasPage />} />
          {/* Las direcciones de antes (avisos ya enviados, marcadores): a Certificaciones. */}
          <Route path="/certifex/consultas" element={<Navigate to="/clientes/matriculas/certificaciones?vista=consultas" replace />} />
          <Route path="/certifex/emisiones" element={<Navigate to="/clientes/matriculas/certificaciones" replace />} />
          <Route path="/registro" element={<RegistroPage />} />
          <Route path="/novedades" element={<NovedadesPage />} />
          <Route path="/correos" element={<CorreosPage />} />
          <Route path="/status" element={<StatusPage />} />
          <Route path="/notificaciones" element={<NotificacionesPage />} />
          <Route path="/mensajes" element={<MessagesPage />} />
          <Route path="/solicitudes-cambio" element={<ChangeRequestsPage />} />
          <Route path="/solicitudes-cambio/:id" element={<ChangeRequestDetailPage />} />
          <Route path="/manual" element={<ManualPage />} />
          <Route path="/documentos" element={<DocumentsPage />} />
          <Route path="/preferencias" element={<PreferencesPage />} />
          {/* El tablero (#210): solo en pruebas hasta que Diego lo apruebe (07/10). */}
          {/* «Mi tablero» tras `tasks.view_own`, como en el menú y como el historial (QA de CRM#1160 /
              ISEIE#808): sus efectos pedían /tasks, /tasks/teams, /tasks/columns… antes de su propio
              «Tu rol no tiene acceso», y a la gestora que entraba por la dirección el servidor le daba 403. */}
          <Route path="/tareas" element={<ConPermiso permiso="tasks.view_own"><TasksPage /></ConPermiso>} />
          {/* «Por revisar» pasó a «Historial de tareas» (CRM#707): el enlace viejo lleva al nuevo. */}
          {/* Tras `tasks.view_own`, como en el menú (QA de CRM#1168 / ISEIE#813): todo /api/tasks
              pide tablero (view_own o view_all) y, al entrar por la dirección mientras llegaban los
              permisos, la pantalla pedía /tasks/teams y /tasks/historial y el servidor daba 403. */}
          <Route path="/tareas/historial" element={<ConPermiso permiso="tasks.view_own"><TasksHistoryPage /></ConPermiso>} />
          <Route path="/tareas/revisar" element={<Navigate to="/tareas/historial" replace />} />
          <Route path="/tareas/configurar" element={<TaskBoardConfigPage />} />
          <Route path="/mi-factura" element={<MiFacturaPage />} />
          {/* Monitask (#236): la pantalla dice si el servidor lo tiene apagado (MONITASK_ACTIVO). */}
          <Route path="/equipo/actividad" element={<ConPermiso permiso="monitask.view"><MonitaskActividadPage /></ConPermiso>} />
          {/* Horas (#1712): la pantalla dice si el servidor lo tiene apagado (HORAS_ACTIVO). */}
          <Route path="/horas" element={<ConPermiso permiso={['horas.fichar', 'horas.view', 'horas.configurar']}><HorasPage /></ConPermiso>} />
          <Route path="/external/:panelId" element={<ExternalPanelPage />} />
          <Route path="/configuracion" element={<SettingsPage />} />
          <Route path="/perfil" element={<ProfilePage />} />
          {UI_PREVIEW_ENABLED && (
            <>
              <Route path="/prueba_ui" element={<UiPreviewHomePage />} />
              <Route path="/prueba_ui_leads" element={<LeadsUiPreviewPage />} />
              <Route path="/prueba_ui_clientes" element={<GenericUiPreviewPage area="clientes" />} />
              <Route path="/prueba_ui_finanzas" element={<GenericUiPreviewPage area="finanzas" />} />
              <Route path="/prueba_ui_productos" element={<GenericUiPreviewPage area="productos" />} />
              <Route path="/prueba_ui_reportes" element={<GenericUiPreviewPage area="reportes" />} />
              <Route path="/prueba_ui_configuracion" element={<GenericUiPreviewPage area="configuracion" />} />
            </>
          )}
          {DevComponentsPage && (
            <Route path="/dev/components" element={<DevComponentsPage />} />
          )}
          {/* Catch-all 404 dentro del layout (mantiene sidebar y header) */}

          {/* Las direcciones de antes, en ingles, siguen funcionando.
              Sin esto se rompen los favoritos de todo el equipo y los enlaces
              que haya en correos ya enviados: quien pulse uno veria «pagina no
              encontrada» y pensaria que el CRM esta roto. */}
          <Route path="/settings" element={<Navigate to="/configuracion" replace />} />
          <Route path="/reports/ia" element={<Navigate to={PANTALLAS_IA ? '/informes/ia' : '/'} replace />} />
          <Route path="/reports" element={<Navigate to="/informes" replace />} />
          <Route path="/sales" element={<Navigate to="/ventas" replace />} />
          <Route path="/profile" element={<Navigate to="/perfil" replace />} />
          <Route path="/preferences" element={<Navigate to="/preferencias" replace />} />
          <Route path="/messages" element={<Navigate to="/mensajes" replace />} />
          <Route path="/email-sequences" element={<Navigate to="/secuencias-email" replace />} />
          <Route path="/ai-chat" element={<Navigate to={PANTALLAS_IA ? '/chat-ia' : '/'} replace />} />
          <Route path="/configuracion/email-templates" element={<Navigate to="/configuracion/plantillas-email" replace />} />
          {/* Prospectos, productos, formularios y webhooks con su dirección de
              antes (CRM#633). Siguen guardadas en los atajos de cada proyecto
              (la base copia la ruta al guardarlos), en avisos ya creados y en
              el Registro; con `RedirigeA` no se pierden ni el id ni el `?new=1`. */}
          <Route path="/leads" element={<RedirigeA a="/prospectos" />} />
          <Route path="/leads/:id" element={<RedirigeA a="/prospectos/:id" />} />
          <Route path="/products" element={<RedirigeA a="/productos" />} />
          <Route path="/products/:id" element={<RedirigeA a="/productos/:id" />} />
          <Route path="/formularios" element={<RedirigeA a="/captacion" />} />
          <Route path="/webhooks" element={<RedirigeA a="/captacion/webhooks" />} />
          {/* Finanzas sin su prefijo (CRM#633). Eran las direcciones de antes de
              agrupar Finanzas bajo /finanzas: alguien las tiene guardadas y la
              auditoría del 03/11 las encontró dando «página no encontrada». */}
          {FINANZAS_SIN_PREFIJO.map((r) => (
            <Route key={r} path={`/${r}`} element={<Navigate to={`/finanzas/${r}`} replace />} />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default App;
