import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useProjectContext } from '@/contexts/ProjectContext';
import useUrlFilters from '@/shared/hooks/useUrlFilters';
import { useIdsDelAmbito, soloDelAmbito } from '@/shared/hooks/useAmbito';
import client from '@/shared/api/client';
import type { Lead, LeadStatus, LeadOrigen } from '@/shared/types';
import { idsDelAmbito } from '@/shared/lib/ambitoInforme';

const PAGE_SIZE = 20;

const URL_DEFAULTS: { q: string; estado: string; seg: string; paso: string; origen: string; pais: string; resp: string; prod: string; multi: string; from: string; to: string; sort: string; dir: string; page: number; dup: string; rein: string; qf: string } = {
  q: '',
  estado: '',
  seg: '',   // por que seguimiento va: 1..4, o 5 = «cinco o mas»
  paso: '',  // en que paso del proceso comercial va (la clave del paso)
  origen: '',
  pais: '',  // país de entrada (#221): código ISO o sin_pais
  resp: '',
  prod: '',
  multi: '',  // CSV de project ids (vacío = sólo proyecto activo)
  from: '',
  to: '',
  sort: 'recent',  // default: CRONOLÓGICO puro (fecha)
  dir: 'desc',     // default: más reciente primero
  page: 1,
  dup: '',
  // El filtro rapido. Va aqui, y no suelto en la pagina, porque ahora lo
  // resuelve el servidor: si no viaja con la peticion, la lista sigue
  // enseñando lo de la pagina que toque (#132).
  qf: '',
  rein: '',
};

export interface LeadStats {
  total: number;
  nuevo: number;
  por_contactar: number;
  contactado: number;
  en_seguimiento: number;
  convertido: number;
  no_interesado: number;
  sin_asignar: number;
}

export interface UseLeadsResult {
  leads: Lead[];
  stats: Partial<LeadStats>;
  total: number;
  page: number;
  totalPages: number;
  setPage: (v: number | ((prev: number) => number)) => void;
  search: string;
  setSearch: (v: string) => void;
  filterEstado: string;
  filterSeguimiento: string;
  filterPaso: string;
  setFilterPaso: (v: string) => void;
  setFilterEstado: (v: string) => void;
  setFilterSeguimiento: (v: string) => void;
  filterOrigen: string;
  setFilterOrigen: (v: string) => void;
  filterPais: string;
  setFilterPais: (v: string) => void;
  filterResponsable: string;
  setFilterResponsable: (v: string) => void;
  filterProducto: string;
  setFilterProducto: (v: string) => void;
  selectedProjectIds: number[];
  setSelectedProjectIds: (ids: number[]) => void;
  dateFrom: string;
  dateTo: string;
  setDateRange: (from: string, to: string) => void;
  sortMode: 'value' | 'recent' | 'urgency' | 'recent_value';
  setSortMode: (m: 'value' | 'recent' | 'urgency' | 'recent_value') => void;
  sortDir: 'asc' | 'desc';
  setSortDir: (d: 'asc' | 'desc') => void;
  filterDup: boolean;
  setFilterDup: (v: boolean) => void;
  filterReincidente: boolean;
  setFilterReincidente: (v: boolean) => void;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  fetchAllForExport: (opts?: { projectIds?: number[]; ignoreFilters?: boolean }) => Promise<Lead[]>;
  /** Pone el estado y quita el filtro rápido, en un solo cambio de la dirección. */
  setFilterEstadoSinRapido: (v: string) => void;
  /** «Quitar todos»: todos los filtros fuera de una vez (el orden se queda). */
  quitarFiltros: () => void;
}

// Backend devuelve `status` y `canal_detectado`; UI usa `estado` y `origen`.
function normalizeLead<T extends Partial<Lead>>(lead: T): T {
  if (!lead) return lead;
  return {
    ...lead,
    estado: (lead.status as LeadStatus | undefined) || (lead.estado as LeadStatus | undefined),
    origen: (lead.canal_detectado as LeadOrigen | undefined) || ((lead as { utms?: { canal_detectado?: LeadOrigen } }).utms?.canal_detectado as LeadOrigen | undefined) || (lead.origen as LeadOrigen | undefined) || ('directo' as LeadOrigen),
  };
}

