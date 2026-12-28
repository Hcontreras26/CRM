import { useEffect, useRef, useState, useCallback } from 'react';
import client from '@/shared/api/client';
import { useProjectContext } from '@/contexts/ProjectContext';
import { useAuth } from '@/contexts/AuthContext';
import PageHeader from '@/shared/components/ui/PageHeader';
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import KpiCard from '@/shared/components/ui/KpiCard';
import { toast } from '@/shared/hooks/useToast';
import {
  CreditCard, ArrowsClockwise, CheckCircle, XCircle, WarningCircle, ArrowSquareOut,
  Link as LinkIcon, MagnifyingGlass, ArrowCounterClockwise, CaretDown,
} from '@phosphor-icons/react';
import { ponerAmbito } from '@/shared/lib/ambitoInforme';
import usePermission from '@/shared/hooks/usePermission';
import CobrosDeIA from '@/modules/ia-dashboard/components/CobrosDeIA';
import { PROYECTOS_IA } from '@/shared/lib/proyectosIA';

type Payment = {
  id: number;
  stripe_id: string;
  type: string;
  status: string;
  amount: number;
  currency: string;
  customer_email: string | null;
  customer_name: string | null;
  description: string | null;
  payment_method: string | null;
  disputed: boolean;
  dispute_id: string | null;
  dispute_status: string | null;
  dispute_reason: string | null;
  dispute_amount: number | null;
  dispute_evidence_due_by: string | null;
  dispute_my_decision: string | null;
  dispute_notes: string | null;
  refunded: boolean;
  refunded_amount: number | null;
  conversion_id: number | null;
  lead_id: number | null;
  lead_nombre: string | null;
  link_method: string | null;
  /** A qué pertenece el cobro: curso de la conversión y factura emitida por él. */
  producto_contratado?: string | null;
  factura_codigo?: string | null;
  stripe_created_at: string;
};

type Stats = {
  total: number; succeeded: number; failed: number; disputed: number; refunded: number; unlinked: number;
  total_cobrado: number; total_refunded: number;
  sync: { last_sync_at: string | null; total_imported: number; last_error: string | null } | null;
};

const fmt = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(Number(n || 0));
const fmtDate = (s: string | null) => s ? new Date(s).toLocaleString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

/** Un parrafo en blanco dentro de un `confirm`. */
const BLANCO = '\n\n';

