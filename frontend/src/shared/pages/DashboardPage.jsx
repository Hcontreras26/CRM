import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { conMayuscula } from '@/shared/lib/fechas';
import { useProjectContext } from '@/contexts/ProjectContext';
import { useAuth } from '@/contexts/AuthContext';
import { useDashboard } from '@/shared/hooks/useDashboard';
import { useIdsDelAmbito } from '@/shared/hooks/useAmbito';
import ResumenDeAyerYHoy from '@/shared/components/dashboard/ResumenDeAyerYHoy';
import ActividadDeHoy from '@/shared/components/dashboard/ActividadDeHoy';
import { TarjetaActividad } from '@/modules/reports/components/ActividadPorComercial';
import { ambitoComoObjeto } from '@/shared/lib/ambitoInforme';
import PrioridadesEnHoy from '@/modules/proceso/components/PrioridadesEnHoy';
import ParaHoyYManana from '@/shared/components/dashboard/ParaHoyYManana';
import CifrasDeHoy from '@/shared/components/dashboard/CifrasDeHoy';
import { BLOQUES_PLANOS } from '@/shared/components/ui/Seccion';
import NecesitaTuAtencion from '@/shared/components/dashboard/NecesitaTuAtencion';
import EquipoHoy from '@/shared/components/dashboard/EquipoHoy';
import ColaDeHoy from '@/shared/components/dashboard/ColaDeHoy';
import SelectorProyecto from '@/shared/components/layout/SelectorProyecto';
import PersonaDeHoy from '@/shared/components/dashboard/PersonaDeHoy';
import usePermission from '@/shared/hooks/usePermission';
import TuDiaDeHoy from '@/shared/components/dashboard/TuDiaDeHoy';
import BloquePlegable from '@/shared/components/ui/BloquePlegable';
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import { useStripeMonitor } from '@/modules/ia-dashboard/hooks/useStripeMonitor';

const LeadDrawer = lazy(() => import('@/modules/leads/components/LeadDrawer'));
import AvisoHuecosFacturas from '@/modules/invoices/components/AvisoHuecosFacturas';
import {
  Users,
  ArrowRight,
  WarningCircle,
  ArrowClockwise,
  CurrencyEur,
  TrendDown,
  ArrowUp as ArrowUpIcon,
  ArrowDown as ArrowDownIcon,
  CreditCard,
  Plus,
} from '@phosphor-icons/react';
import { Button } from '@/shared/components/ui/button';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell,
} from 'recharts';
import StatusBadge from '@/shared/components/ui/StatusBadge';
import ChannelBadge, { CHANNEL_LABELS } from '@/shared/components/ui/ChannelBadge';
import EmptyState from '@/shared/components/ui/EmptyState';
import PageHeader from '@/shared/components/ui/PageHeader';
import ComoVoy from '@/modules/reports/components/ComoVoy';
import ConversionFunnel from '@/shared/components/dashboard/ConversionFunnel';
import PerformanceInsights from '@/shared/components/dashboard/PerformanceInsights';
import { formatCurrencyShort } from '@/shared/lib/format';
const TopProductsCard = lazy(() => import('@/modules/sales/components/TopProductsCard'));
const CursosVendidosCard = lazy(() => import('@/modules/sales/components/CursosVendidosCard'));

function CustomTooltip({ active, payload, label, suffix = 'leads' }) {
  if (!active || !payload?.length) return null;
  // El mismo globo que el resto de gráficas del CRM (ver PanelResumen). Este
  // iba por libre con un gris oscuro fijo: en modo oscuro quedaba una caja
  // negra sobre fondo negro, y además parecía de otra aplicación — que es
  // justo lo que el #34 viene a quitar.
  return (
    <div className="rounded-lg border border-border bg-card shadow-popover px-3 py-2">
      <span className="text-secundario font-semibold">{label}: </span>
      <span className="text-secundario font-semibold text-info">{payload[0].value} {suffix}</span>
    </div>
  );
}

// En una línea (J1), arriba de la columna de la gestora: 12 arriba y abajo.
const COMO_VOY_EN_LINEA = 'empty:hidden [&>section]:rounded-none [&>section]:border-0 [&>section]:border-b [&>section]:border-border/60 [&>section]:px-4 [&>section]:py-3 lg:[&>section]:px-6';

