import Dialogo from '@/shared/components/ui/Dialogo';
import Field from '@/shared/components/ui/Field';
import Select from '@/shared/components/ui/Select';
import { inputClass } from '@/shared/lib/ui';
import { cn } from '@/shared/lib/utils';
import type { ReactNode } from 'react';
import Iniciales from '@/shared/components/ui/Iniciales';
import { useEffect, useRef, useState, useCallback } from 'react';
import client from '@/shared/api/client';
import { useProjectContext } from '@/contexts/ProjectContext';
import { useAuth } from '@/contexts/AuthContext';
import SelectorPeriodo from '@/shared/components/ui/SelectorPeriodo';
import PageHeader from '@/shared/components/ui/PageHeader';
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import { FranjaCifras, CifraFranja } from '@/shared/components/ui/FranjaCifras';
import { Pantalla } from '@/shared/components/ui/Seccion';
import BarraFiltros from '@/shared/components/ui/BarraFiltros';
import { Tabla, Th, Td, Fila } from '@/shared/components/ui/Tabla';
import { toast } from '@/shared/hooks/useToast';
import {
  CreditCard, ArrowsClockwise, WarningCircle, ArrowSquareOut,
  Link as LinkIcon, ArrowCounterClockwise, CaretDown,
} from '@phosphor-icons/react';
import { ponerAmbito } from '@/shared/lib/ambitoInforme';
import usePermission from '@/shared/hooks/usePermission';
import CobrosDeIA from '@/modules/ia-dashboard/components/CobrosDeIA';
import { PROYECTOS_IA } from '@/shared/lib/proyectosIA';

import { formatCurrency, formatDate } from '@/shared/lib/format';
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

