// Comisiones (#1390): la misma pantalla en MultiCRM y en ISEIE. La disposición
// es la de ISEIE (cabecera corta, tarjetas con céntimos, «Reglas por gestor» y
// «Cómo funciona»); las funciones, las de MultiCRM (mes o histórico, exportar,
// pagar varias a la vez y filtrar por gestor). «Cerrar mes» no está: llamaba a
// /commissions/close-month, que no existe en ningún servidor, y siempre acababa
// en «Cierre no disponible».
import Persona from '@/shared/components/ui/Persona';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  CurrencyEur, CheckCircle, Gear, DownloadSimple, ArrowRight, WarningCircle,
} from '@phosphor-icons/react';
import { commissionsApi, type CommissionStats } from '../api/commissions.api';
import { monthLabel, rangoDelMes, getCommissionExportColumns, type CommissionRow } from '../lib/period';
import { useAuth } from '@/contexts/AuthContext';
import { useProjectContext } from '@/contexts/ProjectContext';
import client from '@/shared/api/client';
import PageHeader from '@/shared/components/ui/PageHeader';
import { Pantalla } from '@/shared/components/ui/Seccion';
import EmptyState from '@/shared/components/ui/EmptyState';
import SkeletonTable from '@/shared/components/ui/SkeletonTable';
import Select from '@/shared/components/ui/Select';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import { toast } from '@/shared/hooks/useToast';
import usePermission from '@/shared/hooks/usePermission';
import { inputClass } from '@/shared/lib/ui';
import { cn } from '@/shared/lib/utils';
import { formatCurrency as fmt, formatDate } from '@/shared/lib/format';
import { ambitoComoObjeto } from '@/shared/lib/ambitoInforme';
// El recorrido guiado de la pantalla: señala, paso a paso, cada parte.
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import { hoyEnMadrid } from '@/shared/lib/fechas';
import { buttonVariants } from '@/shared/components/ui/button';
import { FranjaCifras, CifraFranja } from '@/shared/components/ui/FranjaCifras';

const RulesDialog = lazy(() => import('../components/RulesDialog'));
const ExportDialog = lazy(() => import('@/shared/components/export/ExportDialog'));

type Estado = 'pendiente' | 'pagado' | 'cancelado';
// Lo justo de cada gestora para el filtro (ISEIE no tiene `@/shared/types`).
type User = { id: number; nombre: string; role?: string };
type Fila = CommissionRow & { estado?: Estado | null };

const PESTANAS: { v: Estado | ''; label: string }[] = [
  { v: '', label: 'Todas' },
  { v: 'pendiente', label: 'Pendientes' },
  { v: 'pagado', label: 'Pagadas' },
  { v: 'cancelado', label: 'Canceladas' },
];
const ESTADO_LABEL: Record<Estado, string> = { pendiente: 'Pendiente', pagado: 'Pagada', cancelado: 'Cancelada' };
const ESTADO_TONO: Record<Estado, string> = {
  pendiente: 'bg-warning-soft text-warning-soft-foreground',
  pagado: 'bg-success-soft text-success-soft-foreground',
  cancelado: 'bg-destructive-soft text-destructive-soft-foreground',
};

function Tarjeta({ label, value, hint, tono }: { label: string; value: string; hint?: string; tono?: 'pendiente' | 'pagado' }) {
  return <CifraFranja titulo={label} cifra={value} detalle={hint} tono={tono === 'pendiente' ? 'aviso' : 'neutro'} />;
}

const sePuedePagar = (r: Fila) => r.estado === 'pendiente' && Number(r.importe_comision) > 0;