/**
 * Mientras carga, la forma de lo que viene (pasada 2, G15): la franja de cifras de
 * borde a borde y, debajo, las filas de la cola y la columna de la derecha. Antes eran
 * cuatro tarjetas con un cuadrado de icono y una tabla en caja: el CRM de antes.
 */
function EsqueletoDeHoy() {
  const barra = 'rounded-md bg-muted';
  return (
    <div role="status" aria-busy="true" className="motion-safe:animate-pulse">
      <span className="sr-only">Cargando…</span>
      <div className="grid grid-cols-2 border-b border-border lg:flex">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="min-w-0 flex-1 space-y-2 border-border/60 px-4 py-3.5 max-lg:border-b max-lg:odd:border-r lg:px-6 lg:[&+&]:border-l">
            <div className={`${barra} h-3 w-24`} />
            <div className={`${barra} h-5 w-20`} />
          </div>
        ))}
      </div>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 border-b border-border/60 px-4 py-3 lg:px-6">
              <div className="h-7 w-7 shrink-0 rounded-full bg-muted" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className={`${barra} h-3.5 w-40`} />
                <div className={`${barra} h-3 w-64 max-w-full`} />
              </div>
              <div className={`${barra} hidden h-7 w-20 sm:block`} />
            </div>
          ))}
        </div>
        <div className="hidden border-l border-border lg:block">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2 border-b border-border/60 px-6 py-4">
              <div className={`${barra} h-3.5 w-32`} />
              <div className={`${barra} h-3 w-48`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function fmtMoney(n) {
  return formatCurrencyShort(Number(n || 0));
}
function fmtNum(n) { return new Intl.NumberFormat('es-ES').format(Number(n || 0)); }
function fmtPct(n) { return `${(Number(n) || 0).toFixed(2)}%`; }

function SaasMonitor({ projectId }) {
  const { metrics, mrrDelta, subsDelta, loading } = useStripeMonitor(projectId);
  if (loading) return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {[1,2,3,4].map(i => <div key={i} className="h-28 bg-muted/50 rounded-lg animate-pulse" />)}
    </div>
  );
  if (!metrics || metrics.mrr === 0) return null;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <CreditCard size={16} className="text-primary" weight="duotone" />
        <h2 className="font-semibold text-sm">Monitor SaaS — Stripe</h2>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { icon: CurrencyEur, label: 'MRR actual', value: fmtMoney(metrics.mrr), delta: mrrDelta, color: 'text-primary bg-primary/10' },
          { icon: Users, label: 'Suscripciones activas', value: fmtNum(metrics.activeSubs), delta: subsDelta, color: 'text-info bg-info-soft' },
          { icon: TrendDown, label: 'Churn rate', value: fmtPct(metrics.churnRate), tone: metrics.churnRate > 5 ? 'red' : 'emerald', color: metrics.churnRate > 5 ? 'text-destructive bg-destructive-soft' : 'text-success bg-success-soft' },
          { icon: WarningCircle, label: 'Cobros fallidos', value: fmtNum(metrics.failedPayments), color: metrics.failedPayments > 0 ? 'text-warning bg-warning-soft' : 'text-muted-foreground bg-muted' },
        ].map(({ icon: Icon, label, value, delta, color }) => (
          <div key={label} className="bg-card border border-border rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div className={`w-8 h-8 rounded-md flex items-center justify-center ${color}`}>
                <Icon size={16} weight="duotone" />
              </div>
              {delta && (
                <span className={`text-xs font-bold flex items-center gap-0.5 ${delta.growing ? 'text-success' : 'text-destructive'}`}>
                  {delta.growing ? <ArrowUpIcon size={10} /> : <ArrowDownIcon size={10} />}
                  {Math.abs(delta.pct)}%
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-success-soft text-success-soft-foreground flex items-center justify-center flex-shrink-0">
            <ArrowUpIcon size={14} weight="bold" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Nuevas suscripciones (mes)</p>
            <p className="text-lg font-semibold tabular-nums text-success-soft-foreground">+{metrics.newSubs}</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-destructive-soft text-destructive-soft-foreground flex items-center justify-center flex-shrink-0">
            <ArrowDownIcon size={14} weight="bold" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Cancelaciones (mes)</p>
            <p className="text-lg font-semibold tabular-nums text-destructive-soft-foreground">−{metrics.cancelledSubs}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Rediseño #1441 (pasada 3): «Hoy» se queda con lo del día —las cifras, lo que espera
// a alguien, la cola y el equipo— y lo demás (el podio del equipo, los productos
// vendidos, el embudo, ayer y hoy y los prospectos recientes) pasa a «Cifras»
// (`/informes/cifras`), la misma página con `vista="cifras"`. No se quita nada: cambia
// de sitio, y «Hoy» lleva un enlace a ella.
export default function DashboardPage({ vista = 'hoy' }) {
  const enCifras = vista === 'cifras';
  const navigate = useNavigate();
  const { activeProject, activeIssuer, activeIssuerId } = useProjectContext();
  const { stats, leadsRecientes, today, loading, error, refetch } = useDashboard();
  // Los mismos proyectos que mira el resto del dashboard (#130).
  const idsDelAmbito = useIdsDelAmbito();
  /*
    El proyecto de verdad, o nada. Con «Todos» o con una EMPRESA elegida
    `activeProject.id` vale -1, el pseudo-proyecto de «todos», y mandarlo como
    identificador devolvia cero en todas las tarjetas. Aqui se traduce: o un
    campus de verdad, o ninguno y que la tarjeta pregunte por la sociedad entera.

    Los numeros de arriba no necesitan esto: `useDashboard` ya suma los campus
    del ambito por su cuenta.
  */
  const proyectoReal = activeProject?.id && activeProject.id !== -1 ? activeProject.id : null;
  const campusCsv = !proyectoReal && idsDelAmbito.length ? idsDelAmbito.join(',') : null;
  const [drawerLeadId, setDrawerLeadId] = useState(null);
  const { can } = usePermission();
  // Rediseño #1441: quien ve al equipo (admin, soporte, líder) abre el día con las
  // cifras, lo que espera a alguien y el equipo; una gestora, con su cola. Por
  // permiso y no por rol: es el mismo que abre las ventas del equipo.
  const llevaEquipo = can('ventas.view_equipo');
  // «9 de 20» en el móvil: lo que le queda de lo que tenía hoy.
  const [resumenCola, setResumenCola] = useState(null);
  // La fila elegida de la cola, que se ve entera a la derecha en el PC (#1441).
  const [elegida, setElegida] = useState(null);
  // Sube cada vez que se contacta desde «La persona»: la cola y lo hecho hoy se
  // vuelven a pedir, que la llamada puede haber cerrado su paso (CLICK-PATH-007).
  const [recargaCola, setRecargaCola] = useState(0);
  // Los bloques que cada uno se queda en Preferencias › Mi vista (#1420). Sin
  // vista todavía (cargando), todos: lo de siempre.
  const { view } = useAuth();
  // «Productos vendidos», además, con `ventas.view`: es lo que pide `/ventas/facturado`; sin él
  // las dos tarjetas recibían un 403 y se quedaban vacías.
  const muestra = (bloque) => (bloque !== 'productos_vendidos' || can('ventas.view'))
    && (!view?.dashboard_widgets?.length || view.dashboard_widgets.includes(bloque));
  // El recorrido de «Hoy» señala el primer plegado que se vea (QA de #1420):
  // antes iba siempre en «Productos vendidos», y sin él se perdía el paso.
  const primerPlegado = ['productos_vendidos', 'embudo', 'ayer_hoy', 'prospectos_recientes'].find(muestra);
  const quitados = view?.dashboard_widgets?.length && view?.del_rol?.dashboard_widgets?.length
    ? view.del_rol.dashboard_widgets.filter((b) => !view.dashboard_widgets.includes(b)).length
    : 0;

  if (loading) {
    return (
      <div className="-m-4 bg-card lg:-m-6">
        <PageHeader title="Hoy" subtitle="Cargando…" />
        <EsqueletoDeHoy />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-8">
        <PageHeader title="Hoy" subtitle="Resumen de actividad" />
        <div className="bg-destructive-soft border border-destructive/30 rounded-lg p-8 text-center">
          <WarningCircle size={40} className="text-destructive mx-auto mb-3" weight="regular" />
          <p className="text-sm text-destructive font-semibold mb-1">No se pudieron cargar los datos</p>
          <p className="text-xs text-destructive/80 mb-4">{error}</p>
          <button
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-destructive-soft-foreground bg-destructive-soft hover:bg-destructive-soft/70 transition-colors px-3 py-1.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-destructive/50 focus:ring-offset-2"
          >
            <ArrowClockwise size={12} weight="bold" /> Reintentar
          </button>
        </div>
      </div>
    );
  }

  const total = stats.total || 0;
  const nuevos = (stats.nuevo || 0) + (stats.por_contactar || 0);
  const convertidos = stats.convertido || 0;
  const tasa = stats.conversionRate || 0;

  const statusBarData = [
    { key: 'nuevo', name: 'Nuevo', value: stats.nuevo || 0 },
    { key: 'por_contactar', name: 'Por contactar', value: stats.por_contactar || 0 },
    { key: 'contactado', name: 'Contactado', value: stats.contactado || 0 },
    { key: 'en_seguimiento', name: 'Seguimiento', value: stats.en_seguimiento || 0 },
    { key: 'convertido', name: 'Convertido', value: stats.convertido || 0 },
    { key: 'no_interesado', name: 'No interes.', value: stats.no_interesado || 0 },
  ];

  // Channel aggregation from recent leads (fallback display)
  const channelMap = {};
  for (const lead of leadsRecientes) {
    const k = lead.origen || 'otro';
    channelMap[k] = (channelMap[k] || 0) + 1;
  }
  const channelBarData = Object.entries(channelMap)
    .map(([k, v]) => ({ key: k, name: CHANNEL_LABELS[k] || k, value: v }))
    .sort((a, b) => b.value - a.value);

  const todayDate = conMayuscula(new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }));

  return (
    // El margen de scroll, como en Ventas (#941, #928): al subir o bajar hasta lo que
    // señala el recorrido, la barra fija de arriba no le tapa el principio.
    // Rediseño #1441: «Hoy» va de borde a borde, como la ficha: franjas y columnas
    // separadas por rayas, sin tarjetas. Lo plegado va debajo, con su margen de siempre.
    <div className="-m-4 bg-card lg:-m-6 [&_[data-recorrido]]:scroll-mt-40 max-sm:[&_[data-recorrido]]:scroll-mt-64">
      {enCifras ? (
        <PageHeader
          title="Cifras"
          detalle={todayDate}
          subtitle={`El ranking, los productos vendidos, el embudo y la actividad · ${activeIssuer
            ? activeIssuer.nombre
            : (activeProject?.nombre || 'Sin proyecto')}`}
          actions={<SelectorProyecto filtro className="max-lg:hidden" />}
        />
      ) : (
      <PageHeader
        // «Hoy» (#534, parte 5): el nombre y, al lado en gris, el día. En el móvil,
        // donde no cabe la fecha, lo que queda de la cola: «9 de 20».
        title="Hoy"
        detalle={(
          <>
            <span className={resumenCola ? 'max-lg:hidden' : undefined}>{todayDate}</span>
            {resumenCola && (
              <span className="lg:hidden">
                {resumenCola.hechas != null
                  ? `${resumenCola.pendientes} de ${resumenCola.pendientes + resumenCola.hechas}`
                  : `${resumenCola.pendientes} para hoy`}
              </span>
            )}
          </>
        )}
        subtitle={`${todayDate} · ${activeIssuer
          ? `${activeIssuer.nombre} · ${activeIssuer.campus.length} campus`
          : (activeProject?.nombre || 'Sin proyecto')}`}
        // El recorrido guiado de «Hoy» (#928): solo con el botón (CRM#1012).
        actions={(
          <>
            {/* En el móvil, Hoy lleva solo el título y la campana: el recorrido está
                arriba (el de la pantalla) y «Crear», en Prospectos. */}
            <span className="max-lg:hidden lg:contents"><VerRecorrido id="hoy-dashboard" /></span>
            {/* De qué campus es lo que se ve: el mismo selector que el del menú (#1441). */}
            <SelectorProyecto filtro className="max-lg:hidden" />
            {/* «Crear» (#1441): un prospecto nuevo, con el mismo formulario que Prospectos. */}
            {can('leads.create') && (
              <Button type="button" className="max-lg:hidden" onClick={() => navigate('/prospectos?new=1')}>
                <Plus size={16} aria-hidden="true" /> Crear
              </Button>
            )}
          </>
        )}
      />
      )}

      {!enCifras && (<>
      {/* Si falta algun numero en la serie de facturas, se avisa arriba del
          todo: es lo que mira Hacienda y no puede quedarse escondido dentro
          del formulario de crear una factura. */}
      <div className="px-4 pt-4 empty:hidden lg:px-6">
        <AvisoHuecosFacturas projectId={proyectoReal} />
      </div>

      {/* A quién atender primero, según la IA (Diego, 29/12/2026). Sin orden de la IA no ocupa nada. */}
      <div className="px-4 py-4 empty:hidden lg:px-6">
        <PrioridadesEnHoy projectId={proyectoReal} projectIds={campusCsv} onAbrir={setDrawerLeadId} />
      </div>

      {llevaEquipo ? (
        <>
          {/* LAS CIFRAS DE HOY (#534, parte 5): cuatro cifras con su nombre y su
              recuento, y las dos alertas, que llevan a Prospectos ya filtrado. */}
          {muestra('cifras_hoy') && <CifrasDeHoy stats={stats} today={today} />}

          {/* Debajo, dos columnas: a la izquierda lo que espera a alguien y lo que
              toca de la cola (#130); a la derecha, 380 px con «El equipo hoy», como la
              propuesta. `items-start`: si una columna es más corta, no se estira un
              panel en blanco hasta abajo. */}
          <div className="grid items-start border-b border-border lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="min-w-0">
              <NecesitaTuAtencion sinGestora={stats?.sin_asignar} />
              {muestra('para_hoy') && <ParaHoyYManana projectId={proyectoReal} projectIds={campusCsv} conLista onAbrir={setDrawerLeadId} />}
            </div>
            <aside aria-label="El equipo" className="min-w-0 border-border max-lg:border-t lg:border-l">
              <EquipoHoy projectId={proyectoReal} projectIds={campusCsv} />
            </aside>
          </div>
          {/* El podio y el ranking de gestoras de quien dirige pasan a «Cifras» (pasada 3).
              La gestora sigue viendo su puesto aquí, a la vista (Diego, 24/11/2026). */}
        </>
      ) : (
        // Una gestora: a la izquierda su cola; a la derecha (420 px), su puesto, las
        // cifras del mes y los tramos de la cola. Nada de lo que había se ha quitado.
        // Las pestañas de la cola van por encima de las dos columnas (#1441).
        <ColaDeHoy
          projectId={proyectoReal}
          projectIds={campusCsv}
          onAbrir={setDrawerLeadId}
          onResumen={setResumenCola}
          onElegir={setElegida}
          recargar={recargaCola}
          lado={(
          <aside aria-label="Tu mes" className="min-w-0 border-border max-lg:border-t lg:border-l">
            {/* CÓMO VOY, ARRIBA Y A LA VISTA, en una línea (pasada 2, J1): antes empezaba
                hacia los 630 px, debajo de la persona elegida, y parecía un dato suyo. */}
            {muestra('como_voy') && (
              <div className={COMO_VOY_EN_LINEA}>
                {/* Sin los totales del mes si «CifrasDeHoy» ya los enseña (pasada 1). */}
                <ComoVoy sinTotales={muestra('cifras_hoy')} enLinea />
              </div>
            )}
            {/* Debajo, la persona elegida de la cola, fija mientras se baja por la lista. */}
            <div className="max-lg:hidden lg:sticky lg:top-0">
              <PersonaDeHoy tarea={elegida} onContactado={() => setRecargaCola((n) => n + 1)} />
            </div>
          </aside>
          )}
        >
          {/* Con borde: el azul de la gestora es el de su fila elegida (pasada 1). */}
          <NecesitaTuAtencion sinPrimario sinGestora={stats?.sin_asignar} />
          {/* Las cifras del mes, los tramos y el equipo pasan a la columna ancha (J1):
              ocupan el hueco que dejaba la cola y la columna de la derecha queda para la
              persona. No se ha quitado ninguno, y «Mi vista» sigue mandando en cada uno. */}
          {/* De dos en dos: en esta columna, cuatro seguidas cortaban «Prospectos nuevos». */}
          {muestra('cifras_hoy') && <CifrasDeHoy stats={stats} today={today} enPanel />}
          {muestra('para_hoy') && <ParaHoyYManana projectId={proyectoReal} projectIds={campusCsv} />}
          <EquipoHoy projectId={proyectoReal} projectIds={campusCsv} enColumnaAncha />
        </ColaDeHoy>
      )}

      {/* Lo demás está en «Cifras» (pasada 3): una línea que lo dice y lleva allí.
          El recorrido de «Hoy» (#928) la señala. */}
      {(['como_voy', 'productos_vendidos', 'embudo', 'ayer_hoy', 'prospectos_recientes'].some(muestra)) && (
        <div data-recorrido="hoy-plegados" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border px-4 py-3 lg:px-6">
          <p className="text-secundario text-muted-foreground">
            {llevaEquipo ? 'El ranking del equipo, los productos vendidos' : 'Los productos vendidos'}, el embudo y la actividad de ayer, en Cifras.
          </p>
          <Link
            to="/informes/cifras"
            className="inline-flex items-center gap-1 rounded text-secundario font-medium text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            Ver cifras <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      )}
      </>)}

      {/* «CIFRAS»: TODO LO QUE ANTES IBA PLEGADO DEBAJO DE «HOY» (#534, parte 5; pasada 3).
          Cada bloque se abre o se pliega y recuerda cómo lo dejaste. No se ha quitado nada.
          Arriba, el podio y el ranking de gestoras de quien dirige, sin plegar. */}
      {enCifras && (
      // Pasada 3: sin cajas. Cada bloque va de borde a borde con una raya fina debajo,
      // como Reportes (BLOQUES_PLANOS); las tarjetas de dentro pierden el recuadro.
      <div className={`bg-card ${BLOQUES_PLANOS}`}>

      {llevaEquipo && muestra('como_voy') && (
        // Su puesto (y, a quien dirige, el podio y el ranking de gestoras), por lo
        // cobrado (Diego, 12/11). Aquí con sus totales: no hay franja de cifras encima.
        <ComoVoy />
      )}

      {muestra('productos_vendidos') && (
      <div data-recorrido={primerPlegado === 'productos_vendidos' ? 'hoy-plegados' : undefined}>
        <BloquePlegable clave="dashboard-productos" titulo="Productos vendidos" resumen="Lo facturado y los cinco más vendidos">
          <div className="space-y-6">
            {/* Cursos vendidos (hoy / semana / mes / personalizado) + Programas más vendidos.
                Las dos tarjetas de productos cuentan lo FACTURADO (#224, Diego
                10/10) y salen de `/ventas/facturado`. El ranking de gestoras de
                arriba, no: desde el 12/11/2026 va por lo cobrado. */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Suspense fallback={null}>
                {/* Dentro del plegable, «Por periodo»: el título «Productos vendidos» ya lo da el bloque (J17). */}
                <CursosVendidosCard projectId={proyectoReal} issuerId={activeIssuerId} medida="facturado" title="Por periodo" />
              </Suspense>
              <Suspense fallback={null}>
                <TopProductsCard projectId={proyectoReal} issuerId={activeIssuerId} days={null} limit={5} medida="facturado" />
              </Suspense>
            </div>
          </div>
        </BloquePlegable>
      </div>
      )}

      {muestra('embudo') && (
      <div data-recorrido={primerPlegado === 'embudo' ? 'hoy-plegados' : undefined}>
      <BloquePlegable clave="dashboard-embudo" titulo="Embudo y orígenes" resumen="Prospectos por estado y por canal">
        <div className="space-y-6">
          {/* Las cuatro cifras del embudo en una franja, sin cajas ni iconos de
              colores: la tasa ya tiene su sitio y no se repite junto a «Convertidos». */}
          <dl className="grid grid-cols-2 gap-x-8 gap-y-4 lg:grid-cols-4">
            {[
              ['Total prospectos', Number(total) || 0],
              ['Nuevos', Number(nuevos) || 0],
              ['Convertidos', Number(convertidos) || 0],
              ['Tasa conversión', `${Math.round(Number(tasa) || 0)}%`],
            ].map(([etiqueta, valor]) => (
              <div key={etiqueta} className="min-w-0">
                <dt className="truncate text-xs text-muted-foreground">{etiqueta}</dt>
                <dd className="text-xl font-semibold tabular-nums">{valor}</dd>
              </div>
            ))}
          </dl>

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="bg-card p-5 rounded-lg border border-border">
              <div className="mb-4">
                <h3 className="font-semibold">Prospectos por estado</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Distribución actual del pipeline</p>
              </div>
              {total === 0 ? (
                <div className="h-[220px] flex items-center justify-center">
                  <p className="text-xs text-muted-foreground">Sin datos aún</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={200} minHeight={180}>
                  <BarChart data={statusBarData} barSize={36}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#a1a1aa', fontWeight: 600 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#a1a1aa' }} allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0,0,0,0.03)' }} />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                      {statusBarData.map((entry) => (
                        <Cell key={entry.key} fill="hsl(var(--primary))" />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="bg-card p-5 rounded-lg border border-border">
              <div className="mb-4">
                <h3 className="font-semibold">Prospectos por canal</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Orígenes de los prospectos recientes</p>
              </div>
              {channelBarData.length === 0 ? (
                <div className="h-[220px] flex items-center justify-center">
                  <p className="text-xs text-muted-foreground">Sin datos aún</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={200} minHeight={180}>
                  <BarChart data={channelBarData} layout="vertical" barSize={18}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" horizontal={false} />
                    <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#a1a1aa' }} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={90} tick={{ fontSize: 11, fill: '#71717a', fontWeight: 600 }} />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0,0,0,0.03)' }} />
                    <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                      {channelBarData.map((entry) => (
                        <Cell key={entry.key} fill="hsl(var(--primary))" fillOpacity={0.7} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Embudo + Insights — content que acompana las graficas */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-3">
              <ConversionFunnel stats={stats} total={total} />
            </div>
            <div className="lg:col-span-2">
              <PerformanceInsights stats={stats} today={today} recentLeads={leadsRecientes} />
            </div>
          </div>
        </div>
      </BloquePlegable>
      </div>
      )}

      {muestra('ayer_hoy') && (
      <div data-recorrido={primerPlegado === 'ayer_hoy' ? 'hoy-plegados' : undefined}>
      <BloquePlegable clave="dashboard-ayer-hoy" titulo="Ayer y hoy" resumen="Resumen, actividad y seguimientos">
        <div className="space-y-6">
          {/* Ayer y hoy, con datos (#130). El recorte por rol lo hace el servidor. */}
          <ResumenDeAyerYHoy projectIds={idsDelAmbito} />

          {/* Actividad por comercial de ayer (#203, parte B). Al admin, las 3
              primeras y el equipo; a una gestora, su línea (lo recorta el servidor). */}
          <TarjetaActividad ambito={ambitoComoObjeto({ activeIssuerId, activeProject })} />

          {/* Qué ha pasado hoy (#13): altas, ventas, estados y contactos. Cada gestora ve lo suyo. */}
          <ActividadDeHoy projectId={proyectoReal} issuerId={activeIssuerId} mostrarProyecto={!proyectoReal} />

          {/* SECCION HOY */}
          {today && <TuDiaDeHoy today={today} onAbrirLead={setDrawerLeadId} />}
        </div>
      </BloquePlegable>
      </div>
      )}

      {/* Monitor SaaS — solo proyectos IA */}
      {activeProject?.type === 'ia' && <SaasMonitor projectId={activeProject.id} />}

      {muestra('prospectos_recientes') && (
      <div data-recorrido={primerPlegado === 'prospectos_recientes' ? 'hoy-plegados' : undefined}>
      <BloquePlegable clave="dashboard-recientes" titulo="Prospectos recientes" resumen="Los últimos registrados">
        <div className="space-y-6">
          {/* Recent Leads */}
          <div className="bg-card rounded-lg border border-border overflow-x-auto">
            <div className="p-4 flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Prospectos recientes</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Últimos 10 prospectos registrados</p>
              </div>
              <button
                onClick={() => navigate('/prospectos')}
                aria-label="Ver todos los prospectos"
                className="h-8 text-xs font-semibold text-muted-foreground hover:text-foreground border border-border bg-card px-3 rounded-lg hover:bg-muted transition-all duration-200 flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-2"
              >
                <span className="hidden sm:inline">Ver todos</span> <ArrowRight size={12} weight="bold" />
              </button>
            </div>

            {leadsRecientes.length === 0 ? (
              <EmptyState
                icon={Users}
                title="Sin prospectos registrados"
                description="Aún no hay prospectos en este proyecto. Saldrán aquí cuando alguien rellene un formulario de la web o los crees tú."
                action={
                  <button
                    onClick={() => navigate('/prospectos')}
                    className="text-xs font-semibold text-primary hover:underline focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-2 rounded"
                  >
                    Ir a Gestión de Prospectos
                  </button>
                }
              />
            ) : (
              <>
                <div className="hidden md:block">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-y">
                      <tr>
                        <th className="px-5 py-2.5 text-left text-xs text-muted-foreground">Nombre</th>
                        <th className="px-5 py-2.5 text-left text-xs text-muted-foreground">Email</th>
                        <th className="px-5 py-2.5 text-left text-xs text-muted-foreground">Origen</th>
                        <th className="px-5 py-2.5 text-left text-xs text-muted-foreground">Estado</th>
                        <th className="px-5 py-2.5 text-left text-xs text-muted-foreground">Gestor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leadsRecientes.map((lead) => (
                        <tr
                          key={lead.id}
                          className="border-b last:border-0 hover:bg-muted/50 transition-colors cursor-pointer"
                          onClick={() => setDrawerLeadId(lead.id)}
                        >
                          <td className="px-5 py-3 font-semibold">{lead.nombre}</td>
                          <td className="px-5 py-3 text-muted-foreground">{lead.email}</td>
                          <td className="px-5 py-3"><ChannelBadge channel={lead.origen} /></td>
                          <td className="px-5 py-3"><StatusBadge status={lead.estado} showIcon /></td>
                          <td className="px-5 py-3 text-muted-foreground">{lead.responsable_nombre || lead.gestor || 'Sin asignar'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y">
                  {leadsRecientes.map((lead) => (
                    <div
                      key={lead.id}
                      className="p-4 space-y-2 cursor-pointer active:bg-muted/50 transition-colors"
                      onClick={() => setDrawerLeadId(lead.id)}
                    >
                      <p className="text-sm font-semibold">{lead.nombre}</p>
                      <p className="text-sm text-muted-foreground">{lead.email}</p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={lead.estado} />
                        <ChannelBadge channel={lead.origen} />
                        <span className="text-xs text-muted-foreground">{lead.responsable_nombre || lead.gestor || 'Sin asignar'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </BloquePlegable>
      </div>
      )}
      {/* Cierra la caja de «Cifras» (#1441). */}
      </div>
      )}

      {/* Si se ha quitado algún bloque, se dice y se dice dónde volver a ponerlo
          (QA de #1420): si no, quien no se acuerde cree que han desaparecido. */}
      {quitados > 0 && (
        <p className="text-xs text-muted-foreground text-center">
          {quitados === 1 ? 'Tienes 1 bloque quitado' : `Tienes ${quitados} bloques quitados`} del Dashboard.{' '}
          <Link to="/preferencias" className="font-medium text-primary hover:underline">Ponerlos en Mis preferencias</Link>
        </p>
      )}

      <Suspense fallback={null}>
        <LeadDrawer
          leadId={drawerLeadId}
          open={drawerLeadId !== null}
          onClose={() => setDrawerLeadId(null)}
        />
      </Suspense>
    </div>
  );
}
