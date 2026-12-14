import { useId, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle } from '@phosphor-icons/react';

/**
 * «Tu día de hoy» del Dashboard (sacado de DashboardPage en CRM#1422, tanda 9c).
 *
 * Cada tarjeta lleva a lo que cuenta:
 *   · «Pendientes» cuenta los recordatorios de hoy y vencidos, que son la lista
 *     de aquí debajo: la tarjeta baja a ella. Antes abría «Necesitan acción hoy»
 *     de Prospectos, otro criterio (con 0 recordatorios salían 5 prospectos).
 *   · «Inactivos» cuenta con la condición del filtro «Sin actividad»
 *     (lead.model.js, `SIN_ACTIVIDAD`) y abre ese filtro; antes, «Sin contacto».
 */
export default function TuDiaDeHoy({ today, onAbrirLead }) {
  const navigate = useNavigate();
  const lista = useRef(null);
  const idLista = useId();
  const pendientes = today.reminders_pendientes || [];
  // La lista trae 20 como mucho; el total lo cuenta el servidor (sin él, la lista).
  const totalPendientes = Number(today.reminders_total ?? pendientes.length);

  function irAPendientes() {
    if (!lista.current) return;
    lista.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    lista.current.focus({ preventScroll: true });
  }

  return (
    <div className="bg-primary/5 border border-border rounded-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="font-semibold text-base">Tu día de hoy</h2>
          <p className="text-xs text-muted-foreground">Seguimientos pendientes y actividad del día</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-3">
        <button type="button" onClick={irAPendientes} disabled={!pendientes.length}
          className="bg-card rounded-md p-3 border border-border text-left hover:border-warning/40 hover:bg-warning-soft/30 transition-colors disabled:cursor-default disabled:hover:border-border disabled:hover:bg-card">
          <p className="text-xs font-medium text-muted-foreground">Pendientes</p>
          <p className="text-2xl font-semibold tabular-nums text-warning">{totalPendientes}</p>
          <p className="text-[10px] text-muted-foreground">recordatorios hoy</p>
        </button>
        <button onClick={() => navigate('/prospectos')}
          className="bg-card rounded-md p-3 border border-border text-left hover:border-info/40 hover:bg-info-soft/30 transition-colors">
          <p className="text-xs font-medium text-muted-foreground">Nuevos</p>
          <p className="text-2xl font-semibold tabular-nums text-info">{today.nuevos_hoy || 0}</p>
          <p className="text-[10px] text-muted-foreground">hoy ({today.nuevos_semana || 0} semana)</p>
        </button>
        <button onClick={() => navigate('/prospectos?qf=sin-actividad')}
          className="bg-card rounded-md p-3 border border-border text-left hover:border-warning/40 hover:bg-warning-soft/30 transition-colors">
          <p className="text-xs font-medium text-muted-foreground">Inactivos</p>
          <p className="text-2xl font-semibold tabular-nums text-warning">{today.inactivos || 0}</p>
          <p className="text-[10px] text-muted-foreground">prospectos sin actividad</p>
        </button>
        <button onClick={() => navigate('/finanzas/por-cobrar')}
          className="bg-card rounded-md p-3 border border-border text-left hover:border-destructive/40 hover:bg-destructive-soft/30 dark:hover:bg-destructive-soft/40 transition-colors">
          <p className="text-xs font-medium text-muted-foreground">Cobros vencidos</p>
          <p className="text-2xl font-semibold tabular-nums text-destructive">{today.cobros_vencidos || 0}</p>
          <p className="text-[10px] text-muted-foreground" title="Cuenta ventas con saldo pendiente y fecha de pago ya pasada. «Cuentas por cobrar» (Finanzas) cuenta cuotas e importes; son dos cifras distintas.">ventas con la fecha de pago pasada</p>
        </button>
        <button onClick={() => navigate('/finanzas/ingresos')}
          className="bg-card rounded-md p-3 border border-border text-left hover:border-success/40 hover:bg-success-soft/30 transition-colors">
          <p className="text-xs font-medium text-muted-foreground">Ingresos hoy</p>
          <p className="text-2xl font-semibold tabular-nums text-success">{new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(today.ingresos_hoy || 0)}</p>
          <p className="text-[10px] text-muted-foreground">cobrado hoy</p>
        </button>
      </div>

      {/* Los recordatorios que cuenta «Pendientes»: la tarjeta trae aquí. */}
      {pendientes.length > 0 ? (
        <section ref={lista} tabIndex={-1} aria-labelledby={idLista} className="-m-1 rounded-md p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <h3 id={idLista} className="text-xs font-medium text-muted-foreground mb-2">Seguimientos pendientes</h3>
          <div className="space-y-2">
            {pendientes.slice(0, 5).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onAbrirLead(r.lead_id)}
                className="w-full text-left bg-card border border-border rounded-md p-3 hover:bg-muted/30 transition-colors flex items-center gap-3"
              >
                <div className={`w-2 h-10 rounded-full ${r.vencido ? 'bg-destructive' : 'bg-warning'}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm truncate">{r.lead_nombre}</span>
                    {r.vencido && <span className="text-[9px] font-bold bg-destructive-soft text-destructive-soft-foreground px-1.5 py-0.5 rounded">VENCIDO</span>}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{r.nota || 'Sin nota'}</p>
                </div>
                <ArrowRight size={14} className="text-muted-foreground flex-shrink-0" />
              </button>
            ))}
            {totalPendientes > 5 && (
              <p className="text-xs text-center text-muted-foreground pt-1">
                + {totalPendientes - 5} más pendientes
              </p>
            )}
          </div>
        </section>
      ) : (
        <div className="bg-card border border-border rounded-lg p-4 text-center">
          <CheckCircle size={20} className="text-success mx-auto mb-1" weight="regular" />
          <p className="text-sm font-semibold">Nada pendiente para hoy</p>
          <p className="text-xs text-muted-foreground">Al día con los seguimientos</p>
        </div>
      )}
    </div>
  );
}
