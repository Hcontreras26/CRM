import { useState, lazy, Suspense } from 'react';
import { toast } from '@/shared/hooks/useToast';
import Select from '@/shared/components/ui/Select';
import { moverPeticion } from '../lib/accesos';
import {
  updateTicketStatus, TICKET_STATUS,
  type Ticket, type TicketStatus,
} from '../lib/tickets';

/** Los estados en los que un ticket queda acabado: los dos piden la solución. */
const ACABADOS: TicketStatus[] = ['resolved', 'closed'];

const PromptDialog = lazy(() => import('@/shared/components/ui/PromptDialog'));

/**
 * EL ESTADO DE UN TICKET, CON UN DESPLEGABLE (CRM#1307).
 *
 * Antes era un botón que avanzaba un estado por pulsación (Abierto → En proceso
 * → …) sin decir a cuál iba: para dejar uno resuelto había que pulsar varias
 * veces. Ahora se elige el estado. Y al pasar a «Resuelto» o a «Cerrado» se
 * pide la SOLUCIÓN, que queda como mensaje del ticket: es la norma (Diego,
 * 01/12), cada ajuste queda como ticket resuelto con su descripción y su
 * solución. No se pide si ya estaba en uno de los dos o si su hilo ya la lleva
 * (lo mismo que comprueba el servidor, CRM#1315).
 *
 * Una petición de acceso se mueve por su ruta (`accesos.gestionar`) y no pide
 * solución: tiene su nota opcional.
 */
export default function EstadoTicket({ ticket, onCambiado, size = 'sm' }: {
  ticket: Ticket;
  /** Con el ticket ya cambiado (entero, si el servidor lo devuelve). */
  onCambiado?: (t: Ticket | null) => void;
  size?: 'sm' | 'md';
}) {
  // El estado al que se va mientras se pide la solución; null, sin ventana.
  const [pidiendo, setPidiendo] = useState<TicketStatus | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const esAcceso = ticket.kind === 'access';

  async function cambiar(status: TicketStatus, solucion?: string) {
    setGuardando(true);
    setError(null);
    try {
      let t: Ticket | null = null;
      if (esAcceso) await moverPeticion(ticket.id, status);
      else t = await updateTicketStatus(ticket.id, status, solucion);
      setPidiendo(null);
      toast({ title: `Ticket #${ticket.id}: ${TICKET_STATUS[status].label}` });
      onCambiado?.(t);
    } catch (e) {
      const msg = (e as Error)?.message || 'No se pudo cambiar el estado';
      // Con la ventana de la solución abierta, el error va dentro y lo escrito se queda.
      if (pidiendo) setError(msg);
      else toast({ title: 'No se pudo cambiar el estado', description: msg, variant: 'destructive' });
    } finally {
      setGuardando(false);
    }
  }

  function elegir(status: TicketStatus) {
    if (status === ticket.status) return;
    const yaAcabado = ACABADOS.includes(ticket.status);
    const yaTieneSolucion = (ticket.comments || []).some((c) => c.esSolucion);
    if (ACABADOS.includes(status) && !yaAcabado && !yaTieneSolucion && !esAcceso) {
      setError(null);
      setPidiendo(status);
      return;
    }
    cambiar(status);
  }

  return (
    <>
      <Select<TicketStatus>
        size={size}
        value={ticket.status}
        onChange={elegir}
        disabled={guardando}
        ariaLabel={`Estado del ticket #${ticket.id}`}
        options={(Object.keys(TICKET_STATUS) as TicketStatus[]).map((k) => ({ value: k, label: TICKET_STATUS[k].label }))}
      />
      {pidiendo && (
        <Suspense fallback={null}>
          <PromptDialog
            open
            title={pidiendo === 'closed' ? 'Dejarlo cerrado' : 'Dejarlo resuelto'}
            message="Escribe la solución: qué era y qué se hizo. Queda en el ticket como su solución y le llega a quien lo reportó."
            label="Solución"
            placeholder="Ej.: faltaba el permiso «Ver facturas»; se lo he dado y ya entra."
            multiline
            required
            minLength={5}
            maxLength={20000}
            confirmLabel={pidiendo === 'closed' ? 'Cerrar el ticket' : 'Resolver'}
            loading={guardando}
            error={error}
            onConfirm={(v: string) => cambiar(pidiendo, v)}
            onCancel={() => { if (!guardando) setPidiendo(null); }}
          />
        </Suspense>
      )}
    </>
  );
}
