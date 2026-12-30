import SaludComercial from '../components/SaludComercial';
import CifrasProspectos from '../components/CifrasProspectos';
import SiguientesAcciones from '../components/SiguientesAcciones';
import AccesosClave from '@/shared/components/ui/AccesosClave';
import PageHeader from '@/shared/components/ui/PageHeader';
import ComoVoy from '@/modules/reports/components/ComoVoy';
import { useState, useEffect, useMemo, useRef, useContext, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { HuecoPestanas } from '../lib/huecoPestanas';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLeads } from '../hooks/useLeads';
import { useWhatsappTemplates } from '../hooks/useWhatsappTemplates';
import LeadFormDialog from '../components/LeadFormDialog';
import { toast } from '@/shared/hooks/useToast';
import { useAuth } from '@/contexts/AuthContext';
import { useProjectContext } from '@/contexts/ProjectContext';
import { useProducts } from '@/modules/products/hooks/useProducts';
import client from '@/shared/api/client';
import { cn } from '@/shared/lib/utils';
import NombreGestora from '@/modules/users/components/NombreGestora';
import {
  MagnifyingGlass,
  Plus,

  CaretLeft,
  CaretRight,
  Users,
  WarningCircle,
  Notepad,
  PlugsConnected,
  CaretDown,
  EnvelopeSimple,
  WhatsappLogo,
  CheckCircle,
  CalendarPlus,
  Lightning,
  UploadSimple,
  ChatCircleText,
  DownloadSimple,
  ArrowsClockwise,
  Trash,
  Flag,
  ChartLineUp,
  Receipt,
  Kanban,
  Export,
  GitMerge,
  ArrowClockwise,
} from '@phosphor-icons/react';

const ProjectSettingsDialog = lazy(() => import('@/modules/settings/components/ProjectSettingsDialog'));
const ConversionDialog = lazy(() => import('@/modules/conversions/components/ConversionDialog'));
const CsvImportDialog = lazy(() => import('../components/CsvImportDialog'));
const LeadDrawer = lazy(() => import('../components/LeadDrawer'));
const EnrollSequenceModal = lazy(() => import('../components/EnrollSequenceModal'));
const ContactedDialog = lazy(() => import('../components/ContactedDialog'));
const SoftDeleteDialog = lazy(() => import('../components/SoftDeleteDialog'));
const SpamReportDialog = lazy(() => import('../components/SpamReportDialog'));
const ExportDialog = lazy(() => import('@/shared/components/export/ExportDialog'));
const WasapiExportDialog = lazy(() => import('../components/WasapiExportDialog'));
import StatusBadge, { STATUS_LABELS, STATUS_KEYS } from '@/shared/components/ui/StatusBadge';
import QuickStatusChange from '../components/QuickStatusChange';
import ChannelBadge, { CHANNEL_LABELS } from '@/shared/components/ui/ChannelBadge';
import SearchableSelect from '@/shared/components/ui/SearchableSelect';
import MultiProjectPicker from '@/shared/components/ui/MultiProjectPicker';
import DateRangeFilter from '../components/DateRangeFilter';
import LeadFlagBadge from '../components/LeadFlagBadge';
import EmptyState from '@/shared/components/ui/EmptyState';
import LeadsFiltersBar from '../components/LeadsFiltersBar';
import QuickActions from '../components/QuickActions';
import FilaProspectoMovil from '../components/FilaProspectoMovil';
import ReminderQuickDialog from '../components/ReminderQuickDialog';
import BulkActionBar from '../components/BulkActionBar';
import usePermission from '@/shared/hooks/usePermission';
import { puedeEliminarLead, type LeadParaEliminar } from '../lib/puedeEliminar';
import { usePorQueNo } from '@/shared/lib/faltaPermiso';
import { getLeadPriority, getPriorityStyle } from '../lib/leadPriority';
import { getLeadExportColumns } from '../lib/leadFormat';
import { hoyEnMadrid, conMayuscula, cuandoEntro, cuandoToca } from '@/shared/lib/fechas';
import { etiquetaCampusPais } from '@/shared/lib/paises';
import { formatFecha } from '../lib/leadFormat';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import Chip from '@/shared/components/ui/Chip';
import Iniciales from '@/shared/components/ui/Iniciales';
import MenuAcciones, { OpcionMenu, SeparadorMenu } from '@/shared/components/ui/MenuAcciones';
import { Tabla, Th, Td, Fila } from '@/shared/components/ui/Tabla';
import BloquePlegable from '@/shared/components/ui/BloquePlegable';
// El panel de «proximo gestor» se retiro: predecia con el round-robin del CRM
// y quien reparte es Make. Se cambio por el de abajo, que enseña lo que ha
// pasado en vez de lo que va a pasar. El componente viejo sigue en el repo.
import UltimoLeadAsignado from '../components/UltimoLeadAsignado';
import LoQueTocaHoyYManana from '../components/LoQueTocaHoyYManana';
// El recorrido guiado de la pantalla (#928): señala, paso a paso, cada parte.
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import useEsMovil from '@/shared/hooks/useEsMovil';
import { useIdsDelAmbito, useProyectosDelAmbito } from '@/shared/hooks/useAmbito';


// La casilla de la tabla: 14 px, en gris hasta que se marca.
const CASILLA = 'h-3.5 w-3.5 cursor-pointer rounded accent-primary align-middle opacity-60 checked:opacity-100 indeterminate:opacity-100';

function SkeletonRow() {
  return (
    <tr className="animate-pulse">
      <Td><div className="h-3.5 w-3.5 rounded bg-muted" /></Td>
      <Td><div className="flex items-center gap-[9px]"><div className="h-6 w-6 rounded-full bg-muted" /><div className="h-4 w-32 rounded bg-muted" /></div></Td>
      <Td><div className="h-5 w-20 rounded-[10px] bg-muted" /></Td>
      <Td><div className="h-4 w-40 rounded bg-muted" /></Td>
      <Td><div className="h-4 w-24 rounded bg-muted" /></Td>
      <Td><div className="h-4 w-16 rounded bg-muted" /></Td>
      <Td><div className="h-4 w-16 rounded bg-muted" /></Td>
      <Td />
    </tr>
  );
}