const fmt = (n: number) => formatCurrency(Number(n || 0));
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
        toast({ title: 'Sincronizado', description: `${res.data?.imported} pagos importados (${res.data?.pages} páginas)` });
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
    <Pantalla>
      <PageHeader
        title="Pagos Stripe"
        subtitle={stats?.sync
          ? `${activeProject?.nombre || ''} · última sincronización ${fmtDate(stats.sync.last_sync_at)} · ${stats.sync.total_imported} importados`
          : `Los cobros que llegan de Stripe a ${activeProject?.nombre || 'este proyecto'}`}
        actions={(
          <div className="flex items-center gap-2 max-sm:flex-wrap max-sm:justify-end sm:shrink-0">
            {/* El recorrido de la pantalla (18/11). */}
            <VerRecorrido id="pagos-stripe" listo={!loading} />
            <button onClick={() => syncNow(false)} disabled={syncing || hayClave === false} data-recorrido="stripe-sincronizar" aria-label={syncing ? 'Sincronizando…' : 'Sincronizar'}
              title={hayClave === false ? 'Falta la clave de Stripe de este proyecto' : 'Trae los últimos 30 días'}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2 text-sm font-medium hover:bg-muted disabled:opacity-50 max-sm:border-transparent max-sm:bg-transparent max-sm:text-muted-foreground sm:px-3">
              <ArrowsClockwise size={14} className={syncing ? 'animate-spin' : ''} /> <span className="max-sm:hidden">{syncing ? 'Sincronizando…' : 'Sincronizar'}</span>
            </button>
            <div ref={menuImportarRef} className="relative">
              <button type="button" onClick={() => setMenuImportar((v) => !v)} disabled={syncing}
                aria-haspopup="menu" aria-expanded={menuImportar}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                Importar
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
                      <span className="block text-xs text-muted-foreground">Trae todo desde el alta del proyecto. Puede tardar varios minutos.</span>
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
                        <span className="block text-xs text-muted-foreground">Incluye lo anterior a la fecha de alta. No lo hace facturable.</span>
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      />

      {/* Las cifras. Sin un solo cobro son cuatro ceros que no dicen nada y
          empujan hacia abajo lo unico util, que es como conectar. */}
      {stats && payments.length > 0 && (
        <FranjaCifras etiqueta="Los cobros de Stripe" recorrido="stripe-cifras">
          {/* El importe global de la pasarela es informacion de direccion:
              la gestora ve sus cobros en la ficha de cada cliente, no el total. */}
          {puedeAsociar && (
            <CifraFranja titulo="Cobrado" cifra={fmt(Number(stats.total_cobrado))} ayuda="Lo que ha entrado por Stripe" />
          )}
          <CifraFranja titulo="Fallidos" cifra={stats.failed} ayuda="Cobros que no pasaron"
            tono={stats.failed > 0 ? 'peligro' : 'neutro'} onClick={() => setFilters(f => ({ ...f, status: 'failed' }))} activo={filters.status === 'failed'} />
          <CifraFranja titulo="Disputas activas" cifra={stats.disputed} ayuda={stats.disputed > 0 ? 'Pulsa «Disputa» en su fila para ver el detalle' : 'Ninguna abierta'}
            tono={stats.disputed > 0 ? 'aviso' : 'neutro'} />
          <CifraFranja titulo="Sin asociar" cifra={stats.unlinked} ayuda={stats.unlinked > 0 ? 'Sin su venta no se facturan' : 'Todo asociado'}
            tono={stats.unlinked > 0 ? 'aviso' : 'neutro'} onClick={() => setFilters(f => ({ ...f, linked: 'no' }))} activo={filters.linked === 'no'} />
        </FranjaCifras>
      )}

      {stats?.sync?.last_error && (
        <p className="border-b border-border bg-destructive-soft px-4 py-2 text-sm text-destructive-soft-foreground lg:px-6">
          El último intento de sincronizar falló: {stats.sync.last_error}
        </p>
      )}

      {/* Filtros. No se pintan sobre una tabla vacia: filtrar la nada no lleva
          a ninguna parte, y aqui lo que hace falta es conectar el proyecto.
          Si hay filtro puesto SI se enseñan, o no habria forma de quitarlo. */}
      {(payments.length > 0 || hayFiltro) && (
      <div className="border-b border-border bg-card px-4 py-2.5 lg:px-6" data-recorrido="stripe-filtros">
        <BarraFiltros
          busqueda={filters.search}
          onBusqueda={(v) => setFilters(f => ({ ...f, search: v }))}
          placeholder="Correo, nombre, id de Stripe o de ficha"
          desplegables={[
            { nombre: 'Estado del pago', valor: filters.status, onChange: (v) => setFilters(f => ({ ...f, status: v })),
              opciones: [{ value: '', label: 'Todos los estados' }, { value: 'succeeded', label: 'Cobrados' }, { value: 'failed', label: 'Fallidos' }, { value: 'pending', label: 'Pendientes' }] },
            { nombre: 'Asociado a una venta o sin asociar', valor: filters.linked, onChange: (v) => setFilters(f => ({ ...f, linked: v })),
              opciones: [{ value: '', label: 'Con y sin venta' }, { value: 'yes', label: 'Asociados' }, { value: 'no', label: 'Sin asociar' }] },
          ]}
          extra={(
            <SelectorPeriodo id="stripe" valor={{ from: filters.from, to: filters.to }}
              alElegir={(r) => setFilters((f) => ({ ...f, from: r.from, to: r.to }))} />
          )}
          hayFiltros={hayFiltro}
          onLimpiar={() => setFilters(f => ({ ...f, search: '', status: '', linked: '', from: '', to: '' }))}
        />
      </div>
      )}

      {/* La tabla, de borde a borde (pasada 3). */}
      <div className="border-b border-border bg-card">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Cargando…</div>
        ) : fallo ? (
          <div className="p-8 text-center space-y-1">
            <WarningCircle size={28} className="mx-auto text-muted-foreground mb-1" weight="duotone" />
            <p className="font-semibold text-sm">No se han podido cargar los pagos</p>
            <p className="text-xs text-muted-foreground">No es que no haya: el servidor no ha respondido. Vuelve a intentarlo.</p>
            <button type="button" onClick={() => load()} className="mt-3 inline-flex items-center h-8 px-4 rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted">Reintentar</button>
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
                  className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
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
          <Tabla className="tabla-cifras">
            <thead className="max-sm:hidden">
              <tr>
                <Th>Fecha</Th>
                <Th>Cliente</Th>
                <Th numero>Importe</Th>
                <Th>Estado</Th>
                <Th>Asociado a</Th>
                <Th>Stripe</Th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <Fila key={p.id} className="max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto_1.25rem] max-sm:items-baseline max-sm:gap-x-3 max-sm:gap-y-0.5 max-sm:border-b max-sm:border-border max-sm:px-4 max-sm:py-3 max-sm:[&>td]:!h-auto max-sm:[&>td]:!border-0 max-sm:[&>td]:!p-0">
                  <Td className="py-2 max-sm:col-start-1 max-sm:row-start-3 max-sm:text-xs max-sm:text-muted-foreground">
                    {fmtDate(p.stripe_created_at)}
                    {esAnteriorAlCorte(p.stripe_created_at) && (
                      <span
                        className="block text-xs text-muted-foreground max-sm:inline max-sm:text-xs"
                        title="Anterior a la fecha desde la que este proyecto factura. Ya se facturó fuera del CRM: asociarlo emitiría una factura repetida."
                      >
                        <span className="sm:hidden"> · </span>Antes del corte
                      </span>
                    )}
                  </Td>
                  <Td className="py-2 max-sm:contents">
                    <div className="flex min-w-0 items-center gap-2.5 max-sm:contents">
                      <Iniciales nombre={p.customer_name || p.customer_email} neutro className="max-sm:hidden" />
                      <div className="min-w-0 max-sm:contents">
                        <div className="truncate font-medium max-sm:col-start-1 max-sm:row-start-1">{p.customer_name || '—'}</div>
                        <div className="truncate text-xs text-muted-foreground max-sm:col-start-1 max-sm:row-start-2">{p.customer_email || '—'}</div>
                      </div>
                    </div>
                  </Td>
                  <Td numero className="py-2 font-semibold max-sm:col-start-2 max-sm:row-start-1">
                    {fmt(p.amount)}
                    {p.refunded && <div className="text-xs font-normal text-destructive">Reembolsado {p.refunded_amount ? fmt(p.refunded_amount) : ''}</div>}
                  </Td>
                  <Td className="py-2 max-sm:col-start-2 max-sm:row-start-2 max-sm:text-right">
                    {p.disputed ? (
                      <button onClick={() => setDisputeDialog(p)} data-recorrido="stripe-disputa"
                        className="rounded-full bg-warning-soft px-2 py-px text-xs font-medium text-warning-soft-foreground hover:bg-warning-soft/70 max-sm:bg-transparent max-sm:p-0 max-sm:underline max-sm:underline-offset-2"
                        title="Ver detalle de disputa">
                        Disputa
                      </button>
                    ) : (
                      <StatusBadge status={p.status} disputed={false} refunded={p.refunded} />
                    )}
                  </Td>
                  <Td className={`py-2 whitespace-normal ${p.conversion_id ? 'max-sm:col-span-3 max-sm:row-start-4' : 'max-sm:col-start-2 max-sm:row-start-3 max-sm:text-right'}`}>
                    {p.conversion_id ? (
                      <div className="text-xs leading-tight">
                        <span className="inline-flex items-center gap-1 font-medium">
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
                          <div className="text-xs text-primary font-medium">Factura {p.factura_codigo}</div>
                        )}
                      </div>
                    ) : (
                      puedeAsociar ? (
                      <button onClick={() => setLinkDialog(p)} data-recorrido="stripe-asociar"
                        title="Este cobro no está asociado a ningún cliente: asócialo para que genere su factura"
                        className="text-xs hover:underline">
                        <span className={`max-sm:sr-only ${p.status === 'succeeded' && !esAnteriorAlCorte(p.stripe_created_at) ? 'text-destructive' : 'text-muted-foreground'}`}>Sin asociar · </span>
                        <span className="font-medium text-primary">Asociar</span>
                      </button>
                      ) : (
                      <span data-recorrido="stripe-sin-asociar"
                        title={`Pon el correo ${p.customer_email || 'del cobro'} en la ficha del cliente y pulsa Sincronizar: se asocia solo`}
                        className="text-xs text-muted-foreground">
                        <span className={p.status === 'succeeded' ? 'text-destructive' : ''}>Sin asociar</span><span className="max-sm:hidden"> · pon el correo en la ficha y sincroniza</span>
                      </span>
                      )
                    )}
                  </Td>
                  <Td className="py-2 max-sm:col-start-3 max-sm:row-start-1 max-sm:justify-self-end">
                    <a href={`https://dashboard.stripe.com/payments/${p.stripe_id}`} target="_blank" rel="noopener noreferrer" aria-label={`Abrir en Stripe el cobro ${p.stripe_id}`} title="Abrir en Stripe"
                      className="text-xs text-muted-foreground hover:text-primary inline-flex items-center gap-1">
                      <span className="max-sm:hidden">{p.stripe_id.slice(0, 12)}…</span> <ArrowSquareOut className="h-3 w-3 max-sm:h-4 max-sm:w-4" />
                    </a>
                  </Td>
                </Fila>
              ))}
            </tbody>
          </Tabla>
        )}
      </div>

      {linkDialog && (
        <LinkDialog payment={linkDialog} projectId={pid} onClose={() => setLinkDialog(null)} onLinked={() => { setLinkDialog(null); load(); }} />
      )}
      {disputeDialog && (
        <DisputeDialog payment={disputeDialog} onClose={() => setDisputeDialog(null)} onUpdated={() => { setDisputeDialog(null); load(); }} />
      )}
    </Pantalla>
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
  { value: 'pending', label: 'Pendiente de revisión' },
  { value: 'contest', label: 'Vamos a impugnarla (es inválida)' },
  { value: 'accept_refund', label: 'Aceptamos / reembolsamos' },
  { value: 'won', label: 'Ganada' },
  { value: 'lost', label: 'Perdida' },
  { value: 'closed', label: 'Cerrada' },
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
        toast({ title: 'Decisión guardada' });
        onUpdated();
      } else {
        toast({ title: 'Error', description: (res as { error?: string }).error, variant: 'destructive' });
      }
    } catch (e: unknown) {
      const err = e as { data?: { error?: string }; message?: string };
      toast({ title: 'Error', description: err?.data?.error || err?.message, variant: 'destructive' });
    } finally { setSaving(false); }
  }

  const dato = (nombre: string, valor: ReactNode) => (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{nombre}</dt>
      <dd className="break-words">{valor}</dd>
    </div>
  );

  return (
    <Dialogo
      open
      onClose={onClose}
      bloqueado={saving}
      ancho="lg"
      cancelar="Cerrar"
      titulo={`Disputa de ${fmt(payment.dispute_amount || payment.amount)}`}
      ayuda={<>{payment.customer_name || payment.customer_email} · Cobro de {fmt(payment.amount)} del {fmtDate(payment.stripe_created_at)}</>}
      accion={{ texto: saving ? 'Guardando…' : 'Guardar decisión', disabled: saving, onClick: save }}
    >
      {dueBy && (
        <p className={cn('text-sm', overdue ? 'text-destructive' : daysLeft! <= 2 ? 'text-warning-soft-foreground' : '')}>
          <strong className="font-semibold">{overdue ? 'Venció' : 'Hay que responder antes'} el {fmtDate(payment.dispute_evidence_due_by)}</strong>
          {overdue ? '. Stripe ya decidió o está a punto.' : `. Quedan ${daysLeft} días (${hoursLeft} h).`}
        </p>
      )}
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {dato('Motivo', DISPUTE_REASON_LABELS[payment.dispute_reason || ''] || payment.dispute_reason || '—')}
        {dato('Estado en Stripe', DISPUTE_STATUS_LABELS[payment.dispute_status || ''] || payment.dispute_status || '—')}
        {dato('Correo', payment.customer_email || '—')}
        {dato('Cliente', payment.lead_nombre || 'Sin asociar')}
      </dl>
      {payment.dispute_id && (
        <a href={`https://dashboard.stripe.com/disputes/${payment.dispute_id}`} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          Responder en Stripe <ArrowSquareOut size={13} aria-hidden="true" />
        </a>
      )}
      <Field label="Tu decisión">
        <Select<string>
          value={decision}
          onChange={(v) => setDecision(v as typeof decision)}
          options={MY_DECISION_OPTIONS}
          ariaLabel="Tu decisión"
        />
      </Field>
      <Field label="Notas internas" htmlFor="disputa-notas">
        <textarea id="disputa-notas" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
          placeholder="Por qué, y qué pruebas hay" className={cn(inputClass, 'h-auto resize-none py-2')} />
      </Field>
    </Dialogo>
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
  if (disputed) return <span className="text-xs font-medium px-2 py-px rounded-full bg-warning-soft text-warning-soft-foreground">Disputa</span>;
  if (refunded) return <span className="text-xs font-medium px-2 py-px rounded-full bg-primary/10 text-primary">Reembolso</span>;
  const map: Record<string, string> = {
    succeeded: 'bg-success-soft text-success-soft-foreground',
    failed: 'bg-destructive-soft text-destructive-soft-foreground',
    pending: 'bg-info-soft text-info-soft-foreground',
  };
  return (
    <span className={`max-sm:bg-transparent max-sm:p-0 text-xs font-medium px-2 py-px rounded-full ${status === 'succeeded' ? 'max-sm:text-muted-foreground' : ''} ${map[status] || 'bg-muted text-muted-foreground'}`}>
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
        toast({ title: 'Asociado', description: `Pago ${fmt(payment.amount)} asociado a ${sel.nombre}` });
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
    <Dialogo
      open
      onClose={onClose}
      bloqueado={linking !== null}
      ancho="lg"
      cancelar="Cerrar"
      titulo={sel ? '¿A qué venta se asocia?' : 'Asociar el cobro a un cliente'}
      ayuda={<>{fmt(payment.amount)} de {payment.customer_email || 'cliente sin correo'}</>}
    >
      {!sel ? (
        <div className="space-y-3">
          <input aria-label="Buscar cliente o prospecto por nombre, email o teléfono" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre, correo, teléfono o número de ficha"
            className={inputClass} data-autofocus />
          <div className="max-h-72 overflow-y-auto space-y-1">
            {results.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">{search ? 'Sin coincidencias' : 'Escribe para buscar.'}</p>
            ) : results.map(l => (
              <button key={l.id} onClick={() => elegirLead(l)}
                className="w-full text-left p-2 rounded-md hover:bg-muted/50 flex items-center justify-between">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{l.nombre}</div>
                  <div className="text-xs text-muted-foreground truncate">{l.email || 'Sin email'}</div>
                </div>
                <span className={`text-[11px] px-1.5 py-0.5 rounded font-semibold shrink-0 ml-2 ${l.status === 'convertido' ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'}`}>
                  {l.status === 'convertido' ? 'Cliente' : 'Prospecto'}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium truncate">{sel.nombre}</p>
            <button onClick={() => { setSel(null); setVentas([]); }} className="text-xs text-primary shrink-0 ml-2">Cambiar</button>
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
              <div className="max-h-72 overflow-y-auto">
                {ventas.map(v => {
                  const pend = num(v.importe_total) - num(v.importe_pagado);
                  return (
                    <button key={v.id} onClick={() => link(v.id)} disabled={linking !== null}
                      className="w-full border-b border-border/60 px-2 py-2.5 text-left hover:bg-muted/50 disabled:opacity-50">
                      <div className="text-sm font-medium truncate">{v.producto_contratado || 'Venta'}</div>
                      <div className="text-xs text-muted-foreground">
                        {fmt(num(v.importe_total))} · cobrado {fmt(num(v.importe_pagado))} ·{' '}
                        <span className={pend > 0.01 ? 'text-warning font-semibold' : 'text-success'}>
                          {pend > 0.01 ? `Pendiente ${fmt(pend)}` : 'Saldada'}
                        </span>
                        {v.fecha_conversion ? ` · ${formatDate(v.fecha_conversion)}` : ''}
                      </div>
                      <div className="text-xs text-primary mt-0.5">{linking === v.id ? 'Asociando…' : 'Asociar a esta venta'}</div>
                    </button>
                  );
                })}
                <p className="text-xs text-muted-foreground pt-1">
                  Si ese cobro ya estaba registrado o ya tiene factura, se vincula sin volver a sumarlo.
                </p>
              </div>
            )}
        </div>
      )}
    </Dialogo>
  );
}