export default function StripePaymentsPage() {
  const { user } = useAuth();
  // Asociar a mano mueve dinero y emite factura: solo admin y superadmin.
  // La gestora ve el correo del cobro, lo pone en la ficha del cliente y
  // sincroniza; el match se hace solo.
  // Lo que dice el servidor (#423): sale si salía antes Y tiene el permiso.
  const { can } = usePermission();
  const puedeAsociar = (user?.role === 'admin' || user?.role === 'superadmin') && can('stripe.edit');
  const { activeProject, activeIssuerId } = useProjectContext() as {
    activeProject: { id?: number | null; nombre?: string };
    activeIssuerId: number | null;
  };
  const pid = activeProject?.id;
  // Un campus concreto: el corte, la clave y sincronizar son de UNA cuenta de
  // Stripe. Con una empresa o «Todos» (#218) el id es -1 y no hay una sola.
  const unCampus = Boolean(pid && pid > 0);

  const [payments, setPayments] = useState<Payment[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);

  /**
   * ¿Tiene clave de Stripe guardada este proyecto?
   *
   * Sin esto, la pantalla vacía decía «pulsa Sincronizar» a alguien que no
   * puede sincronizar nada: los tres botones fallan hasta que la clave está.
   * Son dos situaciones distintas --no conectado, y conectado sin cobros--
   * y solo una tiene algo que hacer.
   */
  const [hayClave, setHayClave] = useState<boolean | null>(null);
  /**
   * Si este proyecto trae sus cobros por SUPABASE en vez de por Stripe.
   *
   * Los dos caminos existen y traen lo mismo --lo que ha entrado-- pero esta
   * pantalla solo mira `stripe_payments`. Tarot tiene 23 cobros importados de
   * su Supabase y aqui salia «sin pagos»: la entrada del menu promete «lo que
   * ha entrado» y enseñaba una pantalla vacia. Peor que un error, porque
   * parece que no ha entrado nada.
   */
  const [porSupabase, setPorSupabase] = useState(false);

  const [loading, setLoading] = useState(true);
  // El servidor no ha respondido: no es lo mismo que «sin cobros todavía» (QA de la #1413).
  const [fallo, setFallo] = useState(false);
  const [syncing, setSyncing] = useState(false);
  // «Importar ▾» (#1390): las importaciones largas, en un menú. Sueltas, los
  // botones de la cabecera caían en dos filas a 1280 px. Se cierra al pulsar
  // fuera o con Escape.
  const [menuImportar, setMenuImportar] = useState(false);
  const menuImportarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuImportar) return undefined;
    const fuera = (e: MouseEvent) => {
      if (!menuImportarRef.current?.contains(e.target as Node)) setMenuImportar(false);
    };
    // Al cerrar con Escape el foco vuelve al botón «Importar» (QA de la #1413).
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuImportar(false);
      menuImportarRef.current?.querySelector<HTMLElement>('button[aria-haspopup]')?.focus();
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [menuImportar]);
  const [filters, setFilters] = useState({ status: '', linked: '', search: '', from: '', to: '' });

  /** Si hay algun filtro puesto: la barra se enseña aunque no salga nada, o
   *  no habria forma de quitarlo. */
  const hayFiltro = Boolean(filters.search || filters.from || filters.to || filters.status || filters.linked);
  const [linkDialog, setLinkDialog] = useState<Payment | null>(null);
  const [disputeDialog, setDisputeDialog] = useState<Payment | null>(null);

  const load = useCallback(async () => {
    if (!pid && !activeIssuerId) return;
    setLoading(true);
    setFallo(false);
    try {
      // Los cobros ya estan en nuestra base, asi que una EMPRESA es leer los de
      // sus campus --no hablar con varias cuentas de Stripe--.
      const qs = ponerAmbito(new URLSearchParams({ limit: '100' }), { activeIssuerId, activeProject });
      if (filters.status) qs.set('status', filters.status);
      if (filters.linked) qs.set('linked', filters.linked);
      if (filters.search) qs.set('search', filters.search);
      if (filters.from) qs.set('from', new Date(filters.from).toISOString());
      if (filters.to) qs.set('to', new Date(filters.to + 'T23:59:59').toISOString());
      // Las cifras de arriba salen del MISMO filtro que la tabla de abajo: si se
      // acota un rango de fechas, el cobrado es el de ese rango. Antes la
      // cabecera pedia siempre el historico entero y no cuadraba con la lista.
      const [r1, r2] = await Promise.all([
        client.get<Payment[]>(`/stripe-payments?${qs}`),
        client.get<Stats>(`/stripe-payments/stats?${qs}`),
      ]);
      if (r1.success) setPayments(r1.data || []);
      if (r2.success) setStats(r2.data || null);
    } catch {
      setFallo(true); setPayments([]); setStats(null);
    } finally { setLoading(false); }
  }, [pid, activeIssuerId, filters]);

  useEffect(() => { load(); }, [load]);

  /*
    EL CORTE, PARA MARCAR LAS FILAS.

    Con el histórico absoluto traído, en esta tabla conviven cobros que se
    pueden facturar y cobros que YA se facturaron fuera del CRM. Los segundos
    siguen fuera del filtro de facturables —ahí no cambia nada—, pero aquí se
    ven, y a un clic de «ASOCIAR». Sin decirlo, la tabla los presenta igual que
    a los demás.
  */
  const [corte, setCorte] = useState<string | null>(null);
  useEffect(() => {
    if (!unCampus) return;
    let vivo = true;
    client.get<{ corte: string | null }>(`/stripe-payments/corte?projectId=${pid}`)
      .then((r) => { if (vivo) setCorte(r?.data?.corte || null); })
      .catch(() => { if (vivo) setCorte(null); });
    return () => { vivo = false; };
  }, [pid, unCampus]);
  const esAnteriorAlCorte = (fecha: string | number | null) => {
    if (!corte || !fecha) return false;
    const d = typeof fecha === 'number' ? new Date(fecha * 1000) : new Date(fecha);
    return d < new Date(`${String(corte).slice(0, 10)}T00:00:00`);
  };

  async function syncNow(fullHistory = false, desdeElPrincipio = false) {
    if (!unCampus) {
      toast({ title: 'Elige un campus para sincronizar', description: 'Cada campus tiene su propia cuenta de Stripe.' });
      return;
    }
    setSyncing(true);
    try {
      const res = await client.post<{ imported: number; pages: number }>(
        `/stripe-payments/sync`, { projectId: pid, fullHistory, desdeElPrincipio });
      if (res.success) {
        toast({ title: '✓ Sincronizado', description: `${res.data?.imported} pagos importados (${res.data?.pages} páginas)` });
        await load();
      } else {
        toast({ title: 'Error', description: (res as { error?: string }).error || 'Sync falló', variant: 'destructive' });
      }
    } catch (e: unknown) {
      const err = e as { data?: { error?: string }; message?: string };
      toast({ title: 'Error', description: err?.data?.error || err?.message || 'Error de red', variant: 'destructive' });
    } finally { setSyncing(false); }
  }

  // Si hay clave de Stripe o de Supabase lo dice Integraciones (`integrations.view`):
  // quien ve los cobros sin ese permiso no lo pregunta, o el servidor le da 403 (#631).
  const veIntegraciones = can('integrations.view');
  useEffect(() => {
    if (!unCampus || !veIntegraciones) return;
    let vivo = true;
    client.get(`/integrations/stripe?projectId=${pid}`)
      .then((r) => { if (vivo) setHayClave(Boolean(r?.data?.has_secret)); })
      .catch(() => { if (vivo) setHayClave(null); });
    // Supabase y los «Cobros» de IA son del #44, solo en pruebas: en /crm ni se
    // pregunta (el servidor de producción tampoco acepta ese proveedor).
    if (PROYECTOS_IA) {
      client.get(`/integrations/supabase?projectId=${pid}`)
        .then((r) => { if (vivo) setPorSupabase(Boolean(r?.data?.has_secret)); })
        .catch(() => {});
    }
    return () => { vivo = false; };
  }, [pid, unCampus, veIntegraciones]);

  if (!pid) {
    return <div className="p-8 text-muted-foreground">Selecciona un proyecto.</div>;
  }

  if (hayClave === false && porSupabase) {
    return (
      <div className="space-y-5 pb-8">
        <PageHeader
          title="Cobros"
          subtitle={`Lo que ha entrado en ${activeProject?.nombre || 'el proyecto'}, con sus renovaciones y devoluciones`}
        />
        <CobrosDeIA projectId={activeProject.id} nombre={activeProject?.nombre} />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      <PageHeader
        title="Pagos Stripe"
        subtitle={`Histórico de pagos sincronizados desde Stripe — ${activeProject?.nombre || ''}`}
        actions={(
          <div className="flex items-center gap-2 max-sm:flex-wrap max-sm:justify-end sm:shrink-0">
            {/* El recorrido de la pantalla (18/11). */}
            <VerRecorrido id="pagos-stripe" listo={!loading} />
            <button onClick={() => syncNow(false)} disabled={syncing || hayClave === false} data-recorrido="stripe-sincronizar"
              title={hayClave === false ? 'Falta la clave de Stripe de este proyecto' : 'Trae los ultimos 30 dias'}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted disabled:opacity-50">
              <ArrowsClockwise size={14} weight="bold" className={syncing ? 'animate-spin' : ''} /> {syncing ? 'Sincronizando…' : 'Sincronizar'}
            </button>
            <div ref={menuImportarRef} className="relative">
              <button type="button" onClick={() => setMenuImportar((v) => !v)} disabled={syncing}
                aria-haspopup="menu" aria-expanded={menuImportar}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50">
                <ArrowCounterClockwise size={14} weight="bold" /> Importar
                <CaretDown size={12} weight="bold" className={menuImportar ? 'rotate-180 transition-transform' : 'transition-transform'} />
              </button>
              {menuImportar && (
                <div role="menu" aria-label="Importar de Stripe" className="absolute right-0 z-20 mt-1 w-80 overflow-hidden rounded-md border border-border bg-card shadow-lg">
                  <button type="button" role="menuitem" onClick={() => { setMenuImportar(false); syncNow(true); }}
                    disabled={hayClave === false} title={hayClave === false ? 'Falta la clave de Stripe de este proyecto' : undefined}
                    className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-muted disabled:opacity-50 disabled:hover:bg-transparent">
                    <ArrowCounterClockwise size={16} className="mt-0.5 shrink-0 text-muted-foreground" />
                    <span>
                      <span className="block text-sm font-semibold">Importar desde el alta</span>
                      <span className="block text-[11px] text-muted-foreground">Trae todo desde el alta del proyecto. Puede tardar varios minutos.</span>
                    </span>
                  </button>
                  {/* Solo cuando YA hay cobros: sirve para cuadrar con Stripe, y
                      antes del primer sincronizado no hay nada que cuadrar. */}
                  {payments.length > 0 && (
                    // EL HISTÓRICO ABSOLUTO, APARTE Y CON AVISO. Trae también lo
                    // anterior al corte. Sirve para que el CRM cuadre con lo que dice
                    // Stripe —la última casilla del #44— y no cambia lo facturable: lo
                    // de antes del corte sigue fuera de ese filtro y en la tabla sale
                    // marcado. Pero es la vez que más datos entran de golpe, así que
                    // se pregunta.
                    <button type="button" role="menuitem"
                      onClick={() => {
                        setMenuImportar(false);
                        if (!confirm(
                          'Se traerá TODO el histórico de la cuenta de Stripe, incluido lo anterior '
                          + 'a la fecha de alta del proyecto.' + BLANCO
                          + 'Eso no cambia lo facturable: lo anterior al corte seguirá fuera de ese '
                          + 'filtro y saldrá marcado en la tabla. Sirve para que el CRM cuadre con Stripe.' + BLANCO
                          + '¿Seguir?')) return;
                        syncNow(true, true);
                      }}
                      className="flex w-full items-start gap-2.5 border-t border-border px-3 py-2.5 text-left hover:bg-warning-soft">
                      <ArrowCounterClockwise size={16} className="mt-0.5 shrink-0 text-warning" />
                      <span>
                        <span className="block text-sm font-semibold text-warning">Histórico absoluto</span>
                        <span className="block text-[11px] text-muted-foreground">Incluye lo anterior a la fecha de alta. No lo hace facturable.</span>
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      />

      {/* KPIs. Sin un solo cobro son cuatro ceros que no dicen nada y
          empujan hacia abajo lo unico util, que es como conectar. */}
      {stats && payments.length > 0 && (
        <div className={`grid grid-cols-2 gap-3 ${puedeAsociar ? 'md:grid-cols-4' : 'md:grid-cols-3'}`} data-recorrido="stripe-cifras">
          {/* El importe global de la pasarela es informacion de direccion:
              la gestora ve sus cobros en la ficha de cada cliente, no el total. */}
          {puedeAsociar && (
            <KpiCard icon={CheckCircle} iconBg="bg-success-soft text-success-soft-foreground"
              label="Cobrado" numericValue={Number(stats.total_cobrado)} format={(n) => fmt(Number(n))} />
          )}
          <KpiCard icon={XCircle} iconBg="bg-destructive-soft text-destructive-soft-foreground"
            label="Fallidos" numericValue={stats.failed} />
          <KpiCard icon={WarningCircle} iconBg="bg-warning-soft text-warning-soft-foreground"
            label="Disputas activas" numericValue={stats.disputed} />
          <KpiCard icon={LinkIcon} iconBg="bg-info-soft text-info-soft-foreground"
            label="Sin asociar" numericValue={stats.unlinked} badge={stats.unlinked > 0 ? 'Revisar' : 'OK'}
            badgeColor={stats.unlinked > 0 ? 'bg-warning-soft text-warning-soft-foreground' : 'bg-success-soft text-success-soft-foreground'} />
        </div>
      )}

      {stats?.sync && (
        <div className="text-xs text-muted-foreground bg-muted/30 rounded-md p-2 flex items-center justify-between flex-wrap gap-2">
          <span>Última sync: <strong>{fmtDate(stats.sync.last_sync_at)}</strong> · Total importados: <strong>{stats.sync.total_imported}</strong></span>
          {stats.sync.last_error && <span className="text-destructive">Error último intento: {stats.sync.last_error}</span>}
        </div>
      )}

      {/* Filtros. No se pintan sobre una tabla vacia: filtrar la nada no lleva
          a ninguna parte, y aqui lo que hace falta es conectar el proyecto.
          Si hay filtro puesto SI se enseñan, o no habria forma de quitarlo. */}
      {(payments.length > 0 || hayFiltro) && (
      <div className="bg-card border border-border rounded-md p-3 flex flex-wrap gap-2 items-center" data-recorrido="stripe-filtros">
        <div className="relative flex-1 min-w-[200px]">
          <MagnifyingGlass size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input aria-label="Buscar por email, nombre o identificador de Stripe" value={filters.search} onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
            placeholder="Email, nombre, stripe id o ID de ficha…"
            className="w-full h-9 pl-8 pr-3 rounded-md border border-border bg-background text-sm" />
        </div>
        <select aria-label="Estado del pago" value={filters.status} onChange={(e) => setFilters(f => ({ ...f, status: e.target.value }))}
          className="h-9 px-2 rounded-md border border-border bg-card text-sm">
          <option value="">Todos los estados</option>
          <option value="succeeded">Cobrados</option>
          <option value="failed">Fallidos</option>
          <option value="pending">Pendientes</option>
        </select>
        <select aria-label="Asociado a una venta o sin asociar" value={filters.linked} onChange={(e) => setFilters(f => ({ ...f, linked: e.target.value }))}
          className="h-9 px-2 rounded-md border border-border bg-card text-sm">
          <option value="">Todos</option>
          <option value="yes">Asociados</option>
          <option value="no">Sin asociar</option>
        </select>
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <label className="text-muted-foreground" htmlFor="stripe-desde">Desde</label>
          <input id="stripe-desde" type="date" value={filters.from} onChange={(e) => setFilters(f => ({ ...f, from: e.target.value }))}
            className="h-9 px-2 rounded-md border border-border bg-card text-sm" />
          <label className="text-muted-foreground ml-1" htmlFor="stripe-hasta">Hasta</label>
          <input id="stripe-hasta" type="date" value={filters.to} onChange={(e) => setFilters(f => ({ ...f, to: e.target.value }))}
            className="h-9 px-2 rounded-md border border-border bg-card text-sm" />
          {(filters.from || filters.to) && (
            <button type="button" aria-label="Quitar las fechas" title="Quitar las fechas" onClick={() => setFilters(f => ({ ...f, from: '', to: '' }))}
              className="h-9 px-2 text-xs text-muted-foreground hover:text-foreground">×</button>
          )}
        </div>
      </div>
      )}

      {/* Tabla */}
      <div className="bg-card border border-border rounded-lg overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Cargando…</div>
        ) : fallo ? (
          <div className="p-8 text-center space-y-1">
            <WarningCircle size={28} className="mx-auto text-muted-foreground mb-1" weight="duotone" />
            <p className="font-semibold text-sm">No se han podido cargar los pagos</p>
            <p className="text-xs text-muted-foreground">No es que no haya: el servidor no ha respondido. Vuelve a intentarlo.</p>
            <button type="button" onClick={() => load()} className="mt-3 inline-flex items-center h-9 px-4 rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted">Reintentar</button>
          </div>
        ) : payments.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <CreditCard size={32} className="text-muted-foreground mx-auto" weight="duotone" />
            {hayClave === false ? (
              <>
                <p className="font-semibold text-sm">
                  {activeProject?.nombre || 'Este proyecto'} todavía no está conectado a Stripe
                </p>
                <p className="mx-auto max-w-md text-xs text-muted-foreground">
                  {porSupabase
                    ? 'Sus cobros entran por Supabase, no por Stripe: los verás en Ventas, no en esta pantalla. Conectar Stripe además solo hace falta para el MRR, las bajas y sus motivos.'
                    : 'Falta su clave. Mientras no esté, los botones de arriba no pueden traer nada. Vale una clave restringida de solo lectura.'}
                </p>
                <a
                  href={`${(import.meta.env.BASE_URL || '/').replace(/\/$/, '')}${porSupabase ? '/finanzas/ventas' : '/finanzas/integraciones'}`}
                  className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  {porSupabase ? 'Ver sus cobros en Ventas' : 'Ir a Integraciones'}
                </a>
              </>
            ) : (
              <>
                <p className="font-semibold text-sm">Sin cobros todavía</p>
                <p className="mx-auto max-w-md text-xs text-muted-foreground">
                  La clave está guardada. Pulsa <strong>Sincronizar</strong> para traer los últimos
                  treinta días, o <strong>Importar desde el alta</strong> para todo lo posterior a
                  la fecha de corte del proyecto.
                </p>
              </>
            )}
          </div>
        ) : (
          <table className="tabla-cifras w-full text-[13px]">
            <thead className="bg-muted/50 border-y">
              <tr>
                <th className="px-3 py-2 text-left text-xs text-muted-foreground">Fecha</th>
                <th className="px-3 py-2 text-left text-xs text-muted-foreground">Cliente</th>
                <th className="px-3 py-2 text-right text-xs text-muted-foreground">Importe</th>
                <th className="px-3 py-2 text-left text-xs text-muted-foreground">Estado</th>
                <th className="px-3 py-2 text-left text-xs text-muted-foreground">Asociado a</th>
                <th className="px-3 py-2 text-left text-xs text-muted-foreground">Stripe</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}
                  className={`border-b last:border-0 hover:bg-muted/30 ${
                    !p.conversion_id && p.status === 'succeeded'
                      ? 'bg-destructive-soft/70 border-l-2 border-l-destructive'
                      : ''}`}>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {fmtDate(p.stripe_created_at)}
                    {esAnteriorAlCorte(p.stripe_created_at) && (
                      <span
                        className="block text-[10px] font-bold text-warning"
                        title="Anterior a la fecha desde la que este proyecto factura. Ya se facturó fuera del CRM: asociarlo emitiría una factura repetida."
                      >
                        ANTES DEL CORTE · no facturable
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-medium">{p.customer_name || '—'}</div>
                    <div className="text-xs text-muted-foreground">{p.customer_email || '—'}</div>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums font-semibold">
                    {fmt(p.amount)}
                    {p.refunded && <div className="text-[10px] text-destructive">Reembolsado {p.refunded_amount ? fmt(p.refunded_amount) : ''}</div>}
                  </td>
                  <td className="px-3 py-2">
                    {p.disputed ? (
                      <button onClick={() => setDisputeDialog(p)} data-recorrido="stripe-disputa"
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-warning-soft text-warning-soft-foreground hover:bg-warning-soft/70"
                        title="Ver detalle de disputa">
                        DISPUTA ↗
                      </button>
                    ) : (
                      <StatusBadge status={p.status} disputed={false} refunded={p.refunded} />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {p.conversion_id ? (
                      <div className="text-[11px] leading-tight">
                        <span className="inline-flex items-center gap-1 text-success-soft-foreground font-medium">
                          <LinkIcon size={11} weight="bold" /> {p.lead_nombre || `Conv #${p.conversion_id}`}
                          <span className="text-muted-foreground">({p.link_method?.startsWith('auto') ? 'auto' : 'manual'})</span>
                        </span>
                        {/* A qué pertenece: concepto/curso y su factura si ya se emitió */}
                        {(p.producto_contratado || p.description) && (
                          <div className="text-muted-foreground truncate max-w-[220px]" title={p.producto_contratado || p.description || ''}>
                            {p.producto_contratado || p.description}
                          </div>
                        )}
                        {p.factura_codigo && (
                          <div className="text-[10px] text-primary font-semibold">Factura {p.factura_codigo}</div>
                        )}
                      </div>
                    ) : (
                      puedeAsociar ? (
                      <button onClick={() => setLinkDialog(p)} data-recorrido="stripe-asociar"
                        title="Este cobro no está asociado a ningún cliente: asócialo para que genere su factura"
                        className="text-[11px] font-bold text-destructive-soft-foreground hover:underline inline-flex items-center gap-1 text-left">
                        <LinkIcon size={11} weight="bold" />
                        NO ASOCIADO A UN CLIENTE · ASOCIAR
                      </button>
                      ) : (
                      <span data-recorrido="stripe-sin-asociar"
                        title={`Pon el correo ${p.customer_email || 'del cobro'} en la ficha del cliente y pulsa Sincronizar: se asocia solo`}
                        className="text-[11px] font-bold text-destructive-soft-foreground inline-flex items-center gap-1 text-left">
                        <LinkIcon size={11} weight="bold" />
                        NO ASOCIADO · pon el correo en la ficha y sincroniza
                      </span>
                      )
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <a href={`https://dashboard.stripe.com/payments/${p.stripe_id}`} target="_blank" rel="noopener noreferrer"
                      className="text-[11px] text-muted-foreground hover:text-primary inline-flex items-center gap-1">
                      {p.stripe_id.slice(0, 12)}… <ArrowSquareOut size={10} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {linkDialog && (
        <LinkDialog payment={linkDialog} projectId={pid} onClose={() => setLinkDialog(null)} onLinked={() => { setLinkDialog(null); load(); }} />
      )}
      {disputeDialog && (
        <DisputeDialog payment={disputeDialog} onClose={() => setDisputeDialog(null)} onUpdated={() => { setDisputeDialog(null); load(); }} />
      )}
    </div>
  );
}

const DISPUTE_REASON_LABELS: Record<string, string> = {
  fraudulent: 'Fraude (cliente dice no autorizar)',
  duplicate: 'Cargo duplicado',
  product_not_received: 'Producto no recibido',
  product_unacceptable: 'Producto no aceptable',
  subscription_canceled: 'Suscripción cancelada',
  unrecognized: 'No reconoce el cargo',
  credit_not_processed: 'Reembolso no procesado',
  general: 'General',
  incorrect_account_details: 'Datos de cuenta incorrectos',
  insufficient_funds: 'Fondos insuficientes',
  bank_cannot_process: 'Banco no puede procesar',
  debit_not_authorized: 'Débito no autorizado',
  customer_initiated: 'Iniciada por cliente',
};

const DISPUTE_STATUS_LABELS: Record<string, string> = {
  warning_needs_response: 'Aviso — necesita respuesta',
  warning_under_review: 'Aviso — en revisión',
  warning_closed: 'Aviso — cerrado',
  needs_response: 'Necesita respuesta',
  under_review: 'En revisión Stripe',
  charge_refunded: 'Reembolsado (caso cerrado)',
  won: 'Ganada',
  lost: 'Perdida',
};

const MY_DECISION_OPTIONS = [
  { value: 'pending', label: 'Pendiente de revisión', color: 'bg-warning-soft text-warning-soft-foreground' },
  { value: 'contest', label: 'Vamos a impugnarla (es inválida)', color: 'bg-info-soft text-info-soft-foreground' },
  { value: 'accept_refund', label: 'Aceptamos / reembolsamos', color: 'bg-primary/10 text-primary' },
  { value: 'won', label: 'Ganada', color: 'bg-success-soft text-success-soft-foreground' },
  { value: 'lost', label: 'Perdida', color: 'bg-destructive-soft text-destructive-soft-foreground' },
  { value: 'closed', label: 'Cerrada', color: 'bg-muted text-muted-foreground' },
];

function DisputeDialog({ payment, onClose, onUpdated }: { payment: Payment; onClose: () => void; onUpdated: () => void }) {
  const [decision, setDecision] = useState(payment.dispute_my_decision || 'pending');
  const [notes, setNotes] = useState(payment.dispute_notes || '');
  const [saving, setSaving] = useState(false);

  const dueBy = payment.dispute_evidence_due_by ? new Date(payment.dispute_evidence_due_by) : null;
  const hoursLeft = dueBy ? Math.max(0, Math.floor((dueBy.getTime() - Date.now()) / 3600000)) : null;
  const daysLeft = hoursLeft != null ? Math.floor(hoursLeft / 24) : null;
  const overdue = dueBy && dueBy.getTime() < Date.now();

  async function save() {
    setSaving(true);
    try {
      const res = await client.patch(`/stripe-payments/${payment.id}/dispute`, { decision, notes });
      if (res.success) {
        toast({ title: '✓ Decisión guardada' });
        onUpdated();
      } else {
        toast({ title: 'Error', description: (res as { error?: string }).error, variant: 'destructive' });
      }
    } catch (e: unknown) {
      const err = e as { data?: { error?: string }; message?: string };
      toast({ title: 'Error', description: err?.data?.error || err?.message, variant: 'destructive' });
    } finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto" onClick={onClose}>
      <div className="bg-card rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 border-b border-border flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-warning-soft text-warning-soft-foreground flex items-center justify-center flex-shrink-0">
            <WarningCircle size={22} weight="duotone" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-base">Disputa — {fmt(payment.dispute_amount || payment.amount)}</h3>
            <p className="text-xs text-muted-foreground">
              {payment.customer_name || payment.customer_email} · Cobro original {fmt(payment.amount)} · {fmtDate(payment.stripe_created_at)}
            </p>
          </div>
        </div>

        <div className="p-4 space-y-4 text-sm">
          {/* Banner deadline */}
          {dueBy && (
            <div className={`p-3 rounded-lg border ${overdue ? 'bg-destructive-soft border-destructive/30 text-destructive-soft-foreground' : daysLeft! <= 2 ? 'bg-warning-soft border-warning/30 text-warning-soft-foreground' : 'bg-info-soft border-info/30 text-info-soft-foreground'}`}>
              <p className="font-semibold text-xs">⏰ Fecha límite para responder a Stripe:</p>
              <p className="text-lg font-bold tabular-nums">{fmtDate(payment.dispute_evidence_due_by)}</p>
              <p className="text-xs">{overdue ? 'VENCIDO — Stripe ya decidió o pronto lo hará' : `Quedan ${daysLeft} días (${hoursLeft}h)`}</p>
            </div>
          )}

          {/* Info Stripe */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-muted-foreground">Razón Stripe</p>
              <p className="font-semibold">{DISPUTE_REASON_LABELS[payment.dispute_reason || ''] || payment.dispute_reason || '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Estado en Stripe</p>
              <p className="font-semibold">{DISPUTE_STATUS_LABELS[payment.dispute_status || ''] || payment.dispute_status || '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Email cliente</p>
              <p className="font-mono text-[11px]">{payment.customer_email || '—'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Asociado a lead</p>
              <p>{payment.lead_nombre || <span className="text-warning">Sin asociar</span>}</p>
            </div>
          </div>

          {/* Tu decisión */}
          <div className="border-t border-border pt-3">
            <label className="text-xs font-semibold uppercase text-muted-foreground">Tu decisión interna</label>
            <div className="grid grid-cols-2 gap-2 mt-2">
              {MY_DECISION_OPTIONS.map(opt => (
                <button key={opt.value} onClick={() => setDecision(opt.value)}
                  className={`text-left p-2 rounded-md border text-xs ${decision === opt.value ? 'border-primary ring-2 ring-primary/20 ' + opt.color : 'border-border bg-card hover:bg-muted/30'}`}>
                  <div className="font-semibold">{opt.label}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase text-muted-foreground">Notas internas</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
              placeholder="Por qué decidiste eso, evidencia que vas a usar, etc."
              className="w-full mt-1 px-3 py-2 rounded-md border border-border bg-background text-sm" />
          </div>
        </div>

        <div className="p-3 border-t border-border flex flex-wrap justify-between gap-2 bg-muted/20">
          {payment.dispute_id && (
            <a href={`https://dashboard.stripe.com/disputes/${payment.dispute_id}`} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted">
              <ArrowSquareOut size={14} weight="bold" /> Responder en Stripe Dashboard
            </a>
          )}
          <div className="flex gap-2 ml-auto">
            <button onClick={onClose} className="h-9 px-3 rounded-md border border-border bg-card text-sm hover:bg-muted">Cerrar</button>
            <button onClick={save} disabled={saving}
              className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50">
              {saving ? 'Guardando…' : 'Guardar decisión'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Los estados de Stripe, en castellano (#1390). Uno que no esté aquí sale tal
// cual viene, para no esconderlo.
const ESTADOS_PAGO: Record<string, string> = {
  succeeded: 'Cobrado',
  failed: 'Fallido',
  pending: 'Pendiente',
  canceled: 'Cancelado',
};

function StatusBadge({ status, disputed, refunded }: { status: string; disputed: boolean; refunded: boolean }) {
  if (disputed) return <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-warning-soft text-warning-soft-foreground">Disputa</span>;
  if (refunded) return <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary">Reembolso</span>;
  const map: Record<string, string> = {
    succeeded: 'bg-success-soft text-success-soft-foreground',
    failed: 'bg-destructive-soft text-destructive-soft-foreground',
    pending: 'bg-info-soft text-info-soft-foreground',
  };
  return (
    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${map[status] || 'bg-muted text-muted-foreground'}`}>
      {ESTADOS_PAGO[status] || status}
    </span>
  );
}

interface LinkLead { id: number; nombre: string; email: string; status: string }
interface LinkVenta {
  id: number; producto_contratado: string | null; importe_total: number | string | null;
  importe_pagado: number | string | null; fecha_conversion: string | null;
}

// Asociar un cobro de Stripe a un cliente/prospecto y, sobre todo, A QUÉ VENTA.
// Paso 1: buscar (incluye clientes convertidos, no solo prospectos).
// Paso 2: elegir la venta concreta — antes cogía siempre la más reciente a ciegas.
function LinkDialog({ payment, projectId, onClose, onLinked }: { payment: Payment; projectId: number; onClose: () => void; onLinked: () => void }) {
  const [search, setSearch] = useState(payment.customer_email || '');
  const [results, setResults] = useState<LinkLead[]>([]);
  const [sel, setSel] = useState<LinkLead | null>(null);
  const [ventas, setVentas] = useState<LinkVenta[]>([]);
  const [loadingVentas, setLoadingVentas] = useState(false);
  const [linking, setLinking] = useState<number | null>(null);

  useEffect(() => {
    if (!search || sel) { if (!search) setResults([]); return; }
    const timer = setTimeout(async () => {
      // includeConverted: sin esto el backend filtra status <> 'convertido' y los CLIENTES
      // no aparecían nunca — solo prospectos.
      const res = await client.get<LinkLead[]>(
        `/leads?projectId=${projectId}&search=${encodeURIComponent(search)}&includeConverted=true&limit=10&page=1`
      );
      if (res.success) setResults(res.data || []);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, projectId, sel]);

  async function elegirLead(lead: LinkLead) {
    setSel(lead); setLoadingVentas(true); setVentas([]);
    try {
      const res = await client.get<LinkVenta[]>(`/conversions/by-lead/${lead.id}`);
      if (res.success) setVentas(res.data || []);
    } catch { /* noop */ } finally { setLoadingVentas(false); }
  }

  async function link(conversionId?: number) {
    if (!sel) return;
    setLinking(conversionId || -1);
    try {
      const res = await client.post(`/stripe-payments/${payment.id}/link`, { projectId, leadId: sel.id, conversionId: conversionId || undefined });
      if (res.success) {
        toast({ title: '✓ Asociado', description: `Pago ${fmt(payment.amount)} asociado a ${sel.nombre}` });
        onLinked();
      } else {
        toast({ title: 'Error', description: (res as { error?: string }).error, variant: 'destructive' });
      }
    } catch (e: unknown) {
      const err = e as { data?: { error?: string }; message?: string };
      toast({ title: 'Error', description: err?.data?.error || err?.message, variant: 'destructive' });
    } finally { setLinking(null); }
  }

  const num = (v: number | string | null) => Number(v || 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card rounded-lg shadow-xl w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 border-b border-border">
          <h3 className="font-semibold">{sel ? '¿A qué venta se asocia?' : 'Asociar pago a un cliente o prospecto'}</h3>
          <p className="text-xs text-muted-foreground">
            {fmt(payment.amount)} de {payment.customer_email || 'cliente sin email'} — Stripe {payment.stripe_id.slice(0, 14)}…
          </p>
        </div>

        {!sel ? (
          <div className="p-4 space-y-3">
            <input aria-label="Buscar cliente o prospecto por nombre, email o teléfono" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente o prospecto por nombre, email, teléfono o ID de ficha…"
              className="w-full h-10 px-3 rounded-md border border-border bg-background text-sm" autoFocus />
            <div className="max-h-72 overflow-y-auto space-y-1">
              {results.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">{search ? 'Sin coincidencias' : 'Empezá a escribir…'}</p>
              ) : results.map(l => (
                <button key={l.id} onClick={() => elegirLead(l)}
                  className="w-full text-left p-2 rounded-md hover:bg-muted/50 flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{l.nombre}</div>
                    <div className="text-xs text-muted-foreground truncate">{l.email || 'sin email'}</div>
                  </div>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold shrink-0 ml-2 ${l.status === 'convertido' ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'}`}>
                    {l.status === 'convertido' ? 'CLIENTE' : 'PROSPECTO'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium truncate">{sel.nombre}</p>
              <button onClick={() => { setSel(null); setVentas([]); }} className="text-[11px] text-primary shrink-0 ml-2">← Cambiar</button>
            </div>
            {loadingVentas ? <p className="text-xs text-muted-foreground py-3">Cargando ventas…</p>
              : ventas.length === 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-warning">Este cliente no tiene ventas registradas. Se puede asociar solo al cliente (sin importe ni factura).</p>
                  <button onClick={() => link(undefined)} disabled={linking !== null}
                    className="w-full h-9 rounded-md border border-border text-sm hover:bg-muted disabled:opacity-50">
                    {linking !== null ? 'Asociando…' : 'Asociar solo al cliente'}
                  </button>
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-1">
                  {ventas.map(v => {
                    const pend = num(v.importe_total) - num(v.importe_pagado);
                    return (
                      <button key={v.id} onClick={() => link(v.id)} disabled={linking !== null}
                        className="w-full text-left p-2 rounded-md border border-border hover:bg-muted/50 disabled:opacity-50">
                        <div className="text-sm font-medium truncate">{v.producto_contratado || 'Venta'}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {fmt(num(v.importe_total))} · cobrado {fmt(num(v.importe_pagado))} ·{' '}
                          <span className={pend > 0.01 ? 'text-warning font-semibold' : 'text-success'}>
                            {pend > 0.01 ? `pendiente ${fmt(pend)}` : 'saldada'}
                          </span>
                          {v.fecha_conversion ? ` · ${String(v.fecha_conversion).slice(0, 10)}` : ''}
                        </div>
                        <div className="text-[11px] text-primary mt-0.5">{linking === v.id ? 'Asociando…' : 'Asociar a esta venta'}</div>
                      </button>
                    );
                  })}
                  <p className="text-[10px] text-muted-foreground pt-1">
                    Si ese cobro ya estaba registrado o ya tiene factura, se vincula sin volver a sumarlo.
                  </p>
                </div>
              )}
          </div>
        )}

        <div className="p-3 border-t border-border flex justify-end">
          <button onClick={onClose} className="h-9 px-3 rounded-md border border-border bg-card text-sm hover:bg-muted">Cerrar</button>
        </div>
      </div>
    </div>
  );
}
