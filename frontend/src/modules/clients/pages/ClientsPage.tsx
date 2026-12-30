import { useEffect, useState, useCallback, lazy, Suspense, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { abrirChatCrm } from '@/shared/lib/abrirChatCrm';
import { telefonoParaWhatsapp } from '@/shared/lib/telefono';
import client from '@/shared/api/client';
import { useProjectContext } from '@/contexts/ProjectContext';
import { useIdsDelAmbito } from '@/shared/hooks/useAmbito';
import useUrlFilters from '@/shared/hooks/useUrlFilters';
// La de fechas de siempre, con la lectura de fechas sin hora: `new Date('2026-12-01')`
// se interpreta en UTC y en España cae en el día anterior («01 dic» salía «30 nov»).
// La columna «Última compra» ya no está en la lista (#1388); el dato sigue en el
// orden, en el filtro de fechas y en el CSV, que lleva la fecha de hoy en España.
import { formatFecha as fmtFecha, diasHasta, hoyEnMadrid } from '@/shared/lib/fechas';
import PageHeader from '@/shared/components/ui/PageHeader';
import { Pantalla } from '@/shared/components/ui/Seccion';
// El recorrido guiado de la pantalla (#941).
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import ComoVoy from '@/modules/reports/components/ComoVoy';
import EmptyState from '@/shared/components/ui/EmptyState';
import { Button } from '@/shared/components/ui/button';
import SkeletonTable from '@/shared/components/ui/SkeletonTable';
import { diaParaCsv } from '../lib/csvClientes';
import ClientsFiltersBar, { ESTADO_PAGO_LABELS, ESTADO_CUOTAS_LABELS } from '../components/ClientsFiltersBar';
import BarraFiltros from '@/shared/components/ui/BarraFiltros';
import CifrasClientes from '../components/CifrasClientes';
import SaludDeCobro from '../components/SaludDeCobro';
import ProximosCobros from '../components/ProximosCobros';
import AccesosClave from '@/shared/components/ui/AccesosClave';
import useCobrosClientes from '../hooks/useCobrosClientes';
import {
  UserCheck, EnvelopeSimple, WhatsappLogo, ShoppingCart, DownloadSimple, Trash, Plus,
  Wallet, Receipt, ChartLineUp, Prohibit, Rows, ChartBar,
} from '@phosphor-icons/react';

const RegisterSaleDialog = lazy(() => import('@/modules/sales/components/RegisterSaleDialog'));
import type { Client } from '@/shared/types';
import { useAuth } from '@/contexts/AuthContext';
import { ROLES_DE_GESTORA } from '@/shared/lib/roles';
import usePermission from '@/shared/hooks/usePermission';
import { etiquetaProducto } from '@/shared/lib/etiquetas';
import { useSuspensionesMoodleEncendidas } from '@/shared/lib/suspensionesMoodle';

function exportCSV(clients: Client[], filename: string, etiquetaPlural: string): void {
  const fmtNum = (n: number | string) => Number(n || 0).toFixed(2);
  const rows = [
    ['Nombre', 'Email', 'Teléfono', 'Gestora', etiquetaPlural, 'Cuotas totales', 'Cuotas pagadas', 'Cuotas pendientes', 'Próximo vencimiento', 'Compras', 'Facturado (€)', 'Cobrado (€)', 'Pendiente (€)', 'Última compra', 'Último contacto'],
    ...clients.map(c => [
      c.nombre || '',
      c.email || '',
      c.telefono || '',
      c.responsable_nombre || '',
      ((c.programas && c.programas.length ? c.programas : c.cursos) || []).join(' · '),
      Number(c.total_cuotas) || 0,
      Number(c.cuotas_pagadas) || 0,
      Number(c.cuotas_pendientes) || 0,
      diaParaCsv(c.proximo_vencimiento),
      c.conversiones,
      fmtNum(c.total_compras),
      fmtNum(c.total_pagado),
      fmtNum(c.pendiente),
      diaParaCsv(c.ultima_compra),
      diaParaCsv(c.last_interaction_at),
    ]),
  ];
  const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
import { toast } from '@/shared/hooks/useToast';
import { idsDelAmbito } from '@/shared/lib/ambitoInforme';

import { formatCurrency, euros } from '@/shared/lib/format';
import Segmentado from '@/shared/components/ui/Segmentado';
const ConversionDialog = lazy(() => import('@/modules/conversions/components/ConversionDialog'));
// AAAA-MM-DD que es un día del calendario (ni 2026-02-30 ni 2026-13-45).
function esDiaQueExiste(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [a, m, d] = v.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

const SoftDeleteDialog = lazy(() => import('@/modules/leads/components/SoftDeleteDialog'));

function fmt(n: number | string): string {
  // Con centimos: es lo facturado y lo pendiente de cada cliente.
  return formatCurrency(Number(n || 0));
}

// El plan de cuotas de un vistazo: cuántas hay, cuántas se han cobrado y
// cuántas quedan. Es lo que se mira para saber por dónde va un cliente.
function iniciales(nombre?: string | null) {
  return (nombre || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('');
}

function CeldaCuotas({ client: c }: { client: Client }) {
  const total = Number(c.total_cuotas) || 0;
  const pagadas = Number(c.cuotas_pagadas) || 0;
  const pendientes = Number(c.cuotas_pendientes) || 0;
  if (total === 0) return <span className="text-muted-foreground/60">Sin plan</span>;
  // Rediseño #1441 (pasada 3): una sola línea en gris, sin la pastilla azul ni los
  // dos colores; el detalle de pagadas/pendientes, al pasar el ratón.
  return (
    <span className="whitespace-nowrap text-muted-foreground" title={`${pagadas} pagadas · ${pendientes} pendientes`}>
      <span className="text-foreground">{pagadas}</span> de {total} {total === 1 ? 'cuota' : 'cuotas'}
    </span>
  );
}

// La primera cuota sin cobrar (#1388, como en ISEIE). El servidor manda la más
// antigua, así que puede haber pasado ya: entonces va en rojo y lo dice, para
// que no se lea igual una cuota de hace dos meses que una de la semana que viene.
function ProximoVencimiento({ fecha }: { fecha?: string | null }) {
  const texto = fmtFecha(fecha);
  if (!texto) return <span className="text-muted-foreground/60">—</span>;
  const dias = diasHasta(fecha);
  if (dias !== null && dias < 0) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-destructive-soft px-2 py-0.5 text-xs text-destructive" title="Esta cuota ya ha vencido y no consta cobrada">
        Vencida · {texto}
      </span>
    );
  }
  return <span className="whitespace-nowrap text-muted-foreground">{texto}</span>;
}

interface QuickActionsProps {
  client: Client;
  onUpsell?: (c: Client) => void;
  onDelete?: (c: Client) => void;
}

function QuickActions({ client: c, onUpsell, onDelete }: QuickActionsProps) {
  const navigate = useNavigate();
  const wa = telefonoParaWhatsapp(c.telefono);

  // Se abre el chat DENTRO del CRM. Antes esto lanzaba wa.me en otra pestaña:
  // se salia del CRM, no quedaba registro, y con varias sesiones enlazadas
  // abria la del navegador —que puede ser la personal— en vez de la del CRM.
  async function abrirAqui() {
    const destino = await abrirChatCrm({ leadId: c.id, telefono: c.telefono });
    if (!destino) {
      toast({
        title: 'No se ha podido abrir el chat',
        description: 'Comprueba en WhatsApp / Conexión que tu número sigue enlazado.',
        variant: 'destructive',
      });
      return;
    }
    navigate(destino);
  }

  return (
    <div className="flex items-center gap-0.5" onClick={e => e.stopPropagation()}>
      {wa && (
        <button type="button" onClick={() => abrirAqui()} title="WhatsApp" aria-label="Abrir WhatsApp"
          className="p-1.5 rounded hover:bg-success-soft text-muted-foreground hover:text-success-soft-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40">
          <WhatsappLogo size={14} weight="regular" />
        </button>
      )}
      {c.email && (
        <a href={`mailto:${c.email}`} title="Email" aria-label="Enviar email"
          className="p-1.5 rounded hover:bg-warning-soft text-muted-foreground hover:text-warning-soft-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40">
          <EnvelopeSimple size={14} weight="regular" />
        </a>
      )}
      {onUpsell && (
        <button onClick={() => onUpsell(c)} title="Nueva venta / upsell" aria-label="Registrar nueva venta o upsell"
          className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40">
          <ShoppingCart size={14} weight="regular" />
        </button>
      )}
      {onDelete && (
        <button onClick={() => onDelete(c)} title="Eliminar cliente (soft delete)" aria-label="Eliminar cliente"
          className="p-1.5 rounded hover:bg-destructive-soft text-muted-foreground hover:text-destructive transition-colors focus:outline-none focus:ring-2 focus:ring-destructive/40">
          <Trash size={14} weight="regular" />
        </button>
      )}
    </div>
  );
}

/** En la fila: sigue con una suspensión en Moodle (CRM#531), sin género (QA del 25/11/2026:
 * «Suspendido en Moodle» lo decía en masculino a todas). El motivo, en su ficha. */
function SuspendidoEnMoodle() {
  return (
    <span className="mt-0.5 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-destructive-soft px-1.5 py-0.5 text-[11px] font-semibold text-destructive-soft-foreground">
      <Prohibit size={10} weight="bold" aria-hidden /> Suspensión en Moodle
    </span>
  );
}

export default function ClientsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // La ficha recibe la lista con sus filtros para que «Clientes» vuelva a ella
  // (antes volvía a la lista sin filtros: QA de la #1406).
  const abrirFicha = (id: number) => navigate(`/clientes/${id}`, { state: { volverA: `/clientes${location.search}` } });
  const { user } = useAuth();
  const { can, veGestoras } = usePermission();
  const { activeProject, projects, isAllProjects, activeIssuer } = useProjectContext() as {
    activeProject: { id?: number | null; nombre?: string; isAll?: boolean };
    projects: Array<{ id: number }>;
    isAllProjects: boolean;
    activeIssuer: { id: number; nombre: string; campus: Array<{ id: number }> } | null;
  };
  const idsDelAmbito = useIdsDelAmbito();
  // Filtros persistidos en URL para deep-linking + refresh-safe.
  // En el servidor: search, resp(id), prod(id), estado_pago, cuotas, from, to (#1388:
  // el estado de pago se filtraba aquí, solo en la página cargada).
  const [urlFilters, setUrlFilters] = useUrlFilters({
    q: '',
    resp: '',
    prod: '',
    estado_pago: '',
    cuotas: '',
    // CRM#531: 'suspendidos' = solo los que siguen suspendidos en Moodle (en el servidor).
    moodle: '',
    from: '',
    to: '',
    sort: 'recent',
    page: 1,
    // Rediseño #1441 (pasada 3): «Lista» (por defecto) o «Cobros y ranking».
    vista: '',
  });
  const { q: search, resp: filterResp, prod: filterProducto, estado_pago: estadoPagoUrl, cuotas: cuotasUrl, moodle: filtroMoodle, from: fromUrl, to: toUrl, sort: sortBy, page } = urlFilters as {
    q: string; resp: string; prod: string; estado_pago: string; cuotas: string; moodle: string; from: string; to: string; sort: string; page: number;
  };
  // Con SUSPENSIONES_MOODLE_EN_PRODUCCION apagado, el filtro ni sale ni se manda.
  // Como los demás, un valor que no es del filtro (`?moodle=x`) se ignora.
  const conSuspensiones = useSuspensionesMoodleEncendidas();
  // Lista: las cifras, los filtros y los clientes. «Cobros y ranking»: el puesto del mes,
  // la salud del cobro, los próximos cobros y los accesos. Nada se ha quitado: cambia de vista.
  const vista: 'lista' | 'resumen' = (urlFilters as { vista?: string }).vista === 'resumen' ? 'resumen' : 'lista';
  const filterMoodle = conSuspensiones && filtroMoodle === 'suspendidos' ? filtroMoodle : '';
  // Un enlace viejo o escrito a mano (`?cuotas=vencidas`) se mandaba tal cual: el
  // servidor respondía 400 y la lista se quedaba vacía con el error en inglés. Lo
  // que no es una de las opciones del filtro se ignora.
  const filterEstadoPago = Object.hasOwn(ESTADO_PAGO_LABELS, estadoPagoUrl) ? estadoPagoUrl : '';
  const filterCuotas = Object.hasOwn(ESTADO_CUOTAS_LABELS, cuotasUrl) ? cuotasUrl : '';
  // Lo mismo con una fecha que no existe (`?from=2026-13-45`).
  const dateFrom = esDiaQueExiste(fromUrl) ? fromUrl : '';
  const dateTo = esDiaQueExiste(toUrl) ? toUrl : '';
  const setSearch = useCallback((v: string) => setUrlFilters({ q: v, page: 1 }), [setUrlFilters]);
  const setFilterResp = useCallback((v: string) => setUrlFilters({ resp: v, page: 1 }), [setUrlFilters]);
  const setFilterProducto = useCallback((v: string) => setUrlFilters({ prod: v, page: 1 }), [setUrlFilters]);
  const setFilterEstadoPago = useCallback((v: string) => setUrlFilters({ estado_pago: v, page: 1 }), [setUrlFilters]);
  const setFilterCuotas = useCallback((v: string) => setUrlFilters({ cuotas: v, page: 1 }), [setUrlFilters]);
  const setFilterMoodle = useCallback((v: string) => setUrlFilters({ moodle: v, page: 1 }), [setUrlFilters]);
  const setDateFrom = useCallback((v: string) => setUrlFilters({ from: v, page: 1 }), [setUrlFilters]);
  const setDateTo = useCallback((v: string) => setUrlFilters({ to: v, page: 1 }), [setUrlFilters]);
  const setSortBy = useCallback((v: string) => setUrlFilters({ sort: v, page: 1 }), [setUrlFilters]);
  const setPage = useCallback((v: number) => setUrlFilters({ page: v }), [setUrlFilters]);

  const [clients, setClients] = useState<Client[]>([]);
  const [totalBackend, setTotalBackend] = useState(0);
  const [loading, setLoading] = useState<boolean>(true);
  // Que la lista no haya cargado no es lo mismo que «Sin clientes» (QA de la #1406).
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [gestores, setGestores] = useState<Array<{ id: number; nombre: string }>>([]);
  const [productos, setProductos] = useState<Array<{ id: number; nombre: string }>>([]);
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [saleOpen, setSaleOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const PAGE_SIZE = 500;

  // Debounce búsqueda 350ms
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(search), 350);
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [search]);

  // Cargar gestores. Por permiso y alcance, no por rol (Diego, 25/11/2026): a la
  // líder de equipo no le salía el filtro. Las gestoras y las líderes de equipo (que también venden).
  useEffect(() => {
    if (!veGestoras) return;
    const projectFilter = !isAllProjects && activeProject?.id ? `&projectId=${activeProject.id}` : '';
    // alcance=comercial: a quien lleva un equipo, solo su equipo (QA 09/11/2026).
    Promise.all(ROLES_DE_GESTORA.map((rol) => client
      .get(`/users?active=true&role=${rol}&limit=100&alcance=comercial${projectFilter}`)
      .then((r) => (r.success ? (r.data as Array<{ id: number; nombre: string }>) || [] : []))
      .catch(() => [] as Array<{ id: number; nombre: string }>)))
      .then((listas) => setGestores(listas.flat().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))));
  }, [veGestoras, activeProject?.id, isAllProjects]);

  // Cargar productos del proyecto activo
  useEffect(() => {
    // Con «Todos» (-1) no hay un catálogo que pedir: era un 400 en cada visita (25/11).
    if (!(Number(activeProject?.id) > 0)) { setProductos([]); return; }
    client.get(`/products?projectId=${activeProject.id}&limit=500`).then((r) => {
      if (r.success) setProductos(((r.data as Array<{ id: number; nombre: string }>) || []));
    }).catch(() => setProductos([]));
  }, [activeProject?.id]);

  // Fetch principal con filtros server-side
  const abortRef = useRef<AbortController | null>(null);
  const fetchClients = useCallback(async () => {
    if (isAllProjects && (!projects || projects.length === 0)) return;
    // Con el ámbito aún sin cargar iría `projectIds=` vacío: 400 (CRM#859).
    if (isAllProjects && idsDelAmbito.length === 0) return;
    if (!isAllProjects && !activeProject?.id) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setErrorCarga(null);
    try {
      const params = new URLSearchParams();
      if (isAllProjects) {
        // Con una empresa elegida, «todos» son sus campus y ninguno mas.
        params.set('projectIds', idsDelAmbito.join(','));
      } else {
        params.set('projectId', String(activeProject.id));
      }
      // Cliente = lead con al menos una venta (conversión), sin importar su status.
      // Antes usaba status='convertido', que dejaba fuera a clientes reales cuyo
      // lead está en otro estado.
      params.set('conConversion', 'true');
      params.set('page', String(page));
      params.set('limit', String(PAGE_SIZE));
      // Recortado antes de mandarlo: el nombre pegado desde WhatsApp trae
      // espacios y el backend buscaba "% Javier%", que no casa con nadie.
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (filterResp === 'unassigned') params.set('unassigned', 'true');
      else if (filterResp) params.set('responsableId', filterResp);
      if (filterProducto) params.set('productId', filterProducto);
      // Los dos estados, en el servidor (#1388): así cuentan todos los clientes,
      // no solo los de la página que se ha cargado.
      if (filterEstadoPago) params.set('estadoPago', filterEstadoPago);
      if (filterCuotas) params.set('installmentStatus', filterCuotas);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      if (filterMoodle === 'suspendidos') params.set('suspendidoMoodle', 'true');
      const res = await client.get(`/leads?${params.toString()}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (res.success) {
        setTotalBackend(Number((res as { pagination?: { total?: number } }).pagination?.total) || 0);
        setClients(((res.data as Array<Client>) || []));
      }
    } catch (err: unknown) {
      const e = err as { name?: string; message?: string };
      if (e?.name === 'AbortError') return;
      setClients([]);
      setErrorCarga(e?.message || 'Error del servidor');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [activeProject?.id, isAllProjects, projects, page, debouncedSearch, filterResp, filterProducto, filterEstadoPago, filterCuotas, filterMoodle, dateFrom, dateTo, reloadKey]);

  useEffect(() => { fetchClients(); }, [fetchClients]);

  // El estado de pago ya lo filtra el servidor (#1388); aquí solo se ordena.
  const filtered: Client[] = [...clients].sort((a, b) => {
    if (sortBy === 'facturado') return (Number(b.total_compras) || 0) - (Number(a.total_compras) || 0);
    if (sortBy === 'cobrado') return (Number(b.total_pagado) || 0) - (Number(a.total_pagado) || 0);
    if (sortBy === 'pendiente') return (Number(b.pendiente) || 0) - (Number(a.pendiente) || 0);
    if (sortBy === 'nombre') return (a.nombre || '').localeCompare(b.nombre || '');
    const ua = a.ultima_compra ? new Date(a.ultima_compra).getTime() : 0;
    const ub = b.ultima_compra ? new Date(b.ultima_compra).getTime() : 0;
    return ub - ua;
  });

  const hasActiveFilters = !!(search.trim() || filterResp || filterProducto || filterEstadoPago || filterCuotas || filterMoodle || dateFrom || dateTo);
  const clearAllFilters = useCallback(() => {
    (setUrlFilters as unknown as { reset: () => void }).reset();
  }, [setUrlFilters]);
  const totalPages = Math.max(1, Math.ceil(totalBackend / PAGE_SIZE));

  // Lo que está pendiente de cobrar. Va aparte de la lista porque el endpoint
  // que lo sabe es el de contabilidad, y trae todo sin paginar: así las
  // columnas de abajo hablan de todo el proyecto y no de la página.
  // Sin «Por cobrar» ni se pide ni se pinta: el servidor da 403 (#631).
  const veCobros = can('accounting.por_cobrar');
  const { items: cobros, tramos } = useCobrosClientes({
    projectId: isAllProjects ? null : (activeProject?.id ?? null),
    responsableId: filterResp,
    activo: veCobros,
  });

  const totalFacturado = filtered.reduce((s, c) => s + Number(c.total_compras), 0);
  const totalCobrado = filtered.reduce((s, c) => s + Number(c.total_pagado), 0);
  const totalPendiente = filtered.reduce((s, c) => s + Number(c.pendiente), 0);

  // Como llama ESTE proyecto a lo que vende: «Formaciones» en Psiko,
  // «Planes» en una plataforma de IA. Con varios proyectos a la vez no hay uno
  // que valga, y entonces dice «Productos».
  const etiqueta = etiquetaProducto(activeProject);

  const [upsellLead, setUpsellLead] = useState<Client | null>(null);
  const [deleteClient, setDeleteClient] = useState<Client | null>(null);

  function handleUpsell(c: Client): void {
    setUpsellLead(c);
  }

  function handleDelete(c: Client): void {
    setDeleteClient(c);
  }

  function handleUpsellCreated() {
    setUpsellLead(null);
    toast({ title: 'Venta registrada', description: 'Se actualizó el historial del cliente' });
    setReloadKey((k) => k + 1);
  }

  return (
    /* El margen de scroll de lo que señala el recorrido (#941): que la barra
       fija de arriba no tape el principio de lo señalado. */
    <Pantalla className="max-sm:[&_[data-recorrido]]:scroll-mt-64">
      {/* La accion principal va DENTRO de la cabecera, como «Nuevo prospecto» en
          Prospectos. Estaba al lado y por fuera: desde el marco del #33 la
          cabecera sube a la barra de arriba y el boton se quedaba solo en medio
          del contenido, sin el titulo al que acompanaba. */}
      <PageHeader
        title="Clientes"
        subtitle={`Prospectos convertidos en ${activeIssuer ? `${activeIssuer.nombre} (${activeIssuer.campus.length} campus)` : (activeProject?.nombre || 'todos los proyectos')} — ${hasActiveFilters ? `${filtered.length} de ${totalBackend} (filtrados)` : `${totalBackend} ${totalBackend === 1 ? 'cliente' : 'clientes'}`}`}
        actions={(
          <>
            <VerRecorrido id="clientes" listo={!loading} />
            <Segmentado
              etiqueta="Vista"
              recorrido="clientes-vista"
              alto="h-8"
              soloIconoEnMovil
              valor={vista}
              onCambiar={(v) => setUrlFilters({ vista: v === 'resumen' ? 'resumen' : '' })}
              opciones={[
                { clave: 'lista', texto: 'Lista', icono: <Rows size={16} aria-hidden="true" /> },
                { clave: 'resumen', texto: 'Cobros y ranking', icono: <ChartBar size={16} aria-hidden="true" /> },
              ]}
            />
            {activeProject?.id && !isAllProjects && can('clients.create') && (
              <Button
                type="button"
                data-recorrido="clientes-nueva"
                onClick={() => setSaleOpen(true)}
                className="whitespace-nowrap"
              >
                <Plus size={16} />
                <span className="hidden sm:inline">Registrar venta</span>
                <span className="sm:hidden">Vender</span>
              </Button>
            )}
          </>
        )}
      />

      {/* La misma tarjeta que en Prospectos: aquí se mira lo que ya se cerró,
          y el porcentaje de cierre es justo lo que explica esta lista. */}
      {/* La forma nueva (pasada 2): lo que no es franja ni lista lleva el borde de la página. */}
      <Suspense fallback={null}>
        <RegisterSaleDialog
          open={saleOpen}
          project={activeProject?.id
            ? { id: activeProject.id, nombre: activeProject.nombre }
            : null}
          onClose={() => setSaleOpen(false)}
          onSaved={() => setReloadKey((k) => k + 1)}
        />
      </Suspense>

      <CifrasClientes
        totalClientes={totalBackend}
        facturado={totalFacturado}
        cobrado={totalCobrado}
        pendiente={totalPendiente}
      />

      {/* Pasada 3: primero las cifras (igual que en «Lista»), luego el equipo en una
          fila, sin caja, y debajo el cobro en dos columnas separadas por aire. */}
      {vista === 'resumen' && (
      <div className="border-b border-border px-4 py-5 empty:hidden lg:px-6">
        <ComoVoy compacto />
      </div>
      )}

      {/* El reparto del cobro manda porque es lo que más se mira. Antes aquí se pasaba de las cifras a la tabla directamente:
          no había forma de saber qué tocaba cobrar sin irse a Contabilidad. */}
      {/* 17/12 (saturación): la tercera columna, «Accesos clave», repetía el menú y
          empujaba la lista fuera de la pantalla. Quedan dos columnas y los mismos
          accesos en una fila de enlaces debajo, dentro del mismo paso del recorrido. */}
      {vista === 'resumen' && (
      <section data-recorrido="clientes-cobros" className="space-y-6 px-4 py-6 lg:px-6">
        {veCobros && (
          <div className="grid grid-cols-1 gap-x-12 gap-y-8 xl:grid-cols-2">
            <SaludDeCobro
              tramos={tramos}
              onVerPorCobrar={() => navigate('/finanzas/por-cobrar')}
            />
            <ProximosCobros
              cobros={cobros}
              onAbrir={(leadId) => navigate(`/clientes/${leadId}`)}
              onVerTodos={() => navigate('/finanzas/por-cobrar')}
            />
          </div>
        )}
        <AccesosClave
          variante="fila"
          accesos={[
            // Pasada 1: fuera lo que ya está a un clic en esta misma pantalla.
            // «Solicitud de admisión» es la pestaña de arriba (sale con la
            // misma condición, `ofreceMatriculas`), y «Por cobrar» son los
            // botones de Salud de cobro y Próximos cobros. Si esos dos bloques
            // no salen, el acceso se queda.
            ...(!veCobros ? [
              { label: 'Por cobrar', detail: 'Cuotas pendientes', icon: Wallet, to: '/finanzas/por-cobrar' },
            ] : []),
            { label: 'Ventas', detail: 'Registrar y consultar', icon: Receipt, to: '/finanzas/ventas' },
            { label: 'Reportes', detail: 'Números descargables', icon: ChartLineUp, to: '/informes' },
          ]}
        />
      </section>
      )}

      {vista === 'lista' && (<>

      {/* Barra de filtros FUERA del card de la tabla: el card lleva overflow-hidden
          (para recortar las esquinas de la tabla) y eso recortaba el popover de
          "Filtros". Va como fila propia encima del card, igual que en Prospectos. */}
      {/* Arriba solo el buscador, como en Prospectos desde el 23/09 (Diego: «mete
          esos filtros allí»). Gestora, estado de pago y orden salían aquí Y otra vez
          dentro de «Filtros»: dos sitios donde mirar qué había puesto (repaso del
          15/09, rescatado de la PR #153 de Fabián). Ahora van solo dentro, y lo que
          esté puesto lo cantan el número del botón y las píldoras de al lado. */}
      {/* El buscador, los filtros y el CSV: un solo paso del recorrido (#941). */}
      {/* Pasada 1: buscador, filtros y CSV en una sola fila; si no cabe, baja. */}
      <div data-recorrido="clientes-filtros" className="border-b border-border bg-card px-4 py-2.5 lg:px-6">
      <BarraFiltros
        busqueda={search}
        onBusqueda={setSearch}
        placeholder="Buscar por nombre, email, teléfono o ID de ficha"
        desplegables={[]}
        hayFiltros={hasActiveFilters}
        onLimpiar={clearAllFilters}
        onActualizar={() => setReloadKey((k) => k + 1)}
        actualizando={loading}
        extra={(
          <>
            <ClientsFiltersBar
              user={user}
              search={search} setSearch={setSearch}
              filterResp={filterResp} setFilterResp={setFilterResp}
              filterProducto={filterProducto} setFilterProducto={setFilterProducto}
              filterEstadoPago={filterEstadoPago} setFilterEstadoPago={setFilterEstadoPago}
              filterCuotas={filterCuotas} setFilterCuotas={setFilterCuotas}
              dateFrom={dateFrom} setDateFrom={setDateFrom}
              dateTo={dateTo} setDateTo={setDateTo}
              sortBy={sortBy} setSortBy={setSortBy}
              gestores={gestores}
              productos={productos}
              totalBackend={totalBackend}
              filteredCount={filtered.length}
              filterMoodle={filterMoodle}
              setFilterMoodle={conSuspensiones ? setFilterMoodle : undefined}
            />
            {filtered.length > 0 && can('clients.export') && (
              <button
                onClick={() => exportCSV(filtered, `clientes-${activeProject?.nombre || 'crm'}-${hoyEnMadrid()}.csv`, etiqueta.plural)}
                title="Exportar CSV"
                className="h-8 px-3 rounded-md border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground flex items-center gap-1.5 text-xs font-medium"
              >
                <DownloadSimple size={14} weight="bold" /> <span className="hidden sm:inline">CSV</span>
              </button>
            )}
          </>
        )}
      />
      </div>

      {/* La lista sin caja, de borde a borde; la primera columna, a 24 del borde como en Prospectos. */}
      <div data-recorrido="clientes-lista" className="border-b border-border bg-card overflow-hidden lg:[&_td:first-child]:pl-6 lg:[&_th:first-child]:pl-6">
        {loading ? (
          <SkeletonTable rows={5} columns={6} className="border-0 rounded-none" />
        ) : errorCarga ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-semibold text-foreground">No se han podido cargar los clientes</p>
            <p className="text-sm text-muted-foreground">{errorCarga}</p>
            <Button type="button" variant="outline" onClick={() => fetchClients()}>Reintentar</Button>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={UserCheck}
            title="Sin clientes"
            description="Los prospectos marcados como 'convertido' aparecerán aquí con su historial de compras"
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              {/* Rediseño #1441 (pasada 3), como Cobros en la propuesta: filas de una línea
                  (40 px), texto normal y gris para lo secundario, sin negritas ni pastillas de
                  color salvo «vencida». El correo y el teléfono, al pasar el ratón por el nombre
                  (y en la ficha, el CSV y la búsqueda); las acciones aparecen en la fila al
                  pasar el ratón o al llegar con el teclado, en el sitio de «Último contacto». */}
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left px-4 h-10 text-sm font-normal text-muted-foreground pl-6">Cliente</th>
                    <th className="text-left px-4 h-10 text-sm font-normal text-muted-foreground">{etiqueta.plural}</th>
                    <th className="text-left px-4 h-10 text-sm font-normal text-muted-foreground">Gestora</th>
                    {/* Con varios campus a la vez, de cuál es cada cliente (QA de la #1406, como Prospectos). */}
                    {isAllProjects && <th className="text-left px-4 h-10 text-sm font-normal text-muted-foreground">Campus</th>}
                    <th className="hidden 2xl:table-cell text-left px-4 h-10 text-sm font-normal text-muted-foreground">Cuotas</th>
                    <th className="text-right px-4 h-10 text-sm font-normal text-muted-foreground">Facturado</th>
                    <th className="text-right px-4 h-10 text-sm font-normal text-muted-foreground">Pendiente</th>
                    <th className="text-left px-4 h-10 text-sm font-normal text-muted-foreground">Próxima cuota</th>
                    <th className="text-right px-4 h-10 text-sm font-normal text-muted-foreground pr-6">Último&nbsp;contacto</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c) => {
                    // El programa contratado; si no hay venta todavía, el que pidió.
                    const progs = (c.programas && c.programas.length ? c.programas : c.cursos) || [];
                    const contacto = [c.email, c.telefono].filter(Boolean).join(' · ');
                    return (
                    <tr key={c.id} className="group border-b last:border-0 hover:bg-muted/40 focus-within:bg-muted/40 cursor-pointer" onClick={() => abrirFicha(c.id)}>
                      <td className="pl-6 pr-4 h-10">
                        <div className="flex items-center gap-2.5 min-w-[11rem]" title={contacto || undefined}>
                          <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground">
                            {iniciales(c.nombre)}
                          </span>
                          <span className="font-medium truncate max-w-[12rem] 2xl:max-w-[16rem]">{c.nombre}</span>
                          {c.suspendido_moodle && <SuspendidoEnMoodle />}
                        </div>
                      </td>
                      <td className="px-4 h-10">
                        {progs.length > 0 ? (
                          <span className="flex items-center gap-1.5 max-w-[10rem] 2xl:max-w-[16rem]" title={progs.join(' · ')}>
                            <span className="truncate">{progs[0]}</span>
                            {progs.length > 1 && <span className="shrink-0 text-muted-foreground">+{progs.length - 1}</span>}
                          </span>
                        ) : <span className="text-muted-foreground/60">—</span>}
                      </td>
                      <td className="px-4 h-10 text-muted-foreground whitespace-nowrap">{c.responsable_nombre || '—'}</td>
                      {isAllProjects && <td className="px-4 h-10 text-muted-foreground whitespace-nowrap">{c.proyecto_nombre || '—'}</td>}
                      {/* Sin la columna «Compras» (#1388): el número de ventas ya lo
                          dicen «Facturado» y «Cuotas», y está en la ficha. */}
                      <td className="hidden 2xl:table-cell px-4 h-10"><CeldaCuotas client={c} /></td>
                      <td className="px-4 h-10 text-right tabular-nums whitespace-nowrap">{euros(c.total_compras || 0)}</td>
                      <td className={`px-4 h-10 text-right tabular-nums whitespace-nowrap ${Number(c.pendiente) > 0 ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>
                        {Number(c.pendiente) > 0 ? euros(c.pendiente) : '—'}
                      </td>
                      <td className="px-4 h-10"><ProximoVencimiento fecha={c.proximo_vencimiento} /></td>
                      <td className="pl-4 pr-6 h-10 text-right whitespace-nowrap">
                        <span className="text-muted-foreground group-hover:hidden group-focus-within:hidden">
                          {c.last_interaction_at ? fmtFecha(c.last_interaction_at) : 'Sin contacto'}
                        </span>
                        <span className="hidden justify-end group-hover:flex group-focus-within:flex">
                          <QuickActions client={c} onUpsell={can('clients.create') ? handleUpsell : undefined} onDelete={can('clients.delete') ? handleDelete : undefined} />
                        </span>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-border">
              {filtered.map((c) => (
                <div
                  key={c.id}
                  onClick={() => abrirFicha(c.id)}
                  className="p-4 space-y-2 cursor-pointer active:bg-muted/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{c.nombre}</div>
                    {c.suspendido_moodle && <SuspendidoEnMoodle />}
                    <div className="text-xs text-muted-foreground truncate">{c.email}</div>
                  </div>
                  {c.cursos && c.cursos.length > 0 && (
                    <div className="text-xs text-foreground">
                      <span className="text-muted-foreground">{etiqueta.singular}: </span>
                      {c.cursos[0]}{c.cursos.length > 1 ? ` +${c.cursos.length - 1}` : ''}
                    </div>
                  )}
                  {/* Las cuotas también en el móvil (#1388, como en ISEIE): la misma
                      celda que en la tabla, con sus pagadas y pendientes. */}
                  <CeldaCuotas client={c} />
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <div className="text-xs text-muted-foreground">Facturado</div>
                      <div className="tabular-nums font-semibold">{fmt(c.total_compras)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Pendiente</div>
                      <div className={`tabular-nums font-semibold ${Number(c.pendiente) > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>{fmt(c.pendiente)}</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-border/60">
                    <div className="flex flex-col gap-0.5 text-xs">
                      {isAllProjects && c.proyecto_nombre && <span className="text-muted-foreground">Campus: <span className="text-foreground">{c.proyecto_nombre}</span></span>}
                      {c.proximo_vencimiento && <span className="text-muted-foreground">Próxima cuota: <ProximoVencimiento fecha={c.proximo_vencimiento} /></span>}
                      {c.last_interaction_at &&<span className="text-muted-foreground">Contacto: <span className="text-foreground">{fmtFecha(c.last_interaction_at)}</span></span>}
                    </div>
                    <QuickActions client={c} onUpsell={can('clients.create') ? handleUpsell : undefined} onDelete={can('clients.delete') ? handleDelete : undefined} />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Paginación server-side */}
        {totalBackend > PAGE_SIZE && (
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-border text-xs lg:px-6">
            <span className="text-muted-foreground">
              Página <strong className="text-foreground">{page}</strong> de <strong className="text-foreground">{totalPages}</strong> · {totalBackend} {totalBackend === 1 ? 'cliente' : 'clientes'} en total
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page <= 1 || loading}
                className="h-8 px-3 rounded-md border border-border bg-card hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed font-semibold"
              >
                ← Anterior
              </button>
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page >= totalPages || loading}
                className="h-8 px-3 rounded-md border border-border bg-card hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed font-semibold"
              >
                Siguiente →
              </button>
            </div>
          </div>
        )}
      </div>

      </>)}

      {/* Nueva venta / upsell — dialog inline */}
      <Suspense fallback={null}>
        <ConversionDialog
          open={!!upsellLead}
          onClose={() => setUpsellLead(null)}
          lead={upsellLead}
          projectId={activeProject?.id}
          onCreated={handleUpsellCreated}
        />
      </Suspense>

      {/* Soft delete (solo superadmin) — reusa el mismo dialog que ficha de lead */}
      <Suspense fallback={null}>
        <SoftDeleteDialog
          open={!!deleteClient}
          lead={deleteClient}
          onClose={() => setDeleteClient(null)}
          onDeleted={() => {
            setClients((prev) => prev.filter((x) => x.id !== deleteClient?.id));
            setDeleteClient(null);
            toast({ title: 'Cliente eliminado' });
          }}
        />
      </Suspense>
    </Pantalla>
  );
}