export function useLeads(): UseLeadsResult {
  const { activeProject, projects, isAllProjects } = useProjectContext() as {
    activeProject: { id?: number } | null;
    projects: Array<{ id: number; sociedad_emisora_id?: number | null }>;
    isAllProjects: boolean;
    activeIssuer: { id: number; nombre: string; campus: Array<{ id: number }> } | null;
  };

  const idsDelAmbito = useIdsDelAmbito();
  const pid = activeProject?.id;

  const [urlFilters, setUrlFilters] = useUrlFilters(URL_DEFAULTS);
  const { q: search, estado: filterEstado, seg: filterSeguimiento, paso: filterPaso, origen: filterOrigen, pais: filterPais, resp: filterResponsable, prod: filterProducto, multi: multiRaw, from: dateFrom, to: dateTo, sort: sortRaw, dir: dirRaw, page, dup: filterDup, rein: filterReincidente, qf: filtroRapido } = urlFilters as {
    q: string; estado: string; seg: string; paso: string; origen: string; pais: string; resp: string; prod: string; multi: string; from: string; to: string; sort: string; dir: string; page: number; dup: string; rein: string; qf: string;
  };
  // Default CRONOLÓGICO ('recent') descendente = más reciente primero.
  const sortMode = (['value', 'recent', 'urgency', 'recent_value'].includes(sortRaw) ? sortRaw : 'recent') as 'value' | 'recent' | 'urgency' | 'recent_value';
  const sortDir = (dirRaw === 'asc' ? 'asc' : 'desc') as 'asc' | 'desc';
  // Con «Todos» o una empresa arriba, solo lo elegido que sea de ese ámbito (#346).
  // La dirección se deja como está: al volver a «Todos», el filtro reaparece.
  const selectedProjectIds: number[] = useMemo(() => {
    const elegidos = multiRaw ? multiRaw.split(',').map((x) => Number(x)).filter((x) => x > 0) : [];
    return isAllProjects ? soloDelAmbito(elegidos, idsDelAmbito) : elegidos;
  }, [multiRaw, isAllProjects, idsDelAmbito]);

  const setSearch = useCallback((v: string) => setUrlFilters({ q: v, page: 1 }), [setUrlFilters]);
  const setFilterEstado = useCallback((v: string) => setUrlFilters({ estado: v, page: 1 }), [setUrlFilters]);
  // Al cambiar de estado se limpia: «seguimiento 3» dentro de «no interesado»
  // no significa nada, y dejarlo puesto daria una lista vacia sin decir por que.
  const setFilterSeguimiento = useCallback((v: string) => setUrlFilters({ seg: v, page: 1 }), [setUrlFilters]);
  // En que paso del proceso va. Como los demas: vive en la direccion, asi
  // que el enlace se puede compartir y sobrevive a recargar.
  const setFilterPaso = useCallback((v: string) => setUrlFilters({ paso: v, page: 1 }), [setUrlFilters]);
  const setFilterOrigen = useCallback((v: string) => setUrlFilters({ origen: v, page: 1 }), [setUrlFilters]);
  // País de entrada (#221): el del subdominio por el que entró el prospecto.
  const setFilterPais = useCallback((v: string) => setUrlFilters({ pais: v, page: 1 }), [setUrlFilters]);
  const setFilterResponsable = useCallback((v: string) => setUrlFilters({ resp: v, page: 1 }), [setUrlFilters]);
  const setFilterProducto = useCallback((v: string) => setUrlFilters({ prod: v, page: 1 }), [setUrlFilters]);
  const setSelectedProjectIds = useCallback((ids: number[]) => setUrlFilters({ multi: ids.length ? ids.join(',') : '', page: 1 }), [setUrlFilters]);
  const setDateRange = useCallback((from: string, to: string) => setUrlFilters({ from, to, page: 1 }), [setUrlFilters]);
  const setSortMode = useCallback((m: 'value' | 'recent' | 'urgency' | 'recent_value') => setUrlFilters({ sort: m, page: 1 }), [setUrlFilters]);
  const setSortDir = useCallback((d: 'asc' | 'desc') => setUrlFilters({ dir: d, page: 1 }), [setUrlFilters]);
  const setFilterDup = useCallback((v: boolean) => setUrlFilters({ dup: v ? '1' : '', page: 1 }), [setUrlFilters]);
  const setFilterReincidente = useCallback((v: boolean) => setUrlFilters({ rein: v ? '1' : '', page: 1 }), [setUrlFilters]);
  // Varios cambios en un clic van en UN parche. `setSearchParams(prev => …)` de
  // react-router 6.30 da como `prev` la dirección del último pintado, no la que
  // acaba de escribir el setter anterior: con diez setters seguidos ganaba el
  // último y «Quitar todos» quitaba uno (CRM#1523, QA ronda 1).
  const setFilterEstadoSinRapido = useCallback((v: string) => setUrlFilters({ estado: v, qf: '', page: 1 }), [setUrlFilters]);
  const quitarFiltros = useCallback(() => setUrlFilters({
    q: '', estado: '', seg: '', paso: '', origen: '', pais: '', resp: '', prod: '', multi: '',
    from: '', to: '', qf: '', dup: '', rein: '', page: 1,
  }), [setUrlFilters]);
  const setPage = useCallback((v: number | ((prev: number) => number)) => {
    const next = typeof v === 'function' ? v(page) : v;
    setUrlFilters({ page: Number(next) || 1 });
  }, [page, setUrlFilters]);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<Partial<LeadStats>>({});
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      setDebouncedSearch(search);
    }, 350);
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [search]);

  const abortRef = useRef<AbortController | null>(null);

  const fetchLeads = useCallback(async (): Promise<void> => {
    // Modo "Todos los proyectos": cruza todos los IDs del usuario, SALVO que
    // el filtro "Proyecto" tenga una selección — esa manda (bug: antes se ignoraba).
    const effectiveIds = isAllProjects
      ? (selectedProjectIds.length > 0 ? selectedProjectIds : idsDelAmbito)
      : selectedProjectIds;
    const hasMulti = effectiveIds.length > 0;
    if (!hasMulti && !pid) return;
    if (isAllProjects && idsDelAmbito.length === 0) return;
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (hasMulti) {
        params.set('projectIds', effectiveIds.join(','));
      } else {
        params.set('projectId', String(pid));
      }
      params.set('page', String(page));
      params.set('limit', String(PAGE_SIZE));
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (filterEstado) params.set('status', filterEstado);
      if (filterSeguimiento) params.set('seguimiento', filterSeguimiento);
      if (filterPaso) params.set('pasoProceso', filterPaso);
      if (filterOrigen) params.set('canal', filterOrigen);
      if (filterPais) params.set('paisEntrada', filterPais);
      if (filterResponsable === 'unassigned') params.set('unassigned', 'true');
      else if (filterResponsable) params.set('responsableId', filterResponsable);
      if (filterProducto) params.set('productId', filterProducto);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      if (sortMode) params.set('sort', sortMode);
      if (sortDir) params.set('dir', sortDir);
      if (filterDup === '1') params.set('duplicated', 'true');
      if (filterReincidente === '1') params.set('reincidente', 'true');
      // Al servidor: antes se aplicaba aqui sobre las 20 filas de la pagina, o
      // sea que «mañana» enseñaba los de mañana QUE CAYERAN en esa pagina.
      if (filtroRapido) params.set('qf', filtroRapido);

      const res = await client.get(`/leads?${params.toString()}`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (res.success) {
        setLeads(((res.data as Lead[]) || []).map(normalizeLead));
        if (res.pagination) {
          setTotal(res.pagination.total || 0);
          setTotalPages(res.pagination.totalPages || 1);
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setError(err?.message || String(err));
      setLeads([]);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [pid, page, debouncedSearch, filterEstado, filterSeguimiento, filterPaso, filterOrigen, filterPais, filterResponsable, filterProducto, selectedProjectIds, isAllProjects, projects, idsDelAmbito, dateFrom, dateTo, sortMode, sortDir, filterDup, filterReincidente, filtroRapido]);

  // Trae TODOS los leads que cumplen los filtros actuales (sin paginar) para
  // exportar. El listado va paginado de 20 en 20; el export debe llevarse todo
  // lo filtrado, no solo la página visible.
  const fetchAllForExport = useCallback(async (opts?: { projectIds?: number[]; ignoreFilters?: boolean }): Promise<Lead[]> => {
    // Alcance de proyectos: override explícito del diálogo, o el de la vista actual.
    const scopeIds = opts?.projectIds && opts.projectIds.length
      ? opts.projectIds
      : (isAllProjects
          ? (selectedProjectIds.length > 0 ? selectedProjectIds : idsDelAmbito)
          : selectedProjectIds);
    const hasMulti = scopeIds.length > 0;
    // Un campus de verdad: con «Todos» `pid` vale -1, y `projectId=-1` da 400 (CRM#859).
    if (!hasMulti && !(pid && pid > 0)) return [];
    const ignoreFilters = !!opts?.ignoreFilters;
    const baseParams = () => {
      const p = new URLSearchParams();
      if (hasMulti) p.set('projectIds', scopeIds.join(','));
      else p.set('projectId', String(pid));
      // "Todo sin filtros" solo respeta el alcance de proyecto; ignora el resto.
      if (!ignoreFilters) {
        if (debouncedSearch) p.set('search', debouncedSearch);
        if (filterEstado) p.set('status', filterEstado);
        if (filterSeguimiento) p.set('seguimiento', filterSeguimiento);
        if (filterPaso) p.set('pasoProceso', filterPaso);
        if (filterOrigen) p.set('canal', filterOrigen);
        if (filterPais) p.set('paisEntrada', filterPais);
        if (filterResponsable === 'unassigned') p.set('unassigned', 'true');
        else if (filterResponsable) p.set('responsableId', filterResponsable);
        if (filterProducto) p.set('productId', filterProducto);
        if (dateFrom) p.set('dateFrom', dateFrom);
        if (dateTo) p.set('dateTo', dateTo);
        if (filterDup === '1') p.set('duplicated', 'true');
        if (filterReincidente === '1') p.set('reincidente', 'true');
        // Tambien aqui: el export «con los filtros puestos» tiene que incluir
        // el filtro rapido, o exportaria mas gente de la que se ve.
        if (filtroRapido) p.set('qf', filtroRapido);
      }
      if (sortMode) p.set('sort', sortMode);
      if (sortDir) p.set('dir', sortDir);
      return p;
    };
    // El backend limita el page-size a 500 → paginamos hasta traer TODO lo filtrado.
    const PAGE = 500;
    const all: Lead[] = [];
    let page = 1;
    // Tope de seguridad (50k) para no colgar el navegador si algo va mal.
    for (let guard = 0; guard < 100; guard++) {
      const p = baseParams();
      p.set('page', String(page));
      p.set('limit', String(PAGE));
      const res = await client.get(`/leads?${p.toString()}`);
      if (!res.success) break;
      const batch = ((res.data as Lead[]) || []).map(normalizeLead);
      all.push(...batch);
      const total = (res as { pagination?: { total?: number } }).pagination?.total ?? all.length;
      if (batch.length < PAGE || all.length >= total) break;
      page += 1;
    }
    return all;
  }, [pid, debouncedSearch, filterEstado, filterSeguimiento, filterPaso, filterOrigen, filterPais, filterResponsable, filterProducto, selectedProjectIds, isAllProjects, projects, idsDelAmbito, dateFrom, dateTo, sortMode, sortDir, filterDup, filterReincidente, filtroRapido]);

  useEffect(() => () => {
    if (abortRef.current) abortRef.current.abort();
  }, []);

  const fetchStats = useCallback(async (): Promise<void> => {
    try {
      // Construye el querystring con los mismos filtros del listado para que
      // los chips reflejen el subconjunto filtrado, no el total global.
      const buildFilters = (): string => {
        const p = new URLSearchParams();
        if (debouncedSearch) p.set('search', debouncedSearch);
        if (filterOrigen) p.set('canal', filterOrigen);
        if (filterPais) p.set('paisEntrada', filterPais);
        if (filterResponsable && filterResponsable !== 'unassigned') p.set('responsableId', filterResponsable);
        if (filterProducto) p.set('productId', filterProducto);
        if (dateFrom) p.set('dateFrom', dateFrom);
        if (dateTo) p.set('dateTo', dateTo);        
        if (filterEstado) p.set('status', filterEstado);
        const qs = p.toString();
        return qs ? `&${qs}` : '';
      };
      const extra = buildFilters();
      let merged: Record<string, number> = {};
      if (isAllProjects) {
        if (idsDelAmbito.length === 0) return;
        // Respeta la selección del filtro "Proyecto" (igual que fetchLeads), y
        // dentro de la empresa elegida: los contadores de arriba tienen que
        // contar lo mismo que la lista de abajo.
        const statProjects = (projects || []).filter((p) => (selectedProjectIds.length > 0
          ? selectedProjectIds.includes(p.id)
          : idsDelAmbito.includes(p.id)));
        const results = await Promise.all(
          statProjects.map((p) => client.get(`/leads/stats?projectId=${p.id}${extra}`).catch(() => ({ success: false } as any)))
        );
        results.forEach((r: any) => {
          if (r.success) {
            const d = r.data || {};
            for (const k of ['total', 'nuevos', 'por_contactar', 'contactados', 'en_seguimiento', 'convertidos', 'no_interesados', 'sin_asignar']) {
              merged[k] = (merged[k] || 0) + Number(d[k] || 0);
            }
          }
        });
      } else {
        if (!pid) return;
        const res = await client.get(`/leads/stats?projectId=${pid}${extra}`);
        if (!res.success) return;
        merged = res.data || {};
      }
      setStats({
        total: Number(merged.total) || 0,
        nuevo: Number(merged.nuevos) || 0,
        por_contactar: Number(merged.por_contactar) || 0,
        contactado: Number(merged.contactados) || 0,
        en_seguimiento: Number(merged.en_seguimiento) || 0,
        convertido: Number(merged.convertidos) || 0,
        no_interesado: Number(merged.no_interesados) || 0,
        // Se sumaba arriba y luego se tiraba aqui, asi que `stats.sin_asignar`
        // era `undefined` para todo el mundo. El servidor lo devuelve
        // (lead.model.js: responsable_id IS NULL y aun vivo) y es el numero que
        // dice si hay prospectos que no esta trabajando nadie.
        sin_asignar: Number(merged.sin_asignar) || 0,
      } as Partial<LeadStats>);
    } catch {
      // Stats son secundarios, no bloquear UI
    }
  }, [pid, isAllProjects, projects, selectedProjectIds, idsDelAmbito, debouncedSearch, filterOrigen, filterPais, filterResponsable, filterProducto, dateFrom, dateTo]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return {
    leads,
    stats,
    total,
    page,
    totalPages,
    setPage,
    search,
    setSearch,
    filterEstado,
    filterSeguimiento,
    setFilterEstado,
    setFilterSeguimiento,
    filterPaso,
    setFilterPaso,
    filterOrigen,
    setFilterOrigen,
    filterPais,
    setFilterPais,
    filterResponsable,
    setFilterResponsable,
    filterProducto,
    setFilterProducto,
    selectedProjectIds,
    setSelectedProjectIds,
    dateFrom,
    dateTo,
    setDateRange,
    sortMode,
    setSortMode,
    sortDir,
    setSortDir,
    filterDup: filterDup === '1',
    setFilterDup,
    filterReincidente: filterReincidente === '1',
    setFilterReincidente,
    loading,
    error,
    refetch: fetchLeads,
    fetchAllForExport,
    setFilterEstadoSinRapido,
    quitarFiltros,
  };
}

export interface TimelineItem {
  id: string | number;
  action: string;
  date: string;
  source: string;
  color: string;
  _ts?: number;
}

export interface UseLeadDetailResult {
  lead: Lead | null;
  timeline: TimelineItem[];
  interacciones: any[];
  reminders: any[];
  recordatorio: any;
  utms: any;
  statusHistory: any[];
  loading: boolean;
  error: string | null;
  /** El código HTTP del fallo (403: es de otra gestora), o null. */
  errorStatus: number | null;
  refetch: () => Promise<void>;
  updateStatus: (status: string, motivo?: string) => Promise<any>;
  addInteraction: (tipo: string, nota: string, fecha?: string) => Promise<any>;
  addReminder: (fecha_recordatorio: string, nota: string) => Promise<any>;
  completeReminder: (reminderId: number) => Promise<any>;
  reassign: (responsable_id: number) => Promise<any>;
  updateLead: (fields: Partial<Lead>) => Promise<any>;
}

export function useLeadDetail(id: number | string | null | undefined): UseLeadDetailResult {
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  // Token de request: evita que una respuesta lenta de un lead anterior pise
  // los datos del lead actual (race condition al navegar rápido entre fichas).
  const reqIdRef = useRef(0);

  const fetchLead = useCallback(async (): Promise<void> => {
    if (!id) return;
    const myReq = ++reqIdRef.current;
    setLoading(true);
    setError(null);
    setErrorStatus(null);
    try {
      const res = await client.get(`/leads/${id}`);
      if (reqIdRef.current !== myReq) return; // respuesta obsoleta: ignorar
      if (res.success) {
        setLead(normalizeLead(res.data));
      }
    } catch (err: any) {
      if (reqIdRef.current !== myReq) return; // respuesta obsoleta: ignorar
      setError(err?.message || String(err));
      setErrorStatus(typeof err?.status === 'number' ? err.status : null);
      setLead(null);
    } finally {
      if (reqIdRef.current === myReq) setLoading(false);
    }
  }, [id]);

  // Al cambiar de id, limpiamos el lead anterior para no mostrar datos de otra ficha
  // mientras carga la nueva.
  useEffect(() => {
    setLead(null);
    fetchLead();
  }, [fetchLead]);

  const interacciones = lead?.interactions || [];
  // Los pasos de esta persona, para poder contar en el historial los que
  // alguien marcó a mano. Van aparte porque son de otro módulo.
  const [pasosDelProceso, setPasosDelProceso] = useState<any[]>([]);
  useEffect(() => {
    if (!id) { setPasosDelProceso([]); return; }
    let vivo = true;
    client.get(`/proceso/lead/${id}`)
      .then((r: any) => { if (vivo) setPasosDelProceso(r?.success && Array.isArray(r.data) ? r.data : []); })
      // Sin proceso montado no hay pasos que contar, y eso no es un error.
      .catch(() => { if (vivo) setPasosDelProceso([]); });
    return () => { vivo = false; };
  }, [id, lead?.updated_at]);
  const reminders = lead?.reminders || [];
  const recordatorio = reminders[0] || null;
  const utms = lead?.utms || null;
  const statusHistory = lead?.statusHistory || [];
  const auditLog = ((lead as unknown) as { auditLog?: any[] })?.auditLog || [];

  // Sin emoji. La etiqueta ya dice que campo es —«Nombre», «Telefono»— y el
  // emoji delante no anade nada: es ruido en una linea que se lee de corrido.
  // Ademas la regla del rediseno es iconos, nunca emojis.
  const FIELD_LABELS: Record<string, { label: string }> = {
    nombre: { label: 'Nombre' },
    email: { label: 'Email' },
    telefono: { label: 'Teléfono' },
    notas: { label: 'Notas' },
    producto_interes_id: { label: 'Producto de interés' },
    canal: { label: 'Canal' },
    responsable_id: { label: 'Responsable' },
    custom_fields: { label: 'Campos personalizados' },
  };
  const fmtVal = (v: string | null | undefined) => (v == null || v === '' ? '∅' : (v.length > 60 ? v.slice(0, 60) + '…' : v));

  const timelineStatus: TimelineItem[] = statusHistory.map((h: any, i: number) => ({
    id: `s-${h.id || i}`,
    action: `Estado cambiado a ${h.status_nuevo}${h.changed_by_nombre ? ' por ' + h.changed_by_nombre : ''}`,
    date: h.changed_at ? new Date(h.changed_at).toLocaleString('es-ES') : '',
    _ts: h.changed_at ? new Date(h.changed_at).getTime() : 0,
    source: 'Sistema',
    color: 'hsl(var(--primary))',
  }));
  const timelineAudit: TimelineItem[] = auditLog.map((a: any, i: number) => {
    const meta = FIELD_LABELS[a.field_name] || { label: a.field_name };
    return {
      id: `a-${a.id || i}`,
      action: `${meta.label}: ${fmtVal(a.old_value)} → ${fmtVal(a.new_value)}${a.changed_by_nombre ? ' · por ' + a.changed_by_nombre : ''}`,
      date: a.changed_at ? new Date(a.changed_at).toLocaleString('es-ES') : '',
      _ts: a.changed_at ? new Date(a.changed_at).getTime() : 0,
      source: 'Edición',
      color: 'hsl(var(--info))',
    };
  });

  /**
   * LO QUE SE HABLÓ CON LA PERSONA, que es lo que se viene a buscar aquí.
   *
   * Diego, 24/09: «todo lo del proceso y interacciones debe ponerse aquí en el
   * historial, sí o sí, no puede haber fallos». Y tenía razón: el historial se
   * montaba solo con los cambios de estado y las ediciones de campos, así que
   * una ficha con cuatro llamadas apuntadas enseñaba una línea —«estado
   * cambiado a contactado»— y nada más. Las llamadas vivían en su pestaña, los
   * pasos en la suya, y no había ningún sitio donde leer la relación entera por
   * orden.
   *
   * La nota interna entra también: no es hablar con nadie, pero es parte de lo
   * que pasó y por eso se marca como nota y no como contacto.
   */
  const ICONO_CANAL: Record<string, string> = {
    llamada: 'Llamada', whatsapp: 'WhatsApp', email: 'Correo', nota: 'Nota',
  };
  const timelineContactos: TimelineItem[] = interacciones.map((it: any, i: number) => ({
    id: `i-${it.id || i}`,
    action: `${ICONO_CANAL[it.tipo] || 'Contacto'}: ${it.nota || (it.tipo === 'nota' ? 'Nota' : it.tipo)}`
      + (it.created_by_nombre ? ` · por ${it.created_by_nombre}` : ''),
    date: it.fecha ? new Date(it.fecha).toLocaleString('es-ES') : '',
    _ts: it.fecha ? new Date(it.fecha).getTime() : 0,
    source: it.tipo === 'nota' ? 'Nota' : 'Contacto',
    color: it.tipo === 'nota' ? 'hsl(var(--muted-foreground))' : 'hsl(var(--success))',
  }));

  /**
   * Y los pasos del proceso que alguien dio por hechos a mano.
   *
   * Solo los marcados: son los únicos que tienen hora de verdad —`hecho_at`—.
   * Un paso que se cierra solo, por los contactos apuntados, no necesita línea
   * propia: sus contactos ya están arriba, y repetirlo sería contar dos veces
   * lo mismo.
   */
  const timelinePasos: TimelineItem[] = (pasosDelProceso || [])
    .filter((x: any) => x.hecho_at)
    .map((x: any, i: number) => ({
      id: `p-${x.id || i}`,
      action: `Paso ${x.orden} dado por hecho: ${x.nombre || x.clave}`
        + (x.hecho_por_nombre ? ` · por ${x.hecho_por_nombre}` : ''),
      date: new Date(x.hecho_at).toLocaleString('es-ES'),
      _ts: new Date(x.hecho_at).getTime(),
      source: 'Proceso',
      color: 'hsl(var(--warning))',
    }));

  const timeline: TimelineItem[] = [
    ...timelineStatus, ...timelineAudit, ...timelineContactos, ...timelinePasos,
  ].sort((a, b) => ((b as any)._ts || 0) - ((a as any)._ts || 0));

  if (timeline.length === 0 && lead) {
    timeline.push({
      id: 1,
      action: 'Lead creado',
      date: lead.created_at ? new Date(lead.created_at).toLocaleString('es-ES') : '',
      source: 'Sistema',
      color: 'hsl(var(--primary))',
    });
  }

  const updateStatus = useCallback(async (status: string, motivo?: string): Promise<any> => {
    const body: { status: string; motivo?: string } = { status };
    if (motivo) body.motivo = motivo;
    const res = await client.patch(`/leads/${id}/status`, body);
    if (res.success) await fetchLead();
    return res;
  }, [id, fetchLead]);

  const addInteraction = useCallback(async (tipo: string, nota: string, fecha?: string): Promise<any> => {
    const res = await client.post(`/leads/${id}/interactions`, { tipo, nota, fecha: fecha || undefined });
    if (res.success) await fetchLead();
    return res;
  }, [id, fetchLead]);

  const addReminder = useCallback(async (fecha_recordatorio: string, nota: string): Promise<any> => {
    const res = await client.post(`/leads/${id}/reminders`, { fecha_recordatorio, nota });
    if (res.success) await fetchLead();
    return res;
  }, [id, fetchLead]);

  const completeReminder = useCallback(async (reminderId: number): Promise<any> => {
    const res = await client.patch(`/leads/reminders/${reminderId}/complete`);
    if (res.success) await fetchLead();
    return res;
  }, [fetchLead]);

  const reassign = useCallback(async (responsable_id: number): Promise<any> => {
    const res = await client.patch(`/leads/${id}/reassign`, { responsable_id });
    if (res.success) await fetchLead();
    return res;
  }, [id, fetchLead]);

  const updateLead = useCallback(async (fields: Partial<Lead>): Promise<any> => {
    const res = await client.patch(`/leads/${id}`, fields);
    if (res.success) await fetchLead();
    return res;
  }, [id, fetchLead]);

  return {
    lead,
    timeline,
    interacciones,
    reminders,
    recordatorio,
    utms,
    statusHistory,
    loading,
    error,
    errorStatus,
    refetch: fetchLead,
    updateStatus,
    addInteraction,
    addReminder,
    completeReminder,
    reassign,
    updateLead,
  };
}
