import { useState } from 'react';
import { CalendarBlank, CheckCircle, XCircle, Clock, WarningCircle } from '@phosphor-icons/react';
import Iniciales from '@/shared/components/ui/Iniciales';
import useAvailabilityMap from '@/modules/users/hooks/useAvailabilityMap';
import AvailabilityDialog from '@/modules/users/components/AvailabilityDialog';
import { formatFecha, ROLE_LABELS } from '@/modules/users/lib/usersUi';
import type { AvailabilityUser } from '@/modules/users/api/availability.api';
import { Button } from '@/shared/components/ui/button';

/**
 * Vista de conjunto: quién está fuera hoy, de un vistazo.
 *
 * Gestionar a una persona concreta se hace desde el mismo diálogo que se abre
 * en la lista de Usuarios — antes eran dos sitios con dos comportamientos.
 */
export default function AvailabilityTab() {
  const { porUsuario, error, recargar } = useAvailabilityMap();
  const [seleccionado, setSeleccionado] = useState<AvailabilityUser | null>(null);

  const usuarios = [...porUsuario.values()];

  return (
    <div className="space-y-4">
      <div className="bg-info-soft border border-info/30 rounded-md p-3 text-xs flex items-start gap-2">
        <CalendarBlank size={16} className="text-primary flex-shrink-0 mt-0.5" weight="duotone" />
        <div>
          <p className="font-semibold text-foreground">Disponibilidad para el reparto</p>
          <p className="text-muted-foreground">
            Quien esté marcado <strong>no disponible</strong> o tenga una <strong>ausencia activa hoy</strong> se
            salta al asignar prospectos nuevos. El reparto sigue funcionando con el resto del equipo.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive-soft p-3 text-xs flex items-start gap-2">
          <WarningCircle size={15} weight="duotone" className="text-destructive flex-shrink-0 mt-px" />
          <div className="flex-1">
            <p className="text-destructive-soft-foreground">{error}</p>
            <button onClick={recargar} className="mt-1 font-semibold text-destructive-soft-foreground underline">
              Reintentar
            </button>
          </div>
        </div>
      )}

      {usuarios.length === 0 && !error ? (
        <div className="p-8 text-center text-sm text-muted-foreground">Cargando…</div>
      ) : (
        <div className="-mx-4 divide-y divide-border/60 border-y border-border lg:-mx-6">
          {usuarios.map((u) => {
            const bloqueado = !!u.bloque_activo;
            return (
              <div key={u.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 lg:px-6 ${!u.active || u.ya_no_trabaja_aqui ? 'opacity-60' : ''}`}>
                <Iniciales nombre={u.nombre} neutro />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">{u.nombre}</span>
                    <span className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium bg-muted text-muted-foreground">
                      {ROLE_LABELS[u.role] || u.role}
                    </span>
                    {!u.active && (
                      <span className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium bg-destructive-soft text-destructive-soft-foreground">
                        Inactivo
                      </span>
                    )}
                    {u.ya_no_trabaja_aqui && (
                      <span className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium bg-muted text-muted-foreground">
                        Ya no trabaja aquí
                      </span>
                    )}
                    {bloqueado && (
                      <span className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium bg-warning-soft text-warning-soft-foreground gap-1">
                        <Clock size={10} weight="bold" />
                        Ausente hasta {formatFecha(u.bloque_activo!.fecha_fin)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                  {!u.is_available && u.unavailable_reason && (
                    <p className="text-secundario text-warning-soft-foreground mt-0.5">Motivo: {u.unavailable_reason}</p>
                  )}
                </div>
                
                <span
                  className={`h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-semibold border ${
                    u.ya_no_trabaja_aqui
                      ? 'bg-muted text-muted-foreground border-border'
                      : u.is_available
                        ? 'bg-success-soft text-success-soft-foreground border-success/30'
                        : 'bg-destructive-soft text-destructive-soft-foreground border-destructive/30'
                  }`}
                >
                  {u.ya_no_trabaja_aqui
                    ? <>Ya no trabaja aquí</>
                    : u.is_available
                      ? <><CheckCircle size={13} weight="duotone" /> Disponible</>
                      : <><XCircle size={13} weight="duotone" /> No disponible</>}
                </span>

                <Button
                  type="button"
                  onClick={() => setSeleccionado(u)}
                  variant="outline"
                >
                  <CalendarBlank size={13} />
                  Gestionar
                  {u.bloques_futuros > 0 && (
                    <span className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium bg-info-soft text-info-soft-foreground">
                      {u.bloques_futuros}
                    </span>
                  )}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {seleccionado && (
        <AvailabilityDialog
          user={seleccionado}
          estadoInicial={seleccionado}
          onClose={() => setSeleccionado(null)}
          onChange={recargar}
        />
      )}
    </div>
  );
}