export default function CommissionsPage() {
  const { user } = useAuth() as { user: { id?: number; role?: string } | null };
  // Lo que dice el servidor (#423): sale si salía antes Y tiene el permiso.
  const { can } = usePermission();
  const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';
  const puedePagar = isAdmin && can('commissions.pagar');
  const { activeProject, activeIssuerId } = useProjectContext() as {
    activeProject: { id?: number | null } | null; activeIssuerId?: number | null;
  };

  const hoy = new Date();
  const [periodo, setPeriodo] = useState<'mes' | 'todo'>('mes');
  const [year, setYear] = useState(hoy.getFullYear());
  const [month, setMonth] = useState(hoy.getMonth() + 1);
  const [estado, setEstado] = useState<Estado | ''>('');
  const [gestor, setGestor] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [filas, setFilas] = useState<Fila[]>([]);
  const [stats, setStats] = useState<CommissionStats | null>(null);
  const [loading, setLoading] = useState(true);
  // La carga falló (QA #1413): se dice, en vez de «Sin comisiones» y ceros.
  const [fallo, setFallo] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [pagarUna, setPagarUna] = useState<Fila | null>(null);
  const [pagarVarias, setPagarVarias] = useState(false);
  const [reglasAbiertas, setReglasAbiertas] = useState(false);
  const [exportar, setExportar] = useState(false);

  const nombrePeriodo = periodo === 'mes' ? monthLabel(year, month) : 'todo el histórico';
  // El periodo va al servidor (#1390): la lista y las tarjetas cuentan lo mismo.
  // Antes MultiCRM filtraba la lista en la pantalla y las tarjetas sumaban todo.
  // Depende del id, no del objeto del campus: un objeto nuevo en cada render
  // volvía a pedir la lista sin parar.
  const campusId = activeProject?.id ?? null;
  const params = useMemo(() => ({
    ...ambitoComoObjeto({ activeIssuerId: activeIssuerId ?? null, activeProject: campusId ? { id: campusId } : null }),
    ...(periodo === 'mes' ? rangoDelMes(year, month) : {}),
    ...(isAdmin && gestor ? { userId: gestor } : {}),
  }), [activeIssuerId, campusId, periodo, year, month, isAdmin, gestor]);

  async function load(): Promise<void> {
    if (!user) return;
    setLoading(true);
    setFallo(false);
    try {
      const [lista, cifras] = await Promise.all([
        (isAdmin ? commissionsApi.list : commissionsApi.listMine)({ ...params, ...(estado ? { estado } : {}) }),
        (isAdmin ? commissionsApi.stats : commissionsApi.statsMine)(params),
      ]);
      // De la venta más reciente a la más antigua: el servidor las ordena por la
      // fecha de la comisión, que en una misma tanda es la misma para todas.
      if (lista.success) setFilas([...((lista.data || []) as Fila[])].sort((a, b) =>
        String(b.fecha_compra || '').localeCompare(String(a.fecha_compra || '')) || b.id - a.id));
      if (cifras.success && cifras.data) setStats(cifras.data);
    } catch (err: any) {
      setFallo(true);
      setFilas([]);
      setStats(null);
      toast({ title: 'No se pudieron cargar las comisiones', description: err?.data?.error || err?.message, variant: 'destructive' });
    } finally { setLoading(false); }
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [user?.id, params, estado]);
  useEffect(() => { setSelected(new Set()); }, [params, estado]);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      // Las gestoras y las líderes de equipo, que también cobran comisión; sin
      // `limit` el servidor daba 20 y faltaban personas (25/11/2026).
      const listas = await Promise.all(['gestor', 'lider_equipo'].map((rol) => client.get(`/users?role=${rol}&active=true&limit=100`)
        .then((r: any) => (r.success ? ((r.data?.users || r.data || []) as User[]) : [])).catch(() => [] as User[])));
      setUsers(listas.flat().filter((u) => u.role !== 'superadmin').sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
    })();
  }, [isAdmin]);

  const pagables = filas.filter(sePuedePagar);
  const todasMarcadas = pagables.length > 0 && pagables.every((r) => selected.has(r.id));
  function marcar(id: number): void {
    setSelected((prev) => { const s = new Set(prev); if (s.has(id)) s.delete(id); else s.add(id); return s; });
  }

  async function pagar(ids: number[]): Promise<void> {
    // El día de hoy en España, no en UTC (#1457): a las 00:30 de Madrid aún es «ayer» en UTC.
    const fecha_pago = hoyEnMadrid();
    let ok = 0; let mal = 0;
    for (const id of ids) {
      try { await commissionsApi.pay(id, { fecha_pago }); ok++; } catch { mal++; }
    }
    toast({
      title: ok === 1 ? 'Comisión pagada' : `${ok} comisiones pagadas`,
      description: mal > 0 ? `${mal} no se pudieron marcar` : undefined,
      variant: mal > 0 ? 'destructive' : 'default',
    });
    setSelected(new Set());
    load();
  }

  const cantidad = Number(stats?.cantidad || 0);
  const pagadas = filas.filter((r) => r.estado === 'pagado').length;

  return (
    /* Margen de scroll en lo que señala el recorrido: la barra fija de arriba no
       tapa el principio al subir hasta ello. */
    <Pantalla className="max-sm:[&_[data-recorrido]]:scroll-mt-64">
      <PageHeader
        title={isAdmin ? 'Comisiones' : 'Mis comisiones'}
        subtitle={isAdmin
          ? 'Calcula y paga las comisiones de tus gestores por cada venta cerrada.'
          : 'Tus comisiones por las ventas que has cerrado.'}
        actions={(
          <div className="flex items-center gap-2 max-sm:flex-wrap max-sm:justify-end">
            <VerRecorrido id="comisiones" listo={!loading} />
            <button
              type="button"
              onClick={() => (filas.length ? setExportar(true) : toast({ title: 'No hay comisiones que exportar en este periodo' }))}
              title="Exportar (Excel, CSV o JSON)"
              className="inline-flex items-center gap-1.5 h-8 px-2 sm:px-2.5 rounded-[7px] text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground whitespace-nowrap"
            >
              <DownloadSimple size={16} aria-hidden="true" /> <span className="max-sm:sr-only">Exportar</span>
            </button>
            {isAdmin && can('commissions.reglas') && (
              <button
                type="button"
                onClick={() => setReglasAbiertas(true)}
                className={buttonVariants()}
              >
                <Gear size={14} /> Reglas
              </button>
            )}
          </div>
        )}
      />

      {/* El periodo: un mes o todo el histórico. */}
      <div data-recorrido="comisiones-periodo" className="fila-desliza flex flex-wrap items-center gap-2 border-b border-border bg-card px-4 py-2.5 lg:px-6">
        {(['mes', 'todo'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriodo(p)}
            aria-pressed={periodo === p}
            className={`h-8 px-2.5 rounded-[7px] text-sm font-medium transition-colors ${periodo === p ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'}`}
          >
            {p === 'mes' ? 'Un mes' : 'Todo el histórico'}
          </button>
        ))}
        {periodo === 'mes' && (
          <>
            <Select<number>
              value={month}
              onChange={setMonth}
              options={Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: new Date(2000, i, 1).toLocaleDateString('es-ES', { month: 'long' }) }))}
              ariaLabel="Mes"
              className="w-36"
            />
            <input type="number" min="2020" max="2099" value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Año" className={cn(inputClass, 'w-20')} />
            <button type="button" onClick={() => { const d = new Date(); d.setMonth(d.getMonth() - 1); setMonth(d.getMonth() + 1); setYear(d.getFullYear()); }} className="inline-flex h-8 flex-none items-center whitespace-nowrap rounded-[7px] px-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
              Mes anterior
            </button>
            <button type="button" onClick={() => { const d = new Date(); setMonth(d.getMonth() + 1); setYear(d.getFullYear()); }} className="inline-flex h-8 flex-none items-center whitespace-nowrap rounded-[7px] px-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
              Mes actual
            </button>
          </>
        )}
        <span className="ml-auto text-xs text-muted-foreground max-sm:hidden">
          {filas.length === 1 ? '1 comisión' : `${filas.length} comisiones`} en {nombrePeriodo}
        </span>
      </div>

      <FranjaCifras etiqueta="Las comisiones del periodo" recorrido="comisiones-tarjetas">
        {/* Sin datos (cargando o con la carga caída) va una raya, no un cero que parezca un total. */}
        <Tarjeta label="Total a pagar" value={stats ? fmt(stats.pendiente || 0) : '—'} hint="Pendiente en el periodo" tono="pendiente" />
        <Tarjeta label="Pagado en el periodo" value={stats ? fmt(stats.pagado || 0) : '—'} hint={!stats || (estado && estado !== 'pagado') ? 'En el periodo' : pagadas === 1 ? '1 comisión' : `${pagadas} comisiones`} tono="pagado" />
        <Tarjeta label="Comisiones" value={stats ? String(cantidad) : '—'} hint="En el periodo" />
        <Tarjeta label="Importe medio" value={stats ? fmt(cantidad > 0 ? Number(stats.total || 0) / cantidad : 0) : '—'} hint="Por comisión" />
      </FranjaCifras>

      <div className="border-b border-border bg-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 pt-5 pb-3 lg:px-6">
          <div>
            <h3 className="text-sm font-semibold">Comisiones del periodo</h3>
            <p className="text-xs text-muted-foreground mt-0.5">De la venta más reciente a la más antigua.</p>
          </div>
          <div data-recorrido="comisiones-estado" className="fila-desliza flex flex-wrap items-center gap-1.5 text-sm">
            {PESTANAS.map(({ v, label }) => (
              <button
                key={v || 'todas'}
                type="button"
                onClick={() => setEstado(v)}
                aria-pressed={estado === v}
                className={`h-7 px-2.5 rounded-[7px] inline-flex items-center gap-1 font-medium transition-colors ${estado === v ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'}`}
              > {label}
              </button>
            ))}
            {isAdmin && users.length > 0 && (
              <Select<string>
                value={gestor}
                onChange={setGestor}
                options={[{ value: '', label: 'Todos los gestores' }, ...users.map((u) => ({ value: String(u.id), label: u.nombre }))]}
                ariaLabel="Filtrar por gestor"
                className="w-48 sm:ml-2"
              />
            )}
          </div>
        </div>

        {puedePagar && selected.size > 0 && (
          <div className="px-4 py-2 border-y border-border bg-primary/5 flex items-center justify-between gap-2 flex-wrap lg:px-6">
            <span className="text-xs font-medium text-primary">
              {selected.size === 1 ? '1 seleccionada para pagar' : `${selected.size} seleccionadas para pagar`}
            </span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setSelected(new Set())} className="text-xs text-muted-foreground hover:text-foreground underline">Quitar la selección</button>
              <button type="button" onClick={() => setPagarVarias(true)} className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90">
                <CheckCircle size={12} /> Marcarlas como pagadas
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <SkeletonTable rows={5} columns={7} className="border-0" />
        ) : fallo ? (
          <EmptyState
            icon={WarningCircle}
            title="No se han podido cargar las comisiones"
            description="No es que no haya: el servidor no ha respondido. Vuelve a intentarlo."
            action={<button type="button" onClick={() => load()} className="inline-flex items-center h-9 px-3 rounded-[7px] text-sm font-medium text-primary hover:bg-muted">Reintentar</button>}
          />
        ) : filas.length === 0 ? (
          <EmptyState
            icon={CurrencyEur}
            title={estado ? `Sin comisiones ${ESTADO_LABEL[estado].toLowerCase()}s` : 'Sin comisiones en el periodo'}
            description="Las comisiones se calculan solas al cerrar una venta, con las reglas activas. Cambia el periodo o el filtro."
          />
        ) : (
          /* La tabla (PC) y las tarjetas (móvil) juntas: lo que señala el recorrido. */
          <div data-recorrido="comisiones-lista">
            <div className="relative hidden md:block overflow-x-auto border-t border-border [&_td:first-child]:pl-4 [&_th:first-child]:pl-4 lg:[&_td:first-child]:pl-6 lg:[&_th:first-child]:pl-6 [&_td:last-child]:pr-4 [&_th:last-child]:pr-4 lg:[&_td:last-child]:pr-6 lg:[&_th:last-child]:pr-6">
              <table className="tabla-cifras w-full text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    {puedePagar && (
                      <th className="px-3 py-2.5 w-9">
                        {pagables.length > 0 && (
                          <input type="checkbox" checked={todasMarcadas} onChange={() => setSelected(todasMarcadas ? new Set() : new Set(pagables.map((r) => r.id)))}
                            aria-label="Seleccionar todas las pendientes" className="accent-primary cursor-pointer" />
                        )}
                      </th>
                    )}
                    <th className="text-left px-4 py-2.5 font-medium">Venta</th>
                    <th className="text-left px-4 py-2.5 font-medium">{isAdmin ? 'Gestor y cliente' : 'Cliente'}</th>
                    <th className="text-left px-4 py-2.5 font-medium">Producto</th>
                    <th className="text-right px-4 py-2.5 font-medium">Base</th>
                    <th className="text-right px-4 py-2.5 font-medium">%</th>
                    <th className="text-right px-4 py-2.5 font-medium">Comisión</th>
                    <th className="text-left px-4 py-2.5 font-medium">Estado</th>
                    {puedePagar && <th className="px-4 py-2.5"><span className="sr-only">Acciones</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {filas.map((r) => (
                    <tr key={r.id} className={`border-b border-border last:border-0 hover:bg-muted/30 ${selected.has(r.id) ? 'bg-primary/5' : ''}`}>
                      {puedePagar && (
                        <td className="px-3 py-3">
                          {sePuedePagar(r) && (
                            <input type="checkbox" checked={selected.has(r.id)} onChange={() => marcar(r.id)}
                              aria-label={`Seleccionar comisión ${r.id}`} className="accent-primary cursor-pointer" />
                          )}
                        </td>
                      )}
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{r.fecha_compra ? formatDate(r.fecha_compra) : '—'}</td>
                      <td className="px-4 py-3 min-w-0">
                        <Persona anchoClassName="max-w-52 2xl:max-w-80" nombre={isAdmin ? r.user_nombre : r.lead_nombre} debajo={isAdmin ? r.lead_nombre : undefined} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground max-w-[220px] truncate" title={r.product_nombre || r.producto_contratado || ''}>
                        {r.product_nombre || r.producto_contratado || '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{fmt(r.importe_base || 0)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{Number(r.pct || 0)} %</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">{fmt(r.importe_comision || 0)}</td>
                      <td className="px-4 py-3">
                        {r.estado && <span className={`whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-medium ${ESTADO_TONO[r.estado]}`}>{ESTADO_LABEL[r.estado]}</span>}
                        {r.fecha_pago && <p className="text-xs text-muted-foreground mt-0.5 whitespace-nowrap">{formatDate(r.fecha_pago)}</p>}
                      </td>
                      {puedePagar && (
                        <td className="px-4 py-3 text-right">
                          {sePuedePagar(r) && (
                            <button type="button" onClick={() => setPagarUna(r)} className="inline-flex items-center gap-1 min-h-8 px-2 text-xs font-medium text-primary hover:underline whitespace-nowrap">
                              Pagar <ArrowRight size={10} />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-border border-t border-border">
              {filas.map((r) => (
                <div key={r.id} className="px-4 py-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium break-words">{r.lead_nombre}</div>
                      <div className="text-xs text-muted-foreground line-clamp-2 break-words" title={r.product_nombre || r.producto_contratado || undefined}>{r.product_nombre || r.producto_contratado || '—'}</div>
                    </div>
                    {r.estado && <span className={`whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-medium flex-shrink-0 ${ESTADO_TONO[r.estado]}`}>{ESTADO_LABEL[r.estado]}</span>}
                  </div>
                  <div className="grid grid-cols-[1fr_auto_1fr] gap-3 text-sm">
                    <div><div className="text-xs text-muted-foreground">Base</div><div className="tabular-nums">{fmt(r.importe_base || 0)}</div></div>
                    <div><div className="text-xs text-muted-foreground">%</div><div className="tabular-nums">{Number(r.pct || 0)} %</div></div>
                    <div className="text-right"><div className="text-xs text-muted-foreground">Comisión</div><div className="tabular-nums font-semibold">{fmt(r.importe_comision || 0)}</div></div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="text-muted-foreground">
                      {r.fecha_compra ? `Venta del ${formatDate(r.fecha_compra)}` : ''}
                      {isAdmin && r.user_nombre && <span> · <span className="font-medium text-foreground">{r.user_nombre}</span></span>}
                    </div>
                    {puedePagar && sePuedePagar(r) && (
                      <button type="button" onClick={() => setPagarUna(r)} className="inline-flex items-center min-h-8 px-2 text-xs font-medium text-primary hover:underline flex-shrink-0">Pagar</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <section className="grid grid-cols-1 border-b border-border bg-card lg:grid-cols-2">
        <div data-recorrido="comisiones-reglas" className="border-b border-border px-4 py-5 lg:border-b-0 lg:border-r lg:px-6">
          <h3 className="text-sm font-semibold mb-2">
            Reglas por gestor
          </h3>
          <p className="text-xs text-muted-foreground mb-4">El porcentaje que cobra cada gestor, por producto o por todos. Sin regla, nada.</p>
          {isAdmin && can('commissions.reglas') ? (
            <button type="button" onClick={() => setReglasAbiertas(true)} className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] text-sm font-medium text-primary hover:bg-muted">
              <Gear size={13} /> Configurar reglas
            </button>
          ) : (
            <p className="text-xs text-muted-foreground italic">Las reglas las pone quien tiene el permiso de reglas de comisión.</p>
          )}
        </div>
        <div className="px-4 py-5 lg:px-6">
          <h3 className="text-sm font-semibold mb-3">Cómo funciona</h3>
          <ol className="space-y-2.5 text-xs text-muted-foreground">
            {[
              <>Se pone una <strong className="text-foreground">regla</strong>: el gestor cobra un % por un producto (o por todos).</>,
              <>Al cerrar una venta, se <strong className="text-foreground">crea la comisión</strong> sola.</>,
              <>A fin de mes, quien paga <strong className="text-foreground">marca como pagadas</strong> las que ha transferido.</>,
            ].map((texto, i) => (
              <li key={i} className="flex gap-2.5">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-muted text-foreground text-[11px] font-medium flex items-center justify-center">{i + 1}</span>
                <span>{texto}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <Suspense fallback={null}>
        {reglasAbiertas && <RulesDialog onClose={() => setReglasAbiertas(false)} onSaved={load} />}
      </Suspense>
      <ConfirmDialog
        open={pagarUna !== null}
        title="¿Marcarla como pagada?"
        message={pagarUna ? `La comisión de ${pagarUna.user_nombre || 'el gestor'} (${fmt(pagarUna.importe_comision || 0)}) queda pagada con la fecha de hoy.` : ''}
        tone="default"
        confirmLabel="Marcar pagada"
        onConfirm={() => { const r = pagarUna; setPagarUna(null); if (r) pagar([r.id]); }}
        onCancel={() => setPagarUna(null)}
      />
      <ConfirmDialog
        open={pagarVarias}
        title={selected.size === 1 ? '¿Marcar 1 comisión como pagada?' : `¿Marcar ${selected.size} comisiones como pagadas?`}
        message="Todas quedan pagadas con la fecha de hoy. No se puede deshacer."
        tone="default"
        confirmLabel="Sí, marcarlas pagadas"
        onConfirm={() => { setPagarVarias(false); pagar([...selected]); }}
        onCancel={() => setPagarVarias(false)}
      />
      <Suspense fallback={null}>
        <ExportDialog
          open={exportar}
          onClose={() => setExportar(false)}
          context="commissions"
          title="Exportar comisiones"
          filename={`comisiones-${nombrePeriodo.replace(/\s+/g, '_').toLowerCase()}`}
          columns={getCommissionExportColumns()}
          rows={filas}
        />
      </Suspense>
    </Pantalla>
  );
}