export default function LeadsPage() {
  // Sube cuando algo mueve la cola del reparto y el panel tiene que releer.
  const [colaSenal, setColaSenal] = useState(0);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { can, veGestoras } = usePermission();
  // Eliminar: por permiso y con el alcance del servidor (CRM#1220). La lista
  // trae `puede_eliminar` en cada fila: la líder de equipo, también los de su
  // equipo; la gestora (#204), los suyos sin venta. El servidor lo vuelve a mirar.
  const puedeEliminar = (l: LeadParaEliminar) => puedeEliminarLead(l, can, user?.id);
  // Por qué no, para la papelera apagada (CRM#1341): el motivo lo trae cada fila del servidor.
  const porQueNo = usePorQueNo();
  const {
    leads, stats, total, page, totalPages,
    setPage, search, setSearch,
    filterEstado, setFilterEstado,
    filterSeguimiento, setFilterSeguimiento,
    filterPaso, setFilterPaso,
    filterOrigen, setFilterOrigen,
    filterPais, setFilterPais,
    filterResponsable, setFilterResponsable,
    filterProducto, setFilterProducto,
    selectedProjectIds, setSelectedProjectIds,
    dateFrom, dateTo, setDateRange,
    sortMode, setSortMode,
    sortDir, setSortDir,
    fetchAllForExport,
    filterDup, setFilterDup,
    filterReincidente, setFilterReincidente,
    loading, error, refetch,
    setFilterEstadoSinRapido, quitarFiltros,
  } = useLeads();

  const { activeProject, projects, activeIssuerId } = useProjectContext();
  /**
   * El ámbito de «Lo que toca»: un campus, o los de la empresa.
   *
   * `-1` es «todos los proyectos», un valor interno del CRM: mandarlo pediría
   * el proyecto número menos uno. Con una empresa puesta van sus campus, que
   * es lo que el servidor sabe sumar.
   */
  const idsDelAmbito = useIdsDelAmbito();
  const proyectoDeLaCola = activeProject?.id && activeProject.id !== -1 ? activeProject.id : null;
  const campusCsv = !proyectoDeLaCola && activeIssuerId && idsDelAmbito.length
    ? idsDelAmbito.join(',')
    : null;
  // Los campus que ofrece el filtro «Proyecto» y el export: los de la empresa
  // elegida arriba, o todos los suyos sin los de pruebas (#346). Antes era la
  // lista entera: con CEDIA salían ICTESS, Academia IA y Pruebas.
  const campusDelAmbito = useProyectosDelAmbito<{ id: number; nombre?: string; sociedad_emisora_id?: number | null; es_prueba?: boolean }>();

  // Columna "Proyecto" visible siempre que el usuario tenga >1 proyecto asignado
  // (no solo en modo multi). Util para saber a qué proyecto pertenece cada lead.
  const showProjectColumn = (projects?.length || 0) > 1;
  // Programas del filtro: con proyecto concreto activo, los suyos; en "Todos"
  // solo si el filtro Proyecto tiene EXACTAMENTE un proyecto seleccionado.
  const productsPid = activeProject?.id && activeProject.id > 0
    ? activeProject.id
    : (selectedProjectIds.length === 1 ? selectedProjectIds[0] : null);
  const { products } = useProducts(productsPid);
  const { templates: waTemplates } = useWhatsappTemplates(activeProject?.id);

  // Auto-polling de leads nuevos cada 30s + detección de nuevos por id
  const lastSeenIdsRef = useRef<Set<number>>(new Set());
  const [newCount, setNewCount] = useState(0);
  useEffect(() => {
    // Inicializar set en primera carga
    if (leads.length > 0 && lastSeenIdsRef.current.size === 0) {
      lastSeenIdsRef.current = new Set(leads.map((l) => l.id));
    }
  }, [leads]);
  useEffect(() => {
    if (!activeProject?.id) return;
    const id = setInterval(() => { refetch(); }, 30000);
    return () => clearInterval(id);
  }, [activeProject?.id, refetch]);
  // Detectar nuevos tras cada refetch
  useEffect(() => {
    if (!leads.length || lastSeenIdsRef.current.size === 0) return;
    const seen = lastSeenIdsRef.current;
    const fresh = leads.filter((l) => !seen.has(l.id));
    if (fresh.length > 0) {
      setNewCount((c) => c + fresh.length);
      toast({ title: `${fresh.length} prospecto${fresh.length > 1 ? 's' : ''} nuevo${fresh.length > 1 ? 's' : ''}`, description: fresh[0].nombre });
      fresh.forEach((l) => seen.add(l.id));
    }
  }, [leads]);

  const [formOpen, setFormOpen] = useState(false);
  const [configTab, setConfigTab] = useState(null); // 'campos' | 'webhook' | null
  // Importar y la configuración de la captación, como hasta ahora: solo admin.
  const esAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const [gestores, setGestores] = useState([]);
  const [convertingLead, setConvertingLead] = useState(null);
  const [confirmingContact, setConfirmingContact] = useState(null);
  const [reminderLead, setReminderLead] = useState(null);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [drawerLeadId, setDrawerLeadId] = useState(null);
  const [enrollLeadId, setEnrollLeadId] = useState(null);
  const [deletingLead, setDeletingLead] = useState<any>(null);
  const [reportingSpamLead, setReportingSpamLead] = useState<any>(null);
  const [exportOpen, setExportOpen] = useState(false);
  // El listado va paginado; el export debe llevarse TODO lo filtrado, así que
  // pedimos todas las filas al backend antes de abrir el diálogo.
  const [exportRows, setExportRows] = useState([]);
  const [exportLoading, setExportLoading] = useState(false);
  // Alcance del export, decidido EN EL DIÁLOGO: qué proyectos y si se respetan
  // los filtros activos ('filtros') o se exporta todo del proyecto ('todos').
  const [expProjectIds, setExpProjectIds] = useState([]);
  const [expScope, setExpScope] = useState('filtros'); // 'filtros' | 'todos'

  // Proyectos elegibles para el export (con nombre).
  const exportableProjects = campusDelAmbito;

  // Token para evitar que respuestas lentas de un cálculo anterior pisen al
  // último (al cambiar rápido de proyecto/alcance se combinaban datos).
  const exportReqRef = useRef(0);
  async function recomputeExport(projectIds, scope) {
    const myReq = ++exportReqRef.current;
    setExportLoading(true);
    // Sin proyectos elegidos no hay nada que traer.
    if (!projectIds || projectIds.length === 0) {
      setExportRows([]);
      if (exportReqRef.current === myReq) setExportLoading(false);
      return;
    }
    try {
      const ignoreFilters = scope === 'todos';
      const todos = await fetchAllForExport({ projectIds, ignoreFilters });
      if (exportReqRef.current !== myReq) return; // llegó una petición más nueva → descartar
      // Los filtros rápidos son client-side: solo aplican en modo 'filtros'.
      setExportRows(todos);
    } catch (err) {
      if (exportReqRef.current === myReq) toast({ title: 'No se pudo preparar el export', description: err?.message, variant: 'destructive' });
    } finally { if (exportReqRef.current === myReq) setExportLoading(false); }
  }

  async function abrirExport() {
    // Por defecto = lo que estás viendo: proyectos de la vista actual + con filtros.
    const defIds = activeProject?.id && activeProject.id > 0
      ? [activeProject.id]
      : (selectedProjectIds.length > 0 ? selectedProjectIds : exportableProjects.map((p) => p.id));
    setExpProjectIds(defIds);
    setExpScope('filtros');
    setExportOpen(true);
    await recomputeExport(defIds, 'filtros');
  }

  function toggleExportProject(id) {
    const next = expProjectIds.includes(id) ? expProjectIds.filter((x) => x !== id) : [...expProjectIds, id];
    setExpProjectIds(next);
    recomputeExport(next, expScope);
  }
  function setExportScope(scope) {
    setExpScope(scope);
    recomputeExport(expProjectIds, scope);
  }
  const [wasapiOpen, setWasapiOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]); // bulk actions
  const [, setBulkAction] = useState(null); // null | 'reassign' | 'status' | 'export'
  const [bulkLoading, setBulkLoading] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const huecoPestanas = useContext(HuecoPestanas);
  const esMovil = useEsMovil();
  // Se lee de la dirección, sin copia en un useState: volver a Prospectos desde el
  // menú cambia solo la búsqueda (la pantalla no se monta otra vez) y la copia
  // dejaba el chip marcado con la lista sin filtrar (CRM#1523, QA ronda 1).
  const quickFilter = searchParams.get('qf') || ''; // '' | 'urgent' | 'overdue' | 'today' | 'no-contact'

  // Filtros rápidos que YA filtran por estado internamente → no se combinan
  // con el filtro "Estado" (se desactiva el otro y se avisa).
  const QF_INCOMPATIBLE_ESTADO = { urgent: 'Necesitan acción hoy', 'no-contact': 'Sin contacto' };

  // Sincronizar filtro con URL para deep-linking desde el Dashboard.
  // BUGFIX: antes hacía setSearchParams({qf}) y BORRABA el resto de filtros de
  // la URL (estado, gestor, fechas, búsqueda...) — por eso "se mezclaban".
  function setQuickFilter(v) {
    setSelectedIds([]);
    const clearEstado = !!(v && QF_INCOMPATIBLE_ESTADO[v] && filterEstado);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (v) next.set('qf', v); else next.delete('qf');
      if (clearEstado) next.delete('estado');
      // Otro tramo, otra lista: a la página 1, como cualquier otro filtro (CRM#1523).
      next.delete('page');
      return next;
    }, { replace: true, preventScrollReset: true });
    if (clearEstado) {
      toast({ title: 'Filtro "Estado" desactivado', description: `"${QF_INCOMPATIBLE_ESTADO[v]}" ya filtra por estado — no pueden estar activos a la vez.` });
    }
  }

  // Al fijar "Estado" con un filtro rápido incompatible activo → se apaga el rápido y se avisa.
  // En UN cambio de la dirección: quitar `qf` y luego poner el estado, en dos,
  // devolvía el `qf` (el segundo partía de la dirección de antes; CRM#1523).
  function setFilterEstadoSafe(v) {
    if (v && QF_INCOMPATIBLE_ESTADO[quickFilter]) {
      const label = QF_INCOMPATIBLE_ESTADO[quickFilter];
      setFilterEstadoSinRapido(v);
      toast({ title: `Filtro rápido "${label}" desactivado`, description: 'No puede estar activo junto al filtro "Estado".' });
      return;
    }
    setFilterEstado(v);
  }

  // LA SELECCIÓN ES DE LO QUE SE VE (CRM#1523, QA ronda 1). Sobrevivía a cambiar
  // de página, de filtro o de campus, y «Cambiar estado» o «Reasignar» en bloque
  // tocaban filas que ya no estaban en pantalla. Cualquier cambio de lo que
  // trae la lista la vacía.
  const claveDeLaLista = [
    page, search, filterEstado, filterSeguimiento, filterPaso, filterOrigen, filterPais,
    filterResponsable, filterProducto, selectedProjectIds.join(','), dateFrom, dateTo,
    sortMode, sortDir, filterDup, filterReincidente, quickFilter, activeProject?.id, activeIssuerId,
  ].join('|');
  useEffect(() => { setSelectedIds([]); }, [claveDeLaLista]);

  // PROSPECTOS ABRE CON LA LISTA (#534, parte 4). Manuel, 29/10: antes de llegar
  // a la lista salían el último lead de cada gestora, el ranking, «Lo que toca»
  // y las cifras. Esos paneles van a la pestaña «Equipo». Se recuerda en la URL
  // (?vista=equipo) para poder enlazarla; la lista no lleva nada.
  //
  // Los filtros rápidos también escriben en la URL, a veces en el mismo clic
  // (una cifra de «Equipo» filtra Y cambia de pestaña). Por eso la vista se
  // escribe partiendo de la dirección real (`window.location`), que ya lleva
  // lo que acaba de escribir el filtro, y no del `prev` del router, que aún no.
  // También de la dirección, sin useState, por lo mismo que el filtro rápido.
  const vista: 'lista' | 'equipo' = searchParams.get('vista') === 'equipo' ? 'equipo' : 'lista';
  function setVista(v: 'lista' | 'equipo') {
    setSearchParams(() => {
      const n = new URLSearchParams(window.location.search);
      if (v === 'equipo') n.set('vista', 'equipo'); else n.delete('vista');
      return n;
    }, { replace: true, preventScrollReset: true });
  }
  // Desde «Equipo», una cifra o un estado pulsado lleva a la lista ya filtrada.
  function irALaLista() {
    setVista('lista');
    requestAnimationFrame(() => document.getElementById('lista-de-prospectos')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  // CRM-147: quick-add via ?new=1 (lo dispara el FAB de atajos).
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setFormOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);


  // El filtro rapido ya no se aplica aqui: lo hace el servidor, y el export
  // pide con `qf` puesto. Habia una copia entera de la logica en este sitio;
  // dos definiciones de lo mismo acaban diciendo cosas distintas (#132).

  // La lista YA viene filtrada del servidor (#132).
  //
  // Aqui habia un `useMemo` que filtraba `leads` —una pagina de 20 de `total`—
  // asi que «mañana» enseñaba los de mañana QUE CAYERAN en esa pagina. Con 300
  // prospectos y doce para mañana podian salir dos.
  //
  // Se queda el nombre para no tocar los quince sitios que lo usan.
  const filteredLeads = leads;

  // Los contadores de las pestañas, del servidor (#132).
  //
  // Se contaban sobre la pagina, igual que el filtro, asi que la pestaña decia
  // «3» y en la base habia doce. Y `urgent` era `overdue + today + noContact`,
  // que suma DOS VECES a quien esta vencido y ademas sin contactar; el servidor
  // lo resuelve con un OR, que es lo que significa «urgente».
  const [quickCounts, setQuickCounts] = useState({
    overdue: 0, today: 0, tomorrow: 0, week: 0, noReminder: 0, noContact: 0, urgent: 0,
    // `null` mientras no exista la migracion 147: la pestaña «Por validar» no
    // se pinta, en vez de enseñar un 0 que parece «ya lo tienes todo hecho».
    sinRevisar: null as number | null,
  });
  useEffect(() => {
    const pidParam = activeProject?.id && activeProject.id > 0 ? `?projectId=${activeProject.id}` : '';
    client.get(`/leads/quick-counts${pidParam}`)
      .then((res) => {
        if (!res.success) return;
        const d = res.data || {};
        setQuickCounts((prev) => ({
          ...prev,
          overdue: d.overdue || 0, today: d.today || 0, tomorrow: d.tomorrow || 0,
          week: d.week || 0, noReminder: d.no_reminder || 0, noContact: d.no_contact || 0,
          urgent: d.urgent || 0,
          sinRevisar: prev.sinRevisar,
        }));
      })
      .catch(() => { /* las pestañas se quedan a cero, la lista sigue */ });

    // El repaso de fin de mes va aparte: depende de una tabla que puede no
    // estar, y no puede tumbar los otros siete contadores si falta.
    client.get(`/leads/revision${pidParam}`)
      .then((res) => {
        const d = res?.data;
        setQuickCounts((prev) => ({
          ...prev,
          sinRevisar: d?.disponible ? (d.pendientes || 0) : null,
        }));
      })
      .catch(() => { /* sin repaso: la pestaña no aparece */ });
    // `leads` en las dependencias a proposito: al cambiar de estado un prospecto
    // los numeros tienen que moverse, y esa es la señal de que algo cambio.
  }, [activeProject?.id, leads]);

  // Cargar lista de responsables para el filtro y para reasignar.
  // Con un proyecto concreto activo, solo los gestores de ESE proyecto;
  // en "Todos los proyectos" (id -1) sí se listan todos.
  // Por permiso y alcance, no por rol (Diego, 25/11/2026): a la líder de equipo
  // le salía vacía; el servidor le da ella y su equipo (`equipos.su_equipo`).
  useEffect(() => {
    if (!veGestoras) return;
    const pidParam = activeProject?.id && activeProject.id > 0 ? `&projectId=${activeProject.id}` : '';
    // alcance=comercial: a quien lleva un equipo, solo su equipo (QA 09/11/2026).
    client.get(`/users?limit=100&alcance=comercial${pidParam}`)
      .then((res) => {
        if (res.success) setGestores(res.data || []);
      })
      .catch(() => toast({ title: 'Error al cargar gestores', variant: 'destructive' }));
  }, [veGestoras, activeProject?.id]);

  function handleMarkContacted(lead) {
    setConfirmingContact(lead);
  }

  function handleConvert(lead) {
    setConvertingLead(lead);
  }

  function handleCreateReminder(lead) {
    setReminderLead(lead);
  }

  // Bulk actions ----------------------------------------------
  function toggleSelected(id) {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }
  function toggleSelectAll() {
    if (filteredLeads.length > 0 && filteredLeads.every((l) => selectedIds.includes(l.id))) setSelectedIds([]);
    else setSelectedIds(filteredLeads.map(l => l.id));
  }
  function clearSelection() {
    setSelectedIds([]);
    setBulkAction(null);
  }

  async function handleBulkStatusChange(newStatus) {
    setBulkLoading(true);
    let ok = 0, fail = 0;
    for (const id of selectedIds) {
      try {
        await client.patch(`/leads/${id}/status`, { status: newStatus, motivo: `Cambio masivo desde tabla` });
        ok++;
      } catch { fail++; }
    }
    setBulkLoading(false);
    setBulkAction(null);
    setSelectedIds([]);
    toast({ title: `${ok} actualizados`, description: fail > 0 ? `${fail} con error` : null });
    refetch();
  }

  async function handleBulkReassign(gestorId) {
    setBulkLoading(true);
    let ok = 0, fail = 0;
    for (const id of selectedIds) {
      try {
        await client.patch(`/leads/${id}/reassign`, { responsable_id: gestorId });
        ok++;
      } catch { fail++; }
    }
    setBulkLoading(false);
    setBulkAction(null);
    setSelectedIds([]);
    const gestor = gestores.find(g => g.id === gestorId);
    toast({ title: `${ok} reasignados a ${gestor?.nombre || ''}`, description: fail > 0 ? `${fail} con error` : null });
    refetch();
  }

  function handleBulkExportCsv() {
    const selected = filteredLeads.filter(l => selectedIds.includes(l.id));
    const headers = ['nombre', 'email', 'telefono', 'estado', 'origen', 'gestor', 'fecha'];
    const rows = selected.map(l => [
      l.nombre, l.email, l.telefono || '', l.estado || '',
      l.origen || l.canal_detectado || '', l.responsable_nombre || '',
      (l.created_at || '').slice(0, 10),
    ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prospectos_${activeProject?.slug || 'proyecto'}_${hoyEnMadrid()}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 100);
    toast({ title: `${selected.length} prospectos exportados` });
  }

/**
   * Apunta el contacto a TODOS los seleccionados.
   *
   * Diego, 23/09: las opciones del envio masivo tambien aqui. Se va uno a uno
   * contra el servidor --no hay endpoint de interacciones en bloque-- y se
   * cuenta lo que sale bien y lo que no: con cuarenta personas, un «hecho» a
   * secas no se puede comprobar a ojo.
   */
  async function marcarContactadosEnBloque() {
    if (!selectedIds.length) return;
    setBulkLoading(true);
    let bien = 0;
    let mal = 0;
    for (const id of selectedIds) {
      try {
        await client.post(`/leads/${id}/interactions`, {
          tipo: 'whatsapp',
          nota: 'Contacto en bloque',
          fecha: new Date().toISOString(),
        });
        bien += 1;
      } catch { mal += 1; }
    }
    setBulkLoading(false);
    clearSelection();
    refetch?.();
    toast(mal === 0
      ? { title: `${bien} contactos apuntados` }
      : {
        title: `${bien} apuntados, ${mal} no`,
        description: 'Los que fallaron siguen sin contacto apuntado.',
        variant: 'destructive',
      });
  }

  /** Los telefonos o los correos de los seleccionados, al portapapeles. */
  async function copiarContactosEnBloque(que: 'telefono' | 'email') {
    const elegidos = filteredLeads.filter((l) => selectedIds.includes(l.id));
    const datos = elegidos
      .map((l) => (que === 'telefono' ? l.telefono : l.email))
      .filter(Boolean) as string[];
    if (!datos.length) {
      toast({
        title: que === 'telefono' ? 'Ninguno tiene teléfono' : 'Ninguno tiene correo',
        variant: 'destructive',
      });
      return;
    }
    const { copyToClipboard } = await import('@/shared/lib/clipboard');
    const ok = await copyToClipboard(datos.join('\n'));
    toast(ok
      ? {
        title: `${datos.length} ${que === 'telefono' ? 'teléfonos' : 'correos'} copiados`,
        // Se dice cuantos se quedan fuera: pegar 38 cuando se marcaron 40 y no
        // enterarse es quedarse con dos personas sin avisar.
        description: datos.length < elegidos.length
          ? `${elegidos.length - datos.length} de los seleccionados no tienen ese dato.`
          : undefined,
      }
      : { title: 'No se ha podido copiar', variant: 'destructive' });
  }

  /**
   * Los pasos del proceso, para poder filtrar por ellos con su nombre.
   *
   * Se piden al servidor y no se escriben aquí: cada campus puede renombrarlos
   * desde «Proceso comercial», y un filtro que diga «Día 2» cuando la pantalla
   * de pasos dice «Prueba social» no lo entiende nadie.
   */
  const [pasosDelProceso, setPasosDelProceso] = useState<Array<{ clave: string; nombre: string; orden: number }>>([]);
  useEffect(() => {
    const p = new URLSearchParams();
    if (activeIssuerId) p.set('issuerId', String(activeIssuerId));
    else if (activeProject?.id && activeProject.id !== -1) p.set('projectId', String(activeProject.id));
    else { setPasosDelProceso([]); return; }
    let vivo = true;
    client.get(`/proceso/pasos?${p.toString()}`)
      .then((r: any) => {
        if (!vivo) return;
        const filas = r?.success ? (r.data || []) : [];
        setPasosDelProceso(filas.map((x: any) => ({ clave: x.clave, nombre: x.nombre, orden: x.orden })));
      })
      // Sin proceso montado no hay filtro, y ya está: no es un error que enseñar.
      .catch(() => { if (vivo) setPasosDelProceso([]); });
    return () => { vivo = false; };
  }, [activeProject?.id, activeIssuerId]);

  // Auto-log de interaccion al usar acciones rapidas (WhatsApp/Email)
  async function handleLogInteraction(lead, tipo) {
    try {
      await client.post(`/leads/${lead.id}/interactions`, {
        tipo,
        nota: tipo === 'whatsapp' ? 'Contacto por WhatsApp (acceso rápido)' : 'Email enviado (acceso rápido)',
        fecha: new Date().toISOString(),
      });
      toast({ title: 'Interacción registrada', description: `${tipo === 'whatsapp' ? 'WhatsApp' : 'Email'} con ${lead.nombre}` });
      refetch();
    } catch (e) {
      // Antes esto se callaba: «silent fail, el link igual abre». Pero el link
      // abriendo es justo lo que hace que no se note — la gestora habla con la
      // persona convencida de que queda registrado, y en la ficha no hay nada.
      // Luego alguien mira el historial y parece que nadie la contacto.
      //
      // No se bloquea a nadie: el chat se abre igual. Solo se dice que ese
      // contacto NO ha quedado apuntado, para que se apunte a mano.
      toast({
        title: 'El contacto no ha quedado registrado',
        description: 'El chat se abre igual, pero apúntalo a mano en la ficha: '
          + ((e as Error)?.message || 'no se pudo guardar la interacción'),
        variant: 'destructive',
      });
    }
  }

  async function handleConversionCreated() {
    const lead = convertingLead;
    if (!lead) return;
    // Cambiar status a convertido si no lo esta ya
    if (lead.estado !== 'convertido') {
      try {
        await client.patch(`/leads/${lead.id}/status`, { status: 'convertido', motivo: 'Conversión registrada desde la lista' });
      } catch {}
    }
    setConvertingLead(null);
    toast({ title: 'Conversión registrada', description: lead.nombre });
    await refetch();
  }

  async function handleCreateLead(data) {
    // En modo ALL el dialog pasa _project_id explicitamente. En modo
    // proyecto activo, usamos activeProject.id.
    const projectId = data._project_id || activeProject?.id;
    if (!projectId || projectId === -1) {
      toast({ title: 'Error', description: 'Selecciona un proyecto primero', variant: 'destructive' });
      return;
    }

    // Resolver producto_interes_id a partir del nombre
    let productoInteresId = null;
    if (data.producto_interes) {
      const prod = products.find(p => p.nombre === data.producto_interes);
      productoInteresId = prod?.id || null;
    }

    // DEBUG: ver qué origen llega del form. Quitar tras validar.
    // eslint-disable-next-line no-console
    console.log('[handleCreateLead] data.origen recibido:', data.origen, 'tipo:', typeof data.origen);
    try {
      const res = await client.post('/leads', {
        project_id: projectId,
        nombre: data.nombre,
        email: data.email,
        telefono: data.telefono || '',
        // El usuario de WhatsApp tambien va: hay gente que solo da eso.
        //
        // Faltaba en la peticion y el servidor rechazaba el lead con «hace
        // falta al menos una forma de contacto», aunque la gestora lo hubiera
        // escrito. El formulario lo recogia y lo perdia aqui, al armar el envio.
        whatsapp_usuario: data.whatsapp_usuario || null,
        producto_interes_id: productoInteresId,
        canal: data.origen || 'directo',
        notas: data.notas || '',
        custom_fields: data.custom_fields || undefined,
      });

      if (res.success) {
        const { reincidente, duplicado } = res.data;
        let desc = 'Lead creado y asignado por round-robin';
        if (reincidente) desc = 'Prospecto REINCIDENTE detectado (mismo producto)';
        else if (duplicado) desc = 'Prospecto duplicado detectado en este proyecto';

        toast({ title: 'Lead creado', description: desc });
        await refetch();
        // Un alta mueve la cola, así que el panel de «a quién le toca» queda
        // viejo justo en el momento en que alguien lo está mirando.
        setColaSenal((n) => n + 1);
      }
    } catch (err) {
      toast({
        title: 'Error al crear lead',
        description: err?.data?.error || err?.message || 'Error desconocido',
        variant: 'destructive',
      });
      throw err;
    }
  }

  // Generar array de paginas visibles (max 5 en torno a la actual)
  function getVisiblePages() {
    const pages = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  // El rango de la página que se ve: «1–20 de 46».
  const desde = Math.min((page - 1) * 20 + 1, total);
  const hasta = Math.min(page * 20, total);
  // Por las filas, no por la cuenta: dos marcadas de otra página no son «todas» las de esta.
  const todosMarcados = filteredLeads.length > 0 && filteredLeads.every((l) => selectedIds.includes(l.id));
  const algunoMarcado = selectedIds.length > 0 && !todosMarcados;
  // Las columnas de la tabla, para que el estado vacío ocupe la fila entera.
  // Casilla, seis de datos y «⋮»; las tres de pantalla ancha; campus y gestora si salen.
  const columnas = 8 + 3 + (showProjectColumn ? 1 : 0) + (veGestoras ? 1 : 0);

  // Rediseño #1441: «Importar» y «Exportar» a la vista, como botones discretos;
  // Wasapi, la configuración y el recorrido, en el «⋮». Mismos permisos y mismo
  // comportamiento que cuando eran botones sueltos. En el móvil la cabecera lleva
  // solo el «+», como la propuesta: estas acciones van al final de la lista.
  const accionesDeLaLista = vista === 'lista' ? (
          <>
            {esAdmin && can('leads.create') && (
              <Button variant="ghost" onClick={() => setCsvImportOpen(true)} title="Importar prospectos desde un CSV">
                Importar
              </Button>
            )}
            {filteredLeads.length > 0 && can('leads.export') && (
              <Button
                variant="ghost"
                onClick={abrirExport}
                disabled={exportLoading}
                title="Exportar (Excel/CSV/JSON) — todos los resultados filtrados"
                aria-label="Exportar"
              >
                {exportLoading ? 'Preparando…' : 'Exportar'}
              </Button>
            )}
            <MenuAcciones etiqueta="Más acciones de prospectos">
              {/* Es el recorrido de la lista: en «Equipo» sus partes están escondidas. */}
              {vista === 'lista' && <VerRecorrido id="prospectos" comoOpcion listo={!loading} />}
              <OpcionMenu icono={<WhatsappLogo size={16} aria-hidden="true" />} onClick={() => setWasapiOpen(true)} title="Descargar plantilla Wasapi (CSV bulk WhatsApp)" ariaLabel="Wasapi">
                Plantilla Wasapi (WhatsApp masivo)
              </OpcionMenu>
              {esAdmin && (
                <>
                  <SeparadorMenu />
                  <OpcionMenu icono={<Notepad size={16} aria-hidden="true" />} onClick={() => setConfigTab('campos')}>
                    Campos personalizados de prospectos
                  </OpcionMenu>
                  <OpcionMenu icono={<PlugsConnected size={16} aria-hidden="true" />} onClick={() => setConfigTab('webhook')}>
                    Webhook de captura
                  </OpcionMenu>
                  <OpcionMenu icono={<ChatCircleText size={16} aria-hidden="true" />} onClick={() => navigate('/whatsapp/plantillas')}>
                    Plantillas de WhatsApp
                  </OpcionMenu>
                </>
              )}
            </MenuAcciones>
          </>
  ) : null;

  return (
    /* De borde a borde (rediseño #1441): las barras y la tabla llegan a los
       lados de la pantalla, como las pestañas. Se deshace el relleno del
       contenido (AppLayout: p-4 lg:p-6) y, debajo de las pestañas, su margen
       (SubNav: mb-4 lg:mb-5).
       El margen de scroll de lo que señala el recorrido: la barra fija de
       arriba no le tapa el principio. */
    <div className={'-mx-4 -mb-4 lg:-mx-6 lg:-mb-6 [&_[data-recorrido]]:scroll-mt-40 max-sm:[&_[data-recorrido]]:scroll-mt-64'
      + (huecoPestanas ? ' -mt-4 lg:-mt-5' : '')}>
      <LeadFormDialog open={formOpen} onClose={() => setFormOpen(false)} onSubmit={handleCreateLead} lead={null} />
      {configTab && activeProject && (
        <Suspense fallback={null}>
          <ProjectSettingsDialog
            project={activeProject}
            initialTab={configTab}
            onClose={() => setConfigTab(null)}
            onSaved={() => { /* refrescado por contexto */ }}
          />
        </Suspense>
      )}

      {/* Header compacto: titulo + acciones en la misma fila, todo h-9 */}
      <PageHeader
        title="Prospectos"
        subtitle="Explora y gestiona tus clientes potenciales"
        actions={(
          <>
          {!esMovil && accionesDeLaLista}
          {can('leads.create') && (
          // En el móvil, solo el «+» en un botón cuadrado (rediseño #1441).
          <Button data-recorrido="prospectos-nuevo" onClick={() => setFormOpen(true)} aria-label="Nuevo prospecto" className="max-sm:w-8 max-sm:px-0">
            <Plus size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Nuevo prospecto</span>
          </Button>
          )}
          </>
        )}
      />

      {/* Lista / Equipo (#534, parte 4). La lista, primero y sin nada delante.
          Rediseño #1441: van en la fila de pestañas de arriba (Pipeline,
          Audiencias); si esa fila no está, aquí debajo, como antes. */}
      {(() => { const pestanas = (
      <div className={'flex gap-0.5' + (huecoPestanas ? '' : ' border-b border-border px-4 lg:px-6')} role="tablist" aria-label="Vista de prospectos" data-recorrido="prospectos-vistas">
        {([['lista', 'Lista'], ['equipo', 'Equipo']] as const).map(([v, texto]) => (
          <button key={v} type="button" role="tab" aria-selected={vista === v} onClick={() => setVista(v)}
            // Las mismas medidas que las pestañas de al lado (SubNav): 14 px, 12×10.
            className={'-mb-px border-b-2 px-2.5 py-3 text-sm font-medium whitespace-nowrap transition-colors '
              + (vista === v ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
            {texto}
          </button>
        ))}
      </div>
      ); return huecoPestanas ? createPortal(pestanas, huecoPestanas) : pestanas; })()}

      {vista === 'equipo' && (
        <div className="space-y-6 p-4 lg:px-6 lg:py-5" role="tabpanel" aria-label="Equipo">
          {/* Lo que ha recibido cada gestora de verdad (#11).
              Solo para quien manda: es una vista de como esta repartiendo Make
              entre todo el equipo, no algo que una gestora necesite de sus
              compañeras. */}
          {/* Por permiso y alcance (25/11/2026): también soporte y la líder de equipo, que lo
                ve de su equipo (el servidor lo recorta con `alcanceDeLider`). */}
          {veGestoras && (
            <UltimoLeadAsignado projectId={activeProject?.id} issuerId={activeIssuerId} />
          )}

          {/* Cómo va quien está mirando: su puesto en ventas y su tasa de
              conversión del mes. */}
          <ComoVoy compacto />

          {/* «Lo que toca hoy y mañana» no va aquí: se queda en la pestaña
              «Lista», debajo de la tabla (Diego, 18/11, PR #883). */}

          {/* Las cifras: que pasa. Pulsar una filtra la lista y lleva a ella. */}
          <CifrasProspectos
            stats={stats}
            urgencias={quickCounts}
            filtroRapido={quickFilter}
            onFiltroRapido={(clave) => { setQuickFilter(clave || ''); irALaLista(); }}
          />

          {/* Plegable y con memoria (#125): «esta super bien, pero que se pueda
              desplegar». */}
          <BloquePlegable
            clave="prospectos-resumen"
            // Nace abierto (Diego, 24/11: «todo abierto como antes»); quien lo
            // pliega lo sigue viendo plegado.
            titulo="Resumen del día"
            resumen={
              quickCounts.urgent > 0
                ? `${quickCounts.urgent} piden atención`
                : 'Nada urgente'
            }
          >
          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)_minmax(260px,0.7fr)]">
            <SaludComercial
              stats={stats}
              onFiltroEstado={(v) => { setFilterEstadoSafe(v); irALaLista(); }}
              onVerPipeline={() => navigate('/prospectos/pipeline')}
            />
            <SiguientesAcciones
              leads={leads}
              // El PANEL, no la ficha entera. Diego, 24/09: «y abra el panel, no la
              // ficha completa».
              onAbrir={(id) => setDrawerLeadId(id)}
              // «Esto debe funcionar directamente, tuve que tocarlo para verlo.»
              // Quita el filtro --se ven todos, los vencidos arriba-- y lleva a
              // la lista, que ya lleva los tramos a la vista.
              onVerTodos={() => { setQuickFilter(''); irALaLista(); }}
            />
            <AccesosClave
              // Cada acceso, solo a quien puede entrar: la gestora veía Duplicados,
              // Reportes y Audiencias y al pulsarlos acababa en «sin permiso». Los
              // mismos roles que el menú y el servidor (y que ISEIE, 02/10).
              accesos={[
                { label: 'Pipeline', detail: 'Arrastrar por estados', icon: Kanban, to: '/prospectos/pipeline' },
                ...(['admin', 'superadmin', 'soporte'].includes(user?.role || '')
                  ? [{ label: 'Audiencias', detail: 'Exportar a Meta y Google', icon: Export, to: '/prospectos/audiencias' }]
                  : []),
                ...(['admin', 'superadmin'].includes(user?.role || '')
                  ? [
                    { label: 'Duplicados', detail: 'Repetidos por webhook', icon: GitMerge, to: '/prospectos/revision-duplicados' },
                    { label: 'Reportes', detail: 'Números descargables', icon: ChartLineUp, to: '/informes' },
                  ]
                  : []),
              ]}
            />
          </section>
          </BloquePlegable>
        </div>
      )}

      {/* LA LISTA. Se esconde (no se desmonta) en «Equipo», para no perder la
          página, la selección ni los filtros al volver. */}
      <div id="lista-de-prospectos" hidden={vista !== 'lista'} className="bg-card" role="tabpanel" aria-label="Lista">

      {/* LOS TRAMOS, A LA VISTA. Diego, 24/09: «esto debe funcionar
          directamente, tuve que tocarlo para verlo [...] sí o sí mostrar todos
          y atrasados, con filtros hoy, mañana, vencidos». Un filtro que hay que
          descubrir no lo usa nadie, y este es el que ordena la mañana. Desde el
          rediseño #1441 están aquí todos, con su cuenta (antes, cuatro aquí y el
          resto dentro de «Filtros»). Las cuentas son de toda la base (#132). */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border px-4 py-2.5 max-sm:hidden lg:px-6">
        <span className="mr-1 text-xs text-tenue max-2xl:sr-only">
          Cuándo toca
        </span>
        {([
          ['', 'Todos', undefined],
          ['urgent', 'Acción hoy', quickCounts?.urgent],
          ['overdue', 'Vencidos', quickCounts?.overdue],
          ['today', 'Hoy', quickCounts?.today],
          ['tomorrow', 'Mañana', quickCounts?.tomorrow],
          ['week', '7 días', quickCounts?.week],
          ['no-reminder', 'Sin programar', quickCounts?.noReminder],
          ['no-contact', 'Sin contacto', quickCounts?.noContact],
          // «Por validar» solo si se puede marcar de verdad (#132): sin la tabla, `null`.
          ...(quickCounts.sinRevisar != null ? [['sin-revisar', 'Por validar', quickCounts.sinRevisar]] : []),
        ] as Array<[string, string, number | undefined]>).map(([valor, texto, cuantos]) => (
          <Chip
            key={valor || 'todos'}
            activo={quickFilter === valor}
            onClick={() => setQuickFilter(valor)}
            aria-pressed={quickFilter === valor}
            cuenta={typeof cuantos === 'number' ? cuantos : null}
            // Un cero no pide nada: en gris, para que salten a la vista los que sí tienen gente.
            cuentaTenue={cuantos === 0}
          >
            {texto}
          </Chip>
        ))}
        {/* Las dos alertas del Dashboard llegan aquí con su filtro (#534, parte 5):
            no tienen chip propio, así que se ven puestas y se quitan con la «×». */}
        {(quickFilter === 'sin-gestora' || quickFilter === 'sin-actividad') && (
          <Chip activo onQuitar={() => setQuickFilter('')} quitarEtiqueta="Quitar filtro rápido" aria-pressed>
            {quickFilter === 'sin-gestora' ? 'Sin gestora' : 'Sin actividad'}
          </Chip>
        )}
        {/* Los que han entrado desde la última vez; en el móvil va junto a los filtros. */}
        {newCount > 0 && (
          <Chip className="ml-auto" onClick={() => { setNewCount(0); refetch(); }} aria-label={`Actualizar. Han entrado ${newCount}`}
            icono={<ArrowClockwise size={14} className={loading ? 'animate-spin' : undefined} aria-hidden="true" />}>
            {newCount > 9 ? '9+' : newCount} {newCount === 1 ? 'nuevo' : 'nuevos'}
          </Chip>
        )}
      </div>

      {/* El buscador y el resto de filtros, juntos: son un solo paso del recorrido (#928).
          Rediseño #1441: chips a la izquierda; el orden y el buscador, a la derecha. */}
      <div data-recorrido="prospectos-filtros" className="border-b border-border px-4 py-2.5 lg:px-6">
      <LeadsFiltersBar
        activeProject={activeProject}
        projects={campusDelAmbito}
        selectedProjectIds={selectedProjectIds}
        setSelectedProjectIds={setSelectedProjectIds}
        gestores={gestores}
        products={products}
        user={user}
        search={search} setSearch={setSearch}
        filterEstado={filterEstado} setFilterEstado={setFilterEstadoSafe}
        filterSeguimiento={filterSeguimiento} setFilterSeguimiento={setFilterSeguimiento}
        filterPaso={filterPaso} setFilterPaso={setFilterPaso}
        pasosDelProceso={pasosDelProceso}
        filterOrigen={filterOrigen} setFilterOrigen={setFilterOrigen}
        filterPais={filterPais} setFilterPais={setFilterPais}
        filterResponsable={filterResponsable} setFilterResponsable={setFilterResponsable}
        filterProducto={filterProducto} setFilterProducto={setFilterProducto}
        dateFrom={dateFrom} dateTo={dateTo} setDateRange={setDateRange}
        sortMode={sortMode} setSortMode={setSortMode}
        sortDir={sortDir} setSortDir={setSortDir}
        quickFilter={quickFilter} setQuickFilter={setQuickFilter}
        quitarTodos={quitarFiltros}
        quickCounts={quickCounts}
        filterDup={filterDup} setFilterDup={setFilterDup}
        filterReincidente={filterReincidente} setFilterReincidente={setFilterReincidente}
        stats={stats}
        leadsCount={leads.length}
        filteredCount={filteredLeads.length}
        total={total}
        nuevos={newCount}
        onActualizar={() => { setNewCount(0); refetch(); }}
        actualizando={loading}
        onAssignPending={async () => {
          if (!activeProject?.id || activeProject.id < 0) return;
          try {
            const res = await client.post(`/leads/reassign-pending?projectId=${activeProject.id}`);
            if (res.success) {
              const d = res.data as { reassigned: number; reason?: string };
              if (d.reason === 'NO_ACTIVE_GESTORES') {
                toast({ title: 'No hay gestores activos en este proyecto', description: 'Crea usuarios con rol "gestor" o "admin" y asígnalos al proyecto.', variant: 'destructive' });
              } else {
                toast({ title: `${d.reassigned} prospecto${d.reassigned !== 1 ? 's' : ''} asignado${d.reassigned !== 1 ? 's' : ''} equitativamente` });
                refetch?.();
              }
            }
          } catch (err: any) {
            toast({ title: 'Error', description: err?.message, variant: 'destructive' });
          }
        }}
      />
      </div>

      {/* Error state */}
      {error && (
        <div className="mx-4 my-3 rounded-lg border border-destructive/30 bg-destructive-soft p-6 text-center lg:mx-6">
          <WarningCircle size={32} className="text-destructive mx-auto mb-2" weight="regular" />
          <p className="text-sm text-destructive font-medium">{error}</p>
        </div>
      )}

      {/* La tabla, de borde a borde y sin recuadro (rediseño #1441). */}
      <div data-recorrido="prospectos-lista">
        {/* Desktop table */}
        <div className="relative hidden md:block overflow-x-auto">
          {/* Por debajo de 1536 px, menos margen entre columnas para que la fila entera,
              con «Siguiente paso» y el «⋮», quepa a 1280 (QA ronda 8). */}
          <Tabla envolver={false} className="[&_:is(th,td):not(:first-child)]:px-2.5 2xl:[&_:is(th,td):not(:first-child)]:px-3.5">
            <thead>
              <tr>
                <Th className="w-11">
                  {/* Marca la página que se ve: las acciones en bloque salen abajo. */}
                  <input
                    type="checkbox"
                    checked={todosMarcados}
                    ref={(el) => { if (el) el.indeterminate = algunoMarcado; }}
                    onChange={toggleSelectAll}
                    aria-label="Seleccionar todos los de esta página"
                    className={CASILLA}
                  />
                </Th>
                <Th>Nombre</Th>
                <Th>Estado</Th>
                <Th>Programa</Th>
                <Th>Origen</Th>
                <Th>Entró</Th>
                <Th className="hidden 2xl:table-cell">Teléfono</Th>
                <Th className="hidden 2xl:table-cell">Valor</Th>
                {showProjectColumn && (
                  <Th className="hidden 2xl:table-cell">Proyecto</Th>
                )}
                <Th className="hidden 2xl:table-cell">Último contacto</Th>
                {/* Quién lo lleva: para quien ve a las gestoras. A una gestora
                    le sobra, son todos suyos. */}
                {veGestoras && <Th>Gestor</Th>}
                {/* Lo que toca, al final de la fila como en la propuesta (pasada 2), justo
                    antes del «⋮»: con las columnas estrechas cabe entera a 1280 px. */}
                <Th>Siguiente paso</Th>
                <Th className="w-12"><span className="sr-only">Acciones</span></Th>
              </tr>
            </thead>
            <tbody>
              {loading && leads.length === 0 && (
                <>
                  {[1, 2, 3, 4, 5].map((i) => <SkeletonRow key={i} />)}
                </>
              )}
              {filteredLeads.map((lead) => {
                const pStyle = getPriorityStyle(getLeadPriority(lead));
                const isPorContactar = lead.estado === 'por_contactar' || lead.status === 'por_contactar';
                const marcado = selectedIds.includes(lead.id);
                const toca = cuandoToca(lead.next_reminder_at);
                const faltaInteraccion = lead.estado === 'contactado' && !lead.last_interaction_at;
                return (
                <Fila
                  key={lead.id}
                  onClick={() => setDrawerLeadId(lead.id)}
                  title={isPorContactar ? 'Por contactar — pendiente de primer contacto' : `Prioridad: ${pStyle.label}`}
                  // Sin franjas ni fondos de color (rediseño #1441): lo que pide
                  // acción lo dicen el estado y el «Siguiente paso» en rojo.
                  className={'cursor-pointer' + (marcado ? ' bg-info-soft/50' : '')}
                  aria-selected={marcado || undefined}
                >
                  <Td onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={marcado}
                      onChange={() => toggleSelected(lead.id)}
                      aria-label={`Seleccionar a ${lead.nombre}`}
                      className={CASILLA}
                    />
                  </Td>
                  <Td>
                    {/* Un nombre largo se corta (con el nombre entero al pasar
                        el ratón) para que no empuje «Siguiente paso» fuera de
                        la primera vista a 1280 (pasada 1). */}
                    <div className="flex min-w-0 items-center gap-[9px]">
                      <Iniciales nombre={lead.nombre} tamano="xs" neutro />
                      <span className={cn('min-w-0 max-w-40 truncate font-medium', veGestoras && faltaInteraccion && 'max-w-24 2xl:max-w-40')} title={lead.nombre}>{lead.nombre}</span>
                      {lead.reincidente && <LeadFlagBadge kind="reincidente" className="shrink-0" />}
                      {lead.es_propuesto && <LeadFlagBadge kind="propuesto" className="shrink-0" />}
                      {lead.has_pending_spam_report && user?.role === 'superadmin' && <LeadFlagBadge kind="spam_pending" className="shrink-0" />}
                      {!lead.reincidente && lead.lead_duplicado_de && <LeadFlagBadge kind="duplicado" className="shrink-0" />}
                      {faltaInteraccion && <LeadFlagBadge kind="sin_interaccion" className="shrink-0" />}
                      {lead.dias_inactivo != null &&
                       lead.dias_alerta_inactividad != null &&
                       lead.dias_inactivo > lead.dias_alerta_inactividad &&
                       !['convertido', 'no_interesado'].includes(lead.estado) && (
                        <LeadFlagBadge kind="inactivo" daysInactive={lead.dias_inactivo} className="shrink-0" />
                      )}
                    </div>
                  </Td>
                  <Td>
                    <QuickStatusChange
                      leadId={lead.id}
                      currentStatus={lead.estado}
                      responsableId={lead.responsable_id}
                      onChanged={() => refetch?.()}
                    />
                  </Td>
                  <Td className="text-muted-foreground">
                    {lead.producto_interes ? (
                      <span className="block max-w-36 truncate" title={lead.producto_interes}>
                        {lead.producto_interes}
                      </span>
                    ) : lead.landing_url ? (
                      (() => {
                        // El último tramo legible de la URL como «origen»:
                        // https://psikoaprende.com/contacto/ → «Desde: Contacto».
                        let label = 'origen web';
                        try {
                          const path = new URL(lead.landing_url).pathname.replace(/\/$/, '').split('/').filter(Boolean);
                          const last = path[path.length - 1] || 'home';
                          label = `Desde: ${last.replace(/-/g, ' ').replace(/^(.)/, (c) => c.toUpperCase())}`;
                        } catch { /* mantener fallback */ }
                        return (
                          <span className="block max-w-36 truncate text-tenue" title={lead.landing_url}>
                            {label}
                          </span>
                        );
                      })()
                    ) : (
                      <span className="text-tenue">Por definir</span>
                    )}
                  </Td>
                  <Td className="text-muted-foreground">
                    {/* Solo el canal (rediseño #1441). El país se filtra en «Más filtros»
                        y se ve en la ficha; con varios campus, en la columna Proyecto. */}
                    {CHANNEL_LABELS[lead.origen] || lead.origen || <span className="text-tenue">—</span>}
                  </Td>
                  <Td className="tabular-nums text-muted-foreground">
                    {lead.created_at ? (
                      // La fecha y la hora exactas, al pasar el ratón.
                      <span title={new Date(lead.created_at).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}>
                        {conMayuscula(cuandoEntro(lead.created_at))}
                      </span>
                    ) : <span className="text-tenue">—</span>}
                  </Td>
                  <Td className="hidden 2xl:table-cell text-muted-foreground">{lead.telefono || <span className="text-tenue">—</span>}</Td>
                  <Td className="hidden 2xl:table-cell">
                    {lead.valor_oportunidad === 'alto' && <Badge variant="exito" title="Producto de valor alto">Alto</Badge>}
                    {lead.valor_oportunidad === 'medio' && <Badge variant="aviso" title="Producto de valor medio">Medio</Badge>}
                    {lead.valor_oportunidad === 'bajo' && <Badge variant="secondary" title="Producto de valor bajo">Bajo</Badge>}
                    {!lead.valor_oportunidad && <span className="text-tenue">—</span>}
                  </Td>
                  {showProjectColumn && (
                    <Td className="hidden 2xl:table-cell text-muted-foreground">{etiquetaCampusPais(lead.proyecto_nombre, lead.pais_origen) || '—'}</Td>
                  )}
                  <Td className="hidden 2xl:table-cell text-muted-foreground">
                    {lead.last_interaction_at ? formatFecha(lead.last_interaction_at) : <span className="text-tenue">Sin contacto</span>}
                  </Td>
                  {veGestoras && (
                    // Solo las iniciales (pasada 2), con el nombre entero al pasar el ratón y
                    // para los lectores de pantalla: a 1440 la columna se salía por la derecha.
                    <Td>
                      <span className="inline-flex" title={lead.responsable_nombre || lead.gestor || 'Sin asignar'}>
                        <Iniciales nombre={lead.responsable_nombre || lead.gestor || '?'} tamano="xs" neutro />
                        <span className="sr-only">{lead.responsable_id ? <NombreGestora id={lead.responsable_id} nombre={lead.responsable_nombre || lead.gestor || 'Sin asignar'} /> : (lead.responsable_nombre || lead.gestor || 'Sin asignar')}</span>
                      </span>
                    </Td>
                  )}
                  <Td className="tabular-nums">
                    {toca ? (
                      <span
                        className={toca.vencido ? 'font-medium text-destructive' : toca.hoy ? 'text-foreground' : 'text-muted-foreground'}
                        title={toca.vencido ? 'Vencido' : undefined}
                      >
                        {toca.texto}
                      </span>
                    ) : <span className="text-muted-foreground">—</span>}
                  </Td>
                  <Td className="pr-4 text-right">
                    <QuickActions comoMenu lead={lead} onFichaRapida={() => setDrawerLeadId(lead.id)} onMarkContacted={handleMarkContacted} onConvert={handleConvert} onLogInteraction={handleLogInteraction} onCreateReminder={handleCreateReminder} onEnrollSequence={(l) => setEnrollLeadId(l.id)} onSoftDelete={puedeEliminar(lead) ? (l) => setDeletingLead(l) : undefined} motivoNoEliminar={puedeEliminar(lead) ? undefined : (lead.motivo_no_eliminar || porQueNo('leads.delete', 'borrar prospectos') || undefined)} onReportSpam={(user?.role === 'superadmin' || user?.role === 'admin') ? (l) => setReportingSpamLead(l) : undefined} templates={waTemplates} projectName={activeProject?.nombre} onEditTemplates={() => navigate('/whatsapp/plantillas')} />
                  </Td>
                </Fila>
                );
              })}
              {!loading && filteredLeads.length === 0 && !error && (
                <tr>
                  <td colSpan={columnas} className="px-5">
                    <EmptyState
                      icon={Users}
                      title="No se encontraron prospectos"
                      description="Ajusta los filtros o crea un nuevo prospecto manualmente."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </Tabla>
        </div>

        {/* Mobile cards */}
        <div className="md:hidden">
          {loading && leads.length === 0 && (
            <div className="p-8 text-center">
              <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto" />
            </div>
          )}
          {filteredLeads.map((lead) => {
            const toca = cuandoToca(lead.next_reminder_at);
            return (
            <FilaProspectoMovil
              key={lead.id}
              onAbrir={() => setDrawerLeadId(lead.id)}
              acciones={<QuickActions comoMenu botonOculto lead={lead} onFichaRapida={() => setDrawerLeadId(lead.id)} onMarkContacted={handleMarkContacted} onConvert={handleConvert} onLogInteraction={handleLogInteraction} onCreateReminder={handleCreateReminder} onEnrollSequence={(l) => setEnrollLeadId(l.id)} onSoftDelete={puedeEliminar(lead) ? (l) => setDeletingLead(l) : undefined} motivoNoEliminar={puedeEliminar(lead) ? undefined : (lead.motivo_no_eliminar || porQueNo('leads.delete', 'borrar prospectos') || undefined)} onReportSpam={(user?.role === 'superadmin' || user?.role === 'admin') ? (l) => setReportingSpamLead(l) : undefined} templates={waTemplates} projectName={activeProject?.nombre} onEditTemplates={() => navigate('/whatsapp/plantillas')} />}
            >
              <Iniciales nombre={lead.nombre} tamano="md" neutro className="text-xs" />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{lead.nombre}</div>
                <div className="truncate text-sm text-muted-foreground">
                  {lead.producto_interes || CHANNEL_LABELS[lead.origen] || lead.origen || 'Por definir'}
                </div>
              </div>
              <div className="text-right">
                <StatusBadge status={lead.estado} />
                <div className={'mt-[3px] text-xs tabular-nums ' + (toca?.vencido ? 'font-medium text-destructive' : 'text-tenue')}>
                  {toca ? toca.texto : '—'}
                </div>
              </div>
            </FilaProspectoMovil>
            );
          })}
          {!loading && leads.length === 0 && filteredLeads.length === 0 && !error && (
            <EmptyState
              icon={Users}
              title="No se encontraron prospectos"
              description="Ajusta los filtros o crea un nuevo prospecto manualmente."
            />
          )}
        </div>

        {/* El pie: el rango a la izquierda, Anterior y Siguiente a la derecha.
            Entre los dos, las páginas de alrededor para saltar sin ir de una en
            una (en el móvil, solo las flechas). */}
        {total > 0 && (
          <nav aria-label="Paginación" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border px-4 py-2.5 text-sm text-muted-foreground lg:px-6">
            <span className="tabular-nums">{desde}–{hasta} de {total}</span>
            <span className="flex-1" />
            {totalPages > 1 && (
              <span className="hidden items-center gap-0.5 md:flex">
                {getVisiblePages().map((p) => (
                  <Button
                    key={p}
                    variant="ghost"
                    size="sm"
                    onClick={() => setPage(p)}
                    aria-current={p === page ? 'page' : undefined}
                    aria-label={`Página ${p}`}
                    className={'min-w-7 px-2 tabular-nums' + (p === page ? ' text-foreground' : '')}
                  >
                    {p}
                  </Button>
                ))}
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              aria-label="Página anterior"
            >
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page >= totalPages}
              aria-label="Página siguiente"
            >
              Siguiente
            </Button>
          </nav>
        )}
      </div>

      {/* En el móvil, lo que en el PC va junto a «Nuevo prospecto» (#1441). */}
      {esMovil && accionesDeLaLista && (
        <div className="flex items-center gap-2 border-t border-border px-4 py-2.5">
          <span className="flex-1 text-sm text-tenue">Más acciones</span>
          {accionesDeLaLista}
        </div>
      )}

      {/* LO QUE TOCA, HOY Y MAÑANA. Diego, 18/11 (PR #883): se queda en
          Prospectos, debajo de la lista, que ahora abre primero; y separado en
          «Hoy» y «Mañana», cada uno con su número. Es la misma cola del
          Dashboard: los números y las personas salen del servidor. */}
      <div>
        <LoQueTocaHoyYManana projectId={proyectoDeLaCola} projectIds={campusCsv} onAbrir={(id) => setDrawerLeadId(id)} />
      </div>

      </div>
      {/* /LA LISTA */}

      {/* Convertir prospecto — dialog inline.
          Importante: en modo "Todos los proyectos" activeProject.id es -1 (sentinel),
          asi que tomamos el project_id del propio lead para no enviar -1 al backend. */}
      <Suspense fallback={null}>
        <ConversionDialog
          open={!!convertingLead}
          onClose={() => setConvertingLead(null)}
          lead={convertingLead}
          projectId={convertingLead?.project_id || activeProject?.id}
          onCreated={handleConversionCreated}
        />
      </Suspense>

      {/* Marcar contactado — registra nota + opcional próximo contacto */}
      <Suspense fallback={null}>
        <ContactedDialog
          open={!!confirmingContact}
          lead={confirmingContact}
          onClose={() => setConfirmingContact(null)}
          onSaved={() => { setConfirmingContact(null); refetch(); }}
        />
      </Suspense>

      {/* Bulk action bar — sticky abajo cuando hay seleccion */}
      {selectedIds.length > 0 && (
        <BulkActionBar
          count={selectedIds.length}
          onClear={clearSelection}
          onChangeStatus={can('leads.edit') ? (status => handleBulkStatusChange(status)) : undefined}
          onReassign={can('leads.assign') ? (gestorId => handleBulkReassign(gestorId)) : undefined}
          onExport={can('leads.export') ? handleBulkExportCsv : undefined}
          onMarcarContactado={can('leads.edit') ? marcarContactadosEnBloque : undefined}
          onCopiarContactos={copiarContactosEnBloque}
          gestores={gestores}
          isAdmin={veGestoras && can('leads.assign')}
          loading={bulkLoading}
        />
      )}

      {/* Crear recordatorio inline */}
      <ReminderQuickDialog
        open={!!reminderLead}
        lead={reminderLead}
        onClose={() => setReminderLead(null)}
        onSaved={() => { setReminderLead(null); refetch(); }}
      />

      {/* Import CSV */}
      <Suspense fallback={null}>
        <CsvImportDialog
          open={csvImportOpen}
          onClose={() => setCsvImportOpen(false)}
          projectId={activeProject?.id}
          onImported={({ ok }) => { if (ok > 0) refetch(); }}
        />
      </Suspense>

      {/* Drawer detalle rapido */}
      <Suspense fallback={null}>
        <LeadDrawer
          leadId={drawerLeadId}
          open={drawerLeadId !== null}
          onClose={() => setDrawerLeadId(null)}
        />
      </Suspense>

      {/* Soft delete (superadmin) */}
      <Suspense fallback={null}>
        <SoftDeleteDialog
          open={!!deletingLead}
          lead={deletingLead}
          onClose={() => setDeletingLead(null)}
          onDeleted={() => { setDeletingLead(null); refetch(); }}
        />
      </Suspense>

      {/* Reportar como spam (gestor/admin) */}
      <Suspense fallback={null}>
        {/* `leadId` y `leadNombre`, no el prospecto entero: es lo que declara
            el dialogo. Le llegaba `lead`, asi que `leadId` venia vacio, y con
            el vacio su `canSubmit` es falso — el boton de enviar estaba
            apagado siempre. Reportar un spam no ha funcionado nunca. */}
        <SpamReportDialog
          open={!!reportingSpamLead}
          leadId={reportingSpamLead?.id}
          leadNombre={reportingSpamLead?.nombre}
          onClose={() => setReportingSpamLead(null)}
          onReported={() => setReportingSpamLead(null)}
        />
      </Suspense>

      {/* Enrolar en secuencia */}
      <Suspense fallback={null}>
        <EnrollSequenceModal
          leadId={enrollLeadId}
          open={enrollLeadId !== null}
          onClose={() => setEnrollLeadId(null)}
          onEnrolled={() => setEnrollLeadId(null)}
        />
      </Suspense>

      {/* Plantillas WhatsApp por proyecto */}
      

      {/* Export universal (CRM-196) */}
      <Suspense fallback={null}>
        <ExportDialog
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          context="leads"
          title="Exportar prospectos"
          filename={`prospectos-${activeProject?.slug || activeProject?.nombre || 'crm'}-${hoyEnMadrid()}`}
          columns={getLeadExportColumns()}
          rows={exportRows}
          scope={
            <section className="rounded-md border border-border bg-muted/20 p-3 space-y-3">
              <div>
                <p className="text-xs font-semibold text-foreground mb-1.5">¿Qué prospectos exportar?</p>
                <div className="flex rounded-md border border-border overflow-hidden text-xs font-semibold">
                  <button type="button" onClick={() => setExportScope('filtros')}
                    className={`flex-1 h-8 ${expScope === 'filtros' ? 'bg-primary/10 text-primary' : 'bg-card text-muted-foreground hover:bg-muted/50'}`}>
                    Con los filtros activos
                  </button>
                  <button type="button" onClick={() => setExportScope('todos')}
                    className={`flex-1 h-8 border-l border-border ${expScope === 'todos' ? 'bg-primary/10 text-primary' : 'bg-card text-muted-foreground hover:bg-muted/50'}`}>
                    Todos (sin filtros)
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {expScope === 'filtros'
                    ? 'Exporta exactamente lo que ves ahora (estado, fechas, búsqueda…).'
                    : 'Exporta todos los leads de los proyectos elegidos, ignorando los filtros.'}
                </p>
              </div>

              {exportableProjects.length > 1 && (
                <div>
                  <p className="text-xs font-semibold text-foreground mb-1.5">Proyectos a incluir</p>
                  <div className="flex flex-wrap gap-1.5">
                    {exportableProjects.map((p) => {
                      const on = expProjectIds.includes(p.id);
                      return (
                        <button key={p.id} type="button" onClick={() => toggleExportProject(p.id)}
                          className={`h-7 px-2.5 rounded-full border text-xs font-medium ${
                            on ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground hover:bg-muted'}`}>
                          {on ? '✓ ' : ''}{p.nombre}
                        </button>
                      );
                    })}
                  </div>
                  {expProjectIds.length === 0 && (
                    <p className="text-xs text-warning mt-1">Elige al menos un proyecto.</p>
                  )}
                </div>
              )}
            </section>
          }
        />
      </Suspense>

      <Suspense fallback={null}>
        {wasapiOpen && activeProject?.id && (
          <WasapiExportDialog
            open={wasapiOpen}
            projectId={activeProject.id}
            onClose={() => setWasapiOpen(false)}
          />
        )}
      </Suspense>

    </div>
  );
}

